import logging
import random
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy.orm import Session

from app.ai.export import DownloadFormat, to_format
from app.ai.options import PRODUCT_TYPES
from app.ai.prompts import PromptInput, build_prompt, scene_options
from app.ai.providers.base import ImageProvider
from app.core.config import get_settings
from app.core.exceptions import AppError, ConflictError, NotFoundError
from app.models import GeneratedImage
from app.models.enums import GenerationStatus
from app.repositories.generations import GenerationRepository
from app.repositories.projects import ProjectRepository
from app.repositories.uploads import UploadRepository
from app.schemas.gallery import GalleryFilter, GalleryItem, GalleryPage
from app.schemas.generation import GenerationCreate, GenerationOut
from app.services.files import delete_files
from app.storage import Storage

logger = logging.getLogger("app")

MAX_ACTIVE_PER_USER = 4
STALE_MESSAGE = "Generation was interrupted. Try again."


class GenerationService:
    def __init__(self, db: Session, storage: Storage) -> None:
        self.db = db
        self.storage = storage
        self.generations = GenerationRepository(db)

    def create(
        self, user_id: UUID, data: GenerationCreate, provider: ImageProvider
    ) -> list[GeneratedImage]:
        upload = UploadRepository(self.db).get_for_user(data.uploaded_image_id, user_id)
        if not upload:
            raise NotFoundError("Image not found")
        project = upload.project
        if data.product_type and data.product_type not in PRODUCT_TYPES[project.category]:
            raise AppError(f"That product type does not belong to {project.category}")
        self._check_capacity(user_id, data.variations)

        settings = data.model_dump(
            mode="json", exclude={"uploaded_image_id", "style", "variations"}, exclude_none=True
        )
        base = PromptInput(
            category=project.category,
            style=data.style,
            aspect_ratio=data.aspect_ratio,
            product_type=data.product_type,
            description=project.description,
            background=data.background,
            lighting=data.lighting,
            model_gender=data.model_gender,
            model_appearance=data.model_appearance,
            pose=data.pose,
        )
        # A different scene for each variation, and new picks on every click.
        options = scene_options(data.style, project.category, base.uses_model)
        scenes = random.sample(options, data.variations) if options else [None] * data.variations
        prompts = [build_prompt(replace(base, scene=scene)) for scene in scenes]
        rows = [
            GeneratedImage(
                project_id=project.id,
                uploaded_image_id=upload.id,
                provider=provider.name,
                model=provider.model,
                generation_style=data.style,
                prompt=prompt,
                settings=settings,
            )
            for prompt in prompts
        ]
        self.generations.add_all(rows)
        self.db.commit()
        for row in rows:
            self.db.refresh(row)
        return rows

    def get(self, user_id: UUID, generation_id: UUID) -> GeneratedImage:
        self._expire_stale(user_id)
        row = self.generations.get_for_user(generation_id, user_id)
        if not row:
            raise NotFoundError("Generation not found")
        return row

    def list_for_project(self, user_id: UUID, project_id: UUID) -> list[GeneratedImage]:
        if not ProjectRepository(self.db).get_for_user(project_id, user_id):
            raise NotFoundError("Project not found")
        self._expire_stale(user_id)
        return list(self.generations.list_for_project(project_id, user_id))

    def retry(self, user_id: UUID, generation_id: UUID, provider: ImageProvider) -> GeneratedImage:
        row = self.get(user_id, generation_id)
        self._check_capacity(user_id, 1)
        if not self.generations.claim_failed(row.id, provider.model):
            raise ConflictError("Only failed generations can be retried")
        self.db.commit()
        self.db.refresh(row)
        return row

    def content(self, user_id: UUID, generation_id: UUID) -> tuple[bytes, str]:
        row = self.get(user_id, generation_id)
        if not row.storage_url or not row.file_type:
            raise NotFoundError("This generation has no image")
        try:
            return self.storage.read(row.storage_url), row.file_type
        except FileNotFoundError as exc:
            logger.error("stored file is missing for generation %s", row.id)
            raise NotFoundError("Image file is missing") from exc

    def set_approval(self, user_id: UUID, generation_id: UUID, approved: bool) -> GeneratedImage:
        row = self.get(user_id, generation_id)
        if row.status != GenerationStatus.COMPLETED:
            raise ConflictError("Only finished images can be approved")
        row.approved_at = datetime.now(UTC) if approved else None
        self.db.commit()
        self.db.refresh(row)
        return row

    def download(
        self, user_id: UUID, generation_id: UUID, fmt: DownloadFormat
    ) -> tuple[bytes, str, str]:
        row = self.get(user_id, generation_id)
        if not row.approved_at:
            raise ConflictError("Approve this image before downloading it")
        data, mime_type = to_format(self.content(user_id, generation_id)[0], fmt)
        name = f"{row.generation_style}-{str(row.id)[:8]}.{fmt}"
        return data, mime_type, name

    def delete(self, user_id: UUID, generation_id: UUID) -> None:
        row = self.get(user_id, generation_id)
        # A running job is already being paid for, and deleting it would free a slot.
        if row.status in (GenerationStatus.PENDING, GenerationStatus.PROCESSING):
            raise ConflictError("Wait for this image to finish before deleting it")
        keys = [row.storage_url] if row.storage_url else []
        self.generations.delete(row)
        self.db.commit()
        delete_files(self.storage, keys)

    def gallery(
        self,
        user_id: UUID,
        show: GalleryFilter,
        style: str | None,
        project_id: UUID | None,
        limit: int,
        offset: int,
    ) -> GalleryPage:
        self._expire_stale(user_id)
        where = []
        if show == GalleryFilter.COMPLETED:
            where.append(GeneratedImage.status == GenerationStatus.COMPLETED)
        elif show == GalleryFilter.FAILED:
            where.append(GeneratedImage.status == GenerationStatus.FAILED)
        elif show == GalleryFilter.APPROVED:
            where.append(GeneratedImage.approved_at.is_not(None))
        if style:
            where.append(GeneratedImage.generation_style == style)
        if project_id:
            where.append(GeneratedImage.project_id == project_id)
        rows, total = self.generations.gallery(user_id, where, limit, offset)
        items = [
            GalleryItem(**GenerationOut.model_validate(row).model_dump(), project_name=name)
            for row, name in rows
        ]
        return GalleryPage(items=items, total=total)

    def _check_capacity(self, user_id: UUID, wanted: int) -> None:
        self._expire_stale(user_id)
        # Limits how much can be spent at once. Not a hard quota across parallel requests.
        if self.generations.count_active(user_id) + wanted > MAX_ACTIVE_PER_USER:
            raise ConflictError(
                f"Up to {MAX_ACTIVE_PER_USER} images can be generating at once. Wait for some "
                "to finish."
            )

    def _expire_stale(self, user_id: UUID) -> None:
        limit = get_settings().openai_timeout_seconds + 120
        self.generations.fail_stale(
            user_id, datetime.now(UTC) - timedelta(seconds=limit), STALE_MESSAGE
        )
        self.db.commit()
