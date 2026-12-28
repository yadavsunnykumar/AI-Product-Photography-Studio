from enum import StrEnum

from pydantic import BaseModel

from app.schemas.generation import GenerationOut


class GalleryFilter(StrEnum):
    ALL = "all"
    COMPLETED = "completed"
    APPROVED = "approved"
    FAILED = "failed"


class GalleryItem(GenerationOut):
    project_name: str


class GalleryPage(BaseModel):
    items: list[GalleryItem]
    total: int
