from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class UploadedImageOut(BaseModel):
    """The storage key is deliberately not exposed."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    original_filename: str
    file_type: str
    file_size: int
    image_width: int
    image_height: int
    created_at: datetime
