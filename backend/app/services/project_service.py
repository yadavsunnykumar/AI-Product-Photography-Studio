from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.models import Project
from app.repositories.projects import ProjectRepository
from app.repositories.uploads import UploadRepository
from app.schemas.project import (
    ProjectCreate,
    ProjectDetail,
    ProjectListItem,
    ProjectOut,
    ProjectPage,
    ProjectUpdate,
)
from app.schemas.upload import UploadedImageOut
from app.services.files import delete_files
from app.storage import Storage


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

    def list(self, user_id: UUID, search: str, limit: int, offset: int) -> ProjectPage:
        rows, total = self.projects.page_for_user(user_id, search.strip(), limit, offset)
        items = [
            ProjectListItem(
                **ProjectOut.model_validate(project).model_dump(),
                image_count=images,
                generated_count=generated,
            )
            for project, images, generated in rows
        ]
        return ProjectPage(items=items, total=total)

    def update(self, user_id: UUID, project_id: UUID, data: ProjectUpdate) -> Project:
        project = self._owned(user_id, project_id)
        project.name, project.description = data.name, data.description
        self.db.commit()
        self.db.refresh(project)
        return project

    def delete(self, user_id: UUID, project_id: UUID, storage: Storage) -> None:
        self._owned(user_id, project_id)
        keys = self.projects.file_keys(project_id)
        self.projects.delete(project_id)
        self.db.commit()
        delete_files(storage, keys)

    def _owned(self, user_id: UUID, project_id: UUID) -> Project:
        project = self.projects.get_for_user(project_id, user_id)
        if not project:
            raise NotFoundError("Project not found")
        return project
