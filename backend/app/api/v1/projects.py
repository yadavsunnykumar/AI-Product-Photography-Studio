from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.schemas.common import Envelope
from app.schemas.project import ProjectCreate, ProjectOut
from app.services.project_service import ProjectService

router = APIRouter(prefix="/projects", tags=["projects"])


@router.post("", status_code=201)
def create_project(body: ProjectCreate, user: CurrentUser, db: DbSession) -> Envelope[ProjectOut]:
    project = ProjectService(db).create(user.id, body)
    return Envelope(data=ProjectOut.model_validate(project))
