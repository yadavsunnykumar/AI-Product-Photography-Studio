from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Project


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
