from uuid import UUID

from sqlalchemy import Row, func, select
from sqlalchemy.orm import Session

from app.models import GeneratedImage, Project, UploadedImage
from app.models.enums import GenerationStatus


class ImageRepository:
    """Every query joins through projects so results are limited to their owner."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def count_for_user(self, model: type[UploadedImage | GeneratedImage], user_id: UUID) -> int:
        stmt = (
            select(func.count())
            .select_from(model)
            .join(Project, model.project_id == Project.id)
            .where(Project.user_id == user_id)
        )
        if model is GeneratedImage:  # pending and failed rows are not images
            stmt = stmt.where(GeneratedImage.status == GenerationStatus.COMPLETED)
        return self.db.scalar(stmt) or 0

    def recent_generations(self, user_id: UUID, limit: int = 5) -> list[Row]:
        stmt = (
            select(
                GeneratedImage.id,
                GeneratedImage.project_id,
                Project.name.label("project_name"),
                GeneratedImage.generation_style,
                GeneratedImage.status,
                GeneratedImage.created_at,
            )
            .join(Project, GeneratedImage.project_id == Project.id)
            .where(Project.user_id == user_id)
            .order_by(GeneratedImage.created_at.desc())
            .limit(limit)
        )
        return list(self.db.execute(stmt).all())
