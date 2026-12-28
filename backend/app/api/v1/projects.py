from uuid import UUID

from fastapi import APIRouter, Query, Response

from app.api.deps import CurrentUser, DbSession
from app.api.v1.uploads import StorageDep
from app.schemas.common import Envelope
from app.schemas.project import (
    ProjectCreate,
    ProjectDetail,
    ProjectOut,
    ProjectPage,
    ProjectUpdate,
)
from app.services.project_service import ProjectService

router = APIRouter(prefix="/projects", tags=["projects"])


@router.post("", status_code=201)
def create_project(body: ProjectCreate, user: CurrentUser, db: DbSession) -> Envelope[ProjectOut]:
    project = ProjectService(db).create(user.id, body)
    return Envelope(data=ProjectOut.model_validate(project))


@router.get("/{project_id}")
def get_project(project_id: UUID, user: CurrentUser, db: DbSession) -> Envelope[ProjectDetail]:
    return Envelope(data=ProjectService(db).detail(user.id, project_id))


@router.get("")
def list_projects(
    user: CurrentUser,
    db: DbSession,
    search: str = Query("", max_length=120),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
) -> Envelope[ProjectPage]:
    return Envelope(data=ProjectService(db).list(user.id, search, limit, offset))


@router.patch("/{project_id}")
def update_project(
    project_id: UUID, body: ProjectUpdate, user: CurrentUser, db: DbSession
) -> Envelope[ProjectOut]:
    project = ProjectService(db).update(user.id, project_id, body)
    return Envelope(data=ProjectOut.model_validate(project))


@router.delete("/{project_id}", status_code=204)
def delete_project(
    project_id: UUID, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Response:
    ProjectService(db).delete(user.id, project_id, storage)
    return Response(status_code=204)
