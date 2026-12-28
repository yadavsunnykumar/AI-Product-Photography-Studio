from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.models import GeneratedImage, Project, UploadedImage
from app.models.enums import GenerationStatus


class ProjectRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def add(self, project: Project) -> Project:
        self.db.add(project)
        self.db.flush()
        return project

    def get_for_user(self, project_id: UUID, user_id: UUID) -> Project | None:
        stmt = select(Project).where(Project.id == project_id, Project.user_id == user_id)
        return self.db.scalar(stmt)

    def count_for_user(self, user_id: UUID) -> int:
        stmt = select(func.count()).select_from(Project).where(Project.user_id == user_id)
        return self.db.scalar(stmt) or 0

    def recent_for_user(self, user_id: UUID, limit: int = 5) -> Sequence[Project]:
        stmt = (
            select(Project)
            .where(Project.user_id == user_id)
            .order_by(Project.created_at.desc())
            .limit(limit)
        )
        return self.db.scalars(stmt).all()

    def page_for_user(self, user_id: UUID, search: str, limit: int, offset: int):
        """Returns (rows of (project, image_count, generated_count), total)."""
        where = [Project.user_id == user_id]
        if search:
            where.append(Project.name.icontains(search, autoescape=True))
        images = (
            select(func.count())
            .where(UploadedImage.project_id == Project.id)
            .correlate(Project)
            .scalar_subquery()
        )
        generated = (
            select(func.count())
            .where(
                GeneratedImage.project_id == Project.id,
                GeneratedImage.status == GenerationStatus.COMPLETED,
            )
            .correlate(Project)
            .scalar_subquery()
        )
        stmt = (
            select(Project, images, generated)
            .where(*where)
            .order_by(Project.created_at.desc(), Project.id)
            .limit(limit)
            .offset(offset)
        )
        total = self.db.scalar(select(func.count()).select_from(Project).where(*where)) or 0
        return self.db.execute(stmt).all(), total

    def file_keys(self, project_id: UUID) -> list[str]:
        uploads = select(UploadedImage.storage_url).where(UploadedImage.project_id == project_id)
        generated = select(GeneratedImage.storage_url).where(
            GeneratedImage.project_id == project_id, GeneratedImage.storage_url.is_not(None)
        )
        return [*self.db.scalars(uploads).all(), *self.db.scalars(generated).all()]

    def delete(self, project_id: UUID) -> None:
        # The database cascades to uploads and generations.
        self.db.execute(delete(Project).where(Project.id == project_id))
