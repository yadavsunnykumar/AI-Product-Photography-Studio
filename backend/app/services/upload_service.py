import logging
import uuid
from pathlib import PurePosixPath
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import NotFoundError
from app.models import UploadedImage
from app.repositories.generations import GenerationRepository
from app.repositories.projects import ProjectRepository
from app.repositories.uploads import UploadRepository
from app.services.image_validation import inspect_image
from app.storage import Storage

logger = logging.getLogger("app")


def clean_filename(filename: str) -> str:
    name = PurePosixPath(filename.replace("\\", "/")).name
    name = "".join(c for c in name if c.isprintable()).strip()
    stem, suffix = PurePosixPath(name).stem, PurePosixPath(name).suffix
    return f"{stem[: 255 - len(suffix)]}{suffix}" or "image"


class UploadService:
    def __init__(self, db: Session, storage: Storage) -> None:
        self.db = db
        self.storage = storage
        self.projects = ProjectRepository(db)
        self.uploads = UploadRepository(db)

    def create(self, user_id: UUID, project_id: UUID, filename: str, data: bytes) -> UploadedImage:
        if not self.projects.get_for_user(project_id, user_id):
            raise NotFoundError("Project not found")
        settings = get_settings()
        name = clean_filename(filename)
        info = inspect_image(name, data, settings.max_upload_bytes, settings.max_image_pixels)

        # The key never contains user-supplied text.
        key = f"uploads/{user_id}/{uuid.uuid4().hex}{info.extension}"
        self.storage.save(key, data)
        try:
            image = self.uploads.add(
                UploadedImage(
                    project_id=project_id,
                    original_filename=name,
                    storage_url=key,
                    file_type=info.mime_type,
                    file_size=len(data),
                    image_width=info.width,
                    image_height=info.height,
                )
            )
            self.db.commit()
        except Exception:
            self.db.rollback()
            self.storage.delete(key)
            raise
        self.db.refresh(image)
        return image

    def get(self, user_id: UUID, image_id: UUID) -> UploadedImage:
        image = self.uploads.get_for_user(image_id, user_id)
        if not image:
            raise NotFoundError("Image not found")
        return image

    def content(self, user_id: UUID, image_id: UUID) -> tuple[bytes, str]:
        image = self.get(user_id, image_id)
        try:
            return self.storage.read(image.storage_url), image.file_type
        except FileNotFoundError as exc:
            logger.error("stored file is missing for upload %s", image.id)
            raise NotFoundError("Image file is missing") from exc

    def delete(self, user_id: UUID, image_id: UUID) -> None:
        image = self.get(user_id, image_id)
        # Deleting the row cascades to its generations, so collect their files first.
        keys = [image.storage_url, *GenerationRepository(self.db).keys_for_upload(image.id)]
        self.uploads.delete(image)
        self.db.commit()
        # Row first: a failed file removal leaves an unused file, never a broken record.
        for key in keys:
            try:
                self.storage.delete(key)
            except OSError:
                logger.exception("could not delete a stored file for upload %s", image_id)
