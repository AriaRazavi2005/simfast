from collections.abc import AsyncGenerator

from fastapi import Request
from sqlalchemy import event
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import get_settings
from app.db.base import Base


def create_engine_for_url(database_url: str) -> AsyncEngine:
    """Create an async SQLAlchemy engine and enable SQLite foreign keys when needed."""
    async_engine = create_async_engine(database_url, echo=False, future=True)

    if database_url.startswith("sqlite"):
        @event.listens_for(async_engine.sync_engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA busy_timeout=5000")
            cursor.close()

    return async_engine


def create_session_factory(
    target_engine: AsyncEngine,
) -> async_sessionmaker[AsyncSession]:
    """Build an async session factory bound to the provided engine."""
    return async_sessionmaker(
        bind=target_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )


engine = create_engine_for_url(get_settings().DATABASE_URL)
AsyncSessionLocal = create_session_factory(engine)


async def get_db(request: Request) -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency yielding an async database session."""
    session_factory = getattr(request.app.state, "session_factory", AsyncSessionLocal)
    async with session_factory() as session:
        yield session


async def init_db(target_engine: AsyncEngine | None = None) -> None:
    """Register all ORM models and create missing database tables."""
    import app.models  # noqa: F401

    active_engine = target_engine or engine
    async with active_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
