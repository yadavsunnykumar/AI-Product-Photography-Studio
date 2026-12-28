from uuid import UUID

from sqlalchemy.orm import Session

from app.models import GeneratedImage, UploadedImage
from app.repositories.images import ImageRepository
from app.repositories.projects import ProjectRepository
from app.schemas.dashboard import DashboardSummary, DashboardTotals, RecentGeneration
from app.schemas.project import ProjectOut


class DashboardService:
    def __init__(self, db: Session) -> None:
        self.projects = ProjectRepository(db)
        self.images = ImageRepository(db)

    def summary(self, user_id: UUID) -> DashboardSummary:
        return DashboardSummary(
            totals=DashboardTotals(
                projects=self.projects.count_for_user(user_id),
                uploaded_images=self.images.count_for_user(UploadedImage, user_id),
                generated_images=self.images.count_for_user(GeneratedImage, user_id),
            ),
            recent_projects=[
                ProjectOut.model_validate(p) for p in self.projects.recent_for_user(user_id)
            ],
            recent_generations=[
                RecentGeneration.model_validate(row, from_attributes=True)
                for row in self.images.recent_generations(user_id)
            ],
        )
