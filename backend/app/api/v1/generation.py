from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response

from app.ai.export import DownloadFormat
from app.ai.providers import get_provider
from app.ai.providers.base import ImageProvider
from app.api.deps import CurrentUser, DbSession
from app.api.v1.uploads import StorageDep
from app.core.rate_limit import GENERATION_LIMIT, limiter
from app.schemas.common import Envelope
from app.schemas.generation import GenerationCreate, GenerationOut
from app.services.generation_service import GenerationService
from app.services.generation_worker import run_generation

router = APIRouter(prefix="/generation", tags=["generation"])
ProviderDep = Annotated[ImageProvider, Depends(get_provider)]


@router.post("", status_code=202)
@limiter.limit(GENERATION_LIMIT)
def create_generation(
    request: Request,
    body: GenerationCreate,
    background: BackgroundTasks,
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
    provider: ProviderDep,
) -> Envelope[list[GenerationOut]]:
    rows = GenerationService(db, storage).create(user.id, body, provider)
    background.add_task(run_generation, [r.id for r in rows], user.id, provider, storage)
    return Envelope(data=[GenerationOut.model_validate(r) for r in rows])


@router.get("/project/{project_id}")
def list_project_generations(
    project_id: UUID, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Envelope[list[GenerationOut]]:
    rows = GenerationService(db, storage).list_for_project(user.id, project_id)
    return Envelope(data=[GenerationOut.model_validate(r) for r in rows])


@router.get("/{generation_id}")
def get_generation(
    generation_id: UUID, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Envelope[GenerationOut]:
    row = GenerationService(db, storage).get(user.id, generation_id)
    return Envelope(data=GenerationOut.model_validate(row))


@router.get("/{generation_id}/content", response_class=Response)
def get_generation_content(
    generation_id: UUID, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Response:
    data, mime_type = GenerationService(db, storage).content(user.id, generation_id)
    return Response(
        data,
        media_type=mime_type,
        headers={"Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff"},
    )


@router.post("/{generation_id}/retry", status_code=202)
@limiter.limit(GENERATION_LIMIT)
def retry_generation(
    request: Request,
    generation_id: UUID,
    background: BackgroundTasks,
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
    provider: ProviderDep,
) -> Envelope[GenerationOut]:
    row = GenerationService(db, storage).retry(user.id, generation_id, provider)
    background.add_task(run_generation, [row.id], user.id, provider, storage)
    return Envelope(data=GenerationOut.model_validate(row))


@router.post("/{generation_id}/approval")
def approve_generation(
    generation_id: UUID, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Envelope[GenerationOut]:
    row = GenerationService(db, storage).set_approval(user.id, generation_id, True)
    return Envelope(data=GenerationOut.model_validate(row))


@router.delete("/{generation_id}/approval")
def withdraw_approval(
    generation_id: UUID, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Envelope[GenerationOut]:
    row = GenerationService(db, storage).set_approval(user.id, generation_id, False)
    return Envelope(data=GenerationOut.model_validate(row))


@router.get("/{generation_id}/download", response_class=Response)
def download_generation(
    generation_id: UUID,
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
    format: DownloadFormat = DownloadFormat.PNG,
) -> Response:
    data, mime_type, name = GenerationService(db, storage).download(user.id, generation_id, format)
    return Response(
        data,
        media_type=mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{name}"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/{generation_id}", status_code=204)
def delete_generation(
    generation_id: UUID, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Response:
    GenerationService(db, storage).delete(user.id, generation_id)
    return Response(status_code=204)
