from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models import GeneratedImage, Project
from app.models.enums import GenerationStatus

ACTIVE = (GenerationStatus.PENDING, GenerationStatus.PROCESSING)


class GenerationRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def add_all(self, rows: list[GeneratedImage]) -> None:
        self.db.add_all(rows)
        self.db.flush()

    def _owned(self, user_id: UUID):
        return (
            select(GeneratedImage)
            .join(Project, GeneratedImage.project_id == Project.id)
            .where(Project.user_id == user_id)
        )

    def get_for_user(self, generation_id: UUID, user_id: UUID) -> GeneratedImage | None:
        return self.db.scalar(self._owned(user_id).where(GeneratedImage.id == generation_id))

    def list_for_project(self, project_id: UUID, user_id: UUID) -> Sequence[GeneratedImage]:
        stmt = (
            self._owned(user_id)
            .where(GeneratedImage.project_id == project_id)
            .order_by(GeneratedImage.created_at.desc(), GeneratedImage.id)
        )
        return self.db.scalars(stmt).all()

    def get_many(self, ids: list[UUID]) -> Sequence[GeneratedImage]:
        stmt = select(GeneratedImage).where(GeneratedImage.id.in_(ids))
        return self.db.scalars(stmt.execution_options(populate_existing=True)).all()

    def count_active(self, user_id: UUID) -> int:
        stmt = self._owned(user_id).where(GeneratedImage.status.in_(ACTIVE))
        return self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0

    def fail_stale(self, user_id: UUID, older_than: datetime, message: str) -> None:
        """Jobs run in this process, so a restart can leave rows that will never finish."""
        owned = select(Project.id).where(Project.user_id == user_id)
        self.db.execute(
            update(GeneratedImage)
            .where(
                GeneratedImage.project_id.in_(owned),
                GeneratedImage.status.in_(ACTIVE),
                GeneratedImage.updated_at < older_than,
            )
            .values(status=GenerationStatus.FAILED, error_message=message, updated_at=func.now())
        )

    def claim_failed(self, generation_id: UUID, model: str) -> bool:
        """Atomically move failed -> pending, so two clicks cannot start (and bill) two jobs."""
        result = self.db.execute(
            update(GeneratedImage)
            .where(
                GeneratedImage.id == generation_id,
                GeneratedImage.status == GenerationStatus.FAILED,
            )
            .values(
                status=GenerationStatus.PENDING,
                error_message=None,
                model=model,
                updated_at=func.now(),
            )
        )
        return result.rowcount == 1

    def keys_for_upload(self, uploaded_image_id: UUID) -> list[str]:
        stmt = select(GeneratedImage.storage_url).where(
            GeneratedImage.uploaded_image_id == uploaded_image_id,
            GeneratedImage.storage_url.is_not(None),
        )
        return list(self.db.scalars(stmt).all())

    def gallery(
        self, user_id: UUID, where: list, limit: int, offset: int
    ) -> tuple[Sequence, int]:
        """Returns (rows of (generation, project name), total)."""
        base = self._owned(user_id).where(*where)
        total = self.db.scalar(select(func.count()).select_from(base.subquery())) or 0
        stmt = (
            base.add_columns(Project.name)
            .order_by(GeneratedImage.created_at.desc(), GeneratedImage.id)
            .limit(limit)
            .offset(offset)
        )
        return self.db.execute(stmt).all(), total

    def delete(self, row: GeneratedImage) -> None:
        self.db.delete(row)
