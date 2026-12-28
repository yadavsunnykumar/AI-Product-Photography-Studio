from uuid import UUID

from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.schemas.common import Envelope
from app.schemas.project import ProjectCreate, ProjectDetail, ProjectOut
from app.services.project_service import ProjectService

router = APIRouter(prefix="/projects", tags=["projects"])


@router.post("", status_code=201)
def create_project(body: ProjectCreate, user: CurrentUser, db: DbSession) -> Envelope[ProjectOut]:
    project = ProjectService(db).create(user.id, body)
    return Envelope(data=ProjectOut.model_validate(project))


@router.get("/{project_id}")
def get_project(project_id: UUID, user: CurrentUser, db: DbSession) -> Envelope[ProjectDetail]:
    return Envelope(data=ProjectService(db).detail(user.id, project_id))
