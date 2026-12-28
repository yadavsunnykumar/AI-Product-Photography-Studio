from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.models.enums import ProductCategory
from app.schemas.upload import UploadedImageOut

ProjectName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class ProjectCreate(BaseModel):
    name: ProjectName
    category: ProductCategory
    description: str | None = Field(default=None, max_length=2000)


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    category: ProductCategory
    description: str | None
    created_at: datetime
    updated_at: datetime


class ProjectUpdate(BaseModel):
    """Category is fixed, because product types and prompts depend on it."""

    model_config = ConfigDict(extra="forbid")

    name: ProjectName
    description: str | None = Field(default=None, max_length=2000)


class ProjectListItem(ProjectOut):
    image_count: int
    generated_count: int


class ProjectPage(BaseModel):
    items: list[ProjectListItem]
    total: int


class ProjectDetail(ProjectOut):
    uploaded_images: list[UploadedImageOut]
