from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Request, Response, UploadFile

from app.api.deps import CurrentUser, DbSession
from app.core.config import get_settings
from app.core.rate_limit import UPLOAD_LIMIT, limiter
from app.schemas.common import Envelope
from app.schemas.upload import UploadedImageOut
from app.services.upload_service import UploadService
from app.storage import Storage, get_storage

router = APIRouter(prefix="/uploads", tags=["uploads"])
StorageDep = Annotated[Storage, Depends(get_storage)]


@router.post("", status_code=201)
@limiter.limit(UPLOAD_LIMIT)
def upload_image(
    request: Request,
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
    project_id: Annotated[UUID, Form()],
    file: Annotated[UploadFile, File()],
) -> Envelope[UploadedImageOut]:
    # Read one byte past the limit: enough to know the file is too large.
    data = file.file.read(get_settings().max_upload_bytes + 1)
    image = UploadService(db, storage).create(user.id, project_id, file.filename or "", data)
    return Envelope(data=UploadedImageOut.model_validate(image))


@router.get("/{image_id}")
def get_image(
    image_id: UUID, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Envelope[UploadedImageOut]:
    image = UploadService(db, storage).get(user.id, image_id)
    return Envelope(data=UploadedImageOut.model_validate(image))


@router.get("/{image_id}/content", response_class=Response)
def get_image_content(
    image_id: UUID, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Response:
    data, mime_type = UploadService(db, storage).content(user.id, image_id)
    return Response(
        data,
        media_type=mime_type,
        headers={"Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff"},
    )


@router.delete("/{image_id}")
def delete_image(
    image_id: UUID, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Envelope[None]:
    UploadService(db, storage).delete(user.id, image_id)
    return Envelope(data=None)
