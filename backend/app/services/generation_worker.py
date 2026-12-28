"""Runs after the response is sent. Uses its own short database sessions."""

import hashlib
import io
import logging
import uuid
from concurrent.futures import ThreadPoolExecutor
from uuid import UUID

from PIL import Image
from sqlalchemy import func

from app.ai.image_processing import prepare_reference
from app.ai.options import AspectRatio
from app.ai.providers.base import GenerationRequest, ImageProvider, ProviderError
from app.core.database import SessionLocal
from app.models import UploadedImage
from app.models.enums import GenerationStatus
from app.repositories.generations import GenerationRepository
from app.storage import Storage

logger = logging.getLogger("app")


def run_generation(
    ids: list[UUID], user_id: UUID, provider: ImageProvider, storage: Storage
) -> None:
    """Each image has its own prompt, so each is its own provider call, run side by side."""
    with ThreadPoolExecutor(max_workers=len(ids)) as pool:
        list(pool.map(lambda i: _run_safely([i], user_id, provider, storage), ids))


def _run_safely(
    ids: list[UUID], user_id: UUID, provider: ImageProvider, storage: Storage
) -> None:
    try:
        _run(ids, user_id, provider, storage)
    except ProviderError as exc:
        _fail(ids, exc.message)
    except Exception:
        logger.exception("generation failed")
        _fail(ids, "Generation failed unexpectedly. Try again.")


def _run(ids: list[UUID], user_id: UUID, provider: ImageProvider, storage: Storage) -> None:
    with SessionLocal() as db:
        rows = [
            r
            for r in GenerationRepository(db).get_many(ids)
            if r.status == GenerationStatus.PENDING
        ]
        if not rows:
            return
        for row in rows:
            row.status = GenerationStatus.PROCESSING
        upload = db.get(UploadedImage, rows[0].uploaded_image_id)
        source_key = upload.storage_url
        prompt = rows[0].prompt
        ratio = AspectRatio(rows[0].settings["aspect_ratio"])
        ids = [r.id for r in rows]
        db.commit()

    # No session is held during the provider call, which can take minutes.
    request = GenerationRequest(
        reference_png=prepare_reference(storage.read(source_key)),
        prompt=prompt,
        aspect_ratio=ratio,
        count=len(ids),
        user_ref=hashlib.sha256(str(user_id).encode()).hexdigest(),
    )
    result = provider.generate(request)

    saved: list[str] = []
    try:
        with SessionLocal() as db:
            # Rows may be gone if the source photo was deleted while we waited.
            rows = list(GenerationRepository(db).get_many(ids))
            for index, row in enumerate(rows):
                if index >= len(result.images):
                    _mark_failed(row, "The image service returned fewer images than requested.")
                    continue
                data = result.images[index]
                try:
                    with Image.open(io.BytesIO(data)) as image:
                        image.load()
                        fmt, (width, height) = image.format, image.size
                    if fmt != "PNG":
                        raise ValueError(f"unexpected format {fmt}")
                except (OSError, ValueError, SyntaxError):
                    _mark_failed(row, "The image service returned a damaged image.")
                    continue
                key = f"generated/{user_id}/{uuid.uuid4().hex}.png"
                storage.save(key, data)
                saved.append(key)
                row.storage_url = key
                row.file_type = "image/png"
                row.file_size = len(data)
                row.image_width, row.image_height = width, height
                row.model = result.model
                row.status = GenerationStatus.COMPLETED
                row.error_message = None
                row.updated_at = func.now()
            db.commit()
    except Exception:
        for key in saved:
            storage.delete(key)
        raise


def _mark_failed(row, message: str) -> None:
    row.status = GenerationStatus.FAILED
    row.error_message = message
    row.updated_at = func.now()


def _fail(ids: list[UUID], message: str) -> None:
    with SessionLocal() as db:
        for row in GenerationRepository(db).get_many(ids):
            if row.status != GenerationStatus.COMPLETED:
                _mark_failed(row, message)
        db.commit()
