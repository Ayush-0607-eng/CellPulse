import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import APP_VERSION, router
from app.core.errors import register_error_handlers
from app.core.middleware import RateLimitMiddleware, RequestSizeLimitMiddleware, SecurityHeadersMiddleware
from app.core.settings import get_settings
from app.ml.model_store import load_model_store


def create_app() -> FastAPI:
    settings = get_settings()
    logging.basicConfig(level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s %(message)s")

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        application.state.model_store = load_model_store()
        yield

    docs_url = "/api/docs" if settings.enable_api_docs else None
    application = FastAPI(
        title="EV Battery Intelligence API",
        description="Machine-learning battery State of Health, Remaining Useful Life and anomaly detection.",
        version=APP_VERSION,
        docs_url=docs_url,
        redoc_url=None,
        openapi_url="/api/openapi.json" if settings.enable_api_docs else None,
        lifespan=lifespan,
    )
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(RateLimitMiddleware, per_minute=settings.rate_limit_per_minute, trust_proxy_headers=settings.trust_proxy_headers)
    application.add_middleware(RequestSizeLimitMiddleware, max_bytes=settings.max_request_bytes)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
        max_age=600,
    )
    register_error_handlers(application)
    application.include_router(router)
    return application


app = create_app()
