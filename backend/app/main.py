from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import Settings, get_settings
from app.db.database import (
    AsyncSessionLocal,
    create_engine_for_url,
    create_session_factory,
    engine,
    init_db,
)
from app.db.seed import run_seed
from app.routers.catalog import router as catalog_router


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build and configure the FastAPI application instance."""
    settings = settings or get_settings()

    if settings.DATABASE_URL == get_settings().DATABASE_URL:
        app_engine = engine
        session_factory = AsyncSessionLocal
    else:
        app_engine = create_engine_for_url(settings.DATABASE_URL)
        session_factory = create_session_factory(app_engine)

    @asynccontextmanager
    async def lifespan(_application: FastAPI):
        await init_db(app_engine)
        if settings.SEED_ON_STARTUP:
            await run_seed(app_engine)
        yield
        await app_engine.dispose()

    application = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="SimFast — سامانه خرید شماره مجازی و دریافت بلادرنگ کد فعال‌سازی (OTP)",
        lifespan=lifespan,
    )

    application.state.engine = app_engine
    application.state.session_factory = session_factory

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.get("/health", tags=["System"])
    async def health_check() -> dict[str, str]:
        return {
            "status": "ok",
            "service": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "environment": settings.ENVIRONMENT,
        }

    application.include_router(catalog_router)

    return application


app = create_app()
