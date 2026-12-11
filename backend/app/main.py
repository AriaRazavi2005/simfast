from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.adapters.sms_provider import create_sms_provider
from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.db.database import (
    AsyncSessionLocal,
    create_engine_for_url,
    create_session_factory,
    engine,
    init_db,
)
from app.db.seed import run_seed
from app.routers.auth import router as auth_router
from app.routers.catalog import router as catalog_router
from app.routers.history import router as history_router
from app.routers.orders import router as orders_router
from app.routers.wallet import router as wallet_router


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

    application.state.settings = settings
    application.state.engine = app_engine
    application.state.session_factory = session_factory
    application.state.revoked_jtis = set()
    application.state.payment_intents = {}
    application.state.sms_provider = create_sms_provider(settings)

    @application.exception_handler(AppError)
    async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error_code": exc.error_code,
                "message": exc.message,
            },
        )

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

    application.include_router(auth_router)
    application.include_router(catalog_router)
    application.include_router(history_router)
    application.include_router(orders_router)
    application.include_router(wallet_router)

    return application


app = create_app()
