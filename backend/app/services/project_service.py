from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.models import Project
from app.repositories.projects import ProjectRepository
from app.repositories.uploads import UploadRepository
from app.schemas.project import ProjectCreate, ProjectDetail, ProjectOut
from app.schemas.upload import UploadedImageOut


class ProjectService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.projects = ProjectRepository(db)

    def create(self, user_id: UUID, data: ProjectCreate) -> Project:
        project = self.projects.add(Project(user_id=user_id, **data.model_dump()))
        self.db.commit()
        self.db.refresh(project)
        return project

    def detail(self, user_id: UUID, project_id: UUID) -> ProjectDetail:
        project = self.projects.get_for_user(project_id, user_id)
        if not project:
            raise NotFoundError("Project not found")
        images = UploadRepository(self.db).list_for_project(project.id)
        return ProjectDetail(
            **ProjectOut.model_validate(project).model_dump(),
            uploaded_images=[UploadedImageOut.model_validate(i) for i in images],
        )
