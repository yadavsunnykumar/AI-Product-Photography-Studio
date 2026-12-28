import logging
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi.middleware import SlowAPIMiddleware

from app.api.v1.router import api_router
from app.core.body_limit import BodyLimitMiddleware
from app.core.config import get_settings
from app.core.exceptions import error_response, register_exception_handlers
from app.core.logging import configure_logging
from app.core.rate_limit import limiter

logger = logging.getLogger("app")


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)

    show_docs = settings.environment != "production"
    app = FastAPI(
        title="AI Product Photography Studio",
        version="0.1.0",
        docs_url="/docs" if show_docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if show_docs else None,
    )
    app.state.limiter = limiter
    register_exception_handlers(app)
    app.include_router(api_router)

    # 1 MB of headroom for the multipart envelope around the file.
    app.add_middleware(BodyLimitMiddleware, max_bytes=settings.max_upload_bytes + 1024 * 1024)
    # Middleware added last runs first, so CORS headers are also set on 429 and 500 responses.
    app.add_middleware(SlowAPIMiddleware)

    @app.middleware("http")
    async def log_requests(request: Request, call_next):
        request_id = uuid.uuid4().hex
        started = time.perf_counter()
        context = {"request_id": request_id, "method": request.method, "path": request.url.path}
        try:
            response = await call_next(request)
        except Exception:
            logger.exception("unhandled error", extra=context)
            response = error_response(500, "internal_error", "Something went wrong")
        duration = round((time.perf_counter() - started) * 1000, 1)
        logger.info(
            "request",
            extra={**context, "status": response.status_code, "duration_ms": duration},
        )
        response.headers["X-Request-ID"] = request_id
        return response

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )
    return app


app = create_app()
