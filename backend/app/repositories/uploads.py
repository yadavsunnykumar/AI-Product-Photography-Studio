from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Project, UploadedImage


class UploadRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def add(self, image: UploadedImage) -> UploadedImage:
        self.db.add(image)
        self.db.flush()
        return image

    def get_for_user(self, image_id: UUID, user_id: UUID) -> UploadedImage | None:
        stmt = (
            select(UploadedImage)
            .join(Project, UploadedImage.project_id == Project.id)
            .where(UploadedImage.id == image_id, Project.user_id == user_id)
        )
        return self.db.scalar(stmt)

    def list_for_project(self, project_id: UUID) -> Sequence[UploadedImage]:
        """The caller must already have checked that the project belongs to the user."""
        stmt = (
            select(UploadedImage)
            .where(UploadedImage.project_id == project_id)
            .order_by(UploadedImage.created_at.desc(), UploadedImage.id)
        )
        return self.db.scalars(stmt).all()

    def delete(self, image: UploadedImage) -> None:
        self.db.delete(image)
