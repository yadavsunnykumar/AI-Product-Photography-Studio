from fastapi import APIRouter, Request

from app.api.deps import CurrentUser, DbSession
from app.core.config import get_settings
from app.core.exceptions import ForbiddenError
from app.core.rate_limit import AUTH_LIMIT, limiter
from app.schemas.auth import LoginRequest, RegisterRequest, TokenOut, UserOut
from app.schemas.common import Envelope
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", status_code=201)
@limiter.limit(AUTH_LIMIT)
def register(request: Request, body: RegisterRequest, db: DbSession) -> Envelope[TokenOut]:
    if not get_settings().allow_registration:
        raise ForbiddenError("Sign-up is closed on this server")
    return Envelope(data=AuthService(db).register(body))


@router.post("/login")
@limiter.limit(AUTH_LIMIT)
def login(request: Request, body: LoginRequest, db: DbSession) -> Envelope[TokenOut]:
    return Envelope(data=AuthService(db).login(body))


@router.get("/me")
def me(user: CurrentUser) -> Envelope[UserOut]:
    return Envelope(data=UserOut.model_validate(user))
