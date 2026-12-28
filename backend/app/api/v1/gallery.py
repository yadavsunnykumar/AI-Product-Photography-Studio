from uuid import UUID

from fastapi import APIRouter, Query

from app.ai.options import Style
from app.api.deps import CurrentUser, DbSession
from app.api.v1.uploads import StorageDep
from app.schemas.common import Envelope
from app.schemas.gallery import GalleryFilter, GalleryPage
from app.services.generation_service import GenerationService

router = APIRouter(prefix="/gallery", tags=["gallery"])


@router.get("")
def gallery(
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
    show: GalleryFilter = GalleryFilter.ALL,
    style: Style | None = None,
    project_id: UUID | None = None,
    limit: int = Query(24, ge=1, le=100),
    offset: int = Query(0, ge=0),
) -> Envelope[GalleryPage]:
    service = GenerationService(db, storage)
    return Envelope(data=service.gallery(user.id, show, style, project_id, limit, offset))
