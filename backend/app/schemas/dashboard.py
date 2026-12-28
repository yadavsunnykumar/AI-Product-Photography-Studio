from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.models.enums import GenerationStatus
from app.schemas.project import ProjectOut


class DashboardTotals(BaseModel):
    projects: int
    uploaded_images: int
    generated_images: int


class RecentGeneration(BaseModel):
    id: UUID
    project_id: UUID
    project_name: str
    generation_style: str
    status: GenerationStatus
    created_at: datetime


class DashboardSummary(BaseModel):
    totals: DashboardTotals
    recent_projects: list[ProjectOut]
    recent_generations: list[RecentGeneration]
