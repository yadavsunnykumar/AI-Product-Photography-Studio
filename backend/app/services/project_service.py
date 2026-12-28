from uuid import UUID

from sqlalchemy.orm import Session

from app.models import Project
from app.repositories.projects import ProjectRepository
from app.schemas.project import ProjectCreate


class ProjectService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.projects = ProjectRepository(db)

    def create(self, user_id: UUID, data: ProjectCreate) -> Project:
        project = self.projects.add(Project(user_id=user_id, **data.model_dump()))
        self.db.commit()
        self.db.refresh(project)
        return project
