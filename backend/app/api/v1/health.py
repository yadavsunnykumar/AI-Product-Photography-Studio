from fastapi import APIRouter
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api.deps import DbSession
from app.core.exceptions import error_response
from app.schemas.common import Envelope

router = APIRouter(prefix="/health", tags=["health"])


@router.get("")
def live() -> Envelope[dict[str, str]]:
    return Envelope(data={"status": "ok"})


@router.get("/ready", response_model=Envelope[dict[str, str]])
def ready(db: DbSession):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return error_response(503, "database_unavailable", "Database is not reachable")
    return Envelope(data={"status": "ok", "database": "ok"})
