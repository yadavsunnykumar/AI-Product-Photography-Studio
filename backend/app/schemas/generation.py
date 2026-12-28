from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.ai.options import AspectRatio, ModelGender, ProductType, Style
from app.models.enums import GenerationStatus

ShortText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]


class GenerationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    uploaded_image_id: UUID
    style: Style
    aspect_ratio: AspectRatio = AspectRatio.PORTRAIT_4_5
    variations: int = Field(default=1, ge=1, le=4)
    product_type: ProductType | None = None
    background: ShortText | None = None
    lighting: ShortText | None = None
    model_gender: ModelGender | None = None
    model_appearance: ShortText | None = None
    pose: ShortText | None = None


class GenerationOut(BaseModel):
    """The prompt and storage key stay on the server."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID
    uploaded_image_id: UUID
    provider: str
    model: str | None
    generation_style: Style
    settings: dict
    status: GenerationStatus
    error_message: str | None
    image_width: int | None
    image_height: int | None
    file_type: str | None
    file_size: int | None
    approved_at: datetime | None
    created_at: datetime
    updated_at: datetime
