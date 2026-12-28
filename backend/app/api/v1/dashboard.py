from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.schemas.common import Envelope
from app.schemas.dashboard import DashboardSummary
from app.services.dashboard_service import DashboardService

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary")
def summary(user: CurrentUser, db: DbSession) -> Envelope[DashboardSummary]:
    return Envelope(data=DashboardService(db).summary(user.id))
