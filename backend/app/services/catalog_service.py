from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.catalog import ServiceCatalog


async def list_active_catalog(
    db: AsyncSession,
    service_code: str | None = None,
) -> list[ServiceCatalog]:
    """Return active catalog items, optionally filtered by service_code."""
    stmt = select(ServiceCatalog).where(ServiceCatalog.is_active.is_(True))

    if service_code is not None and service_code.strip():
        stmt = stmt.where(
            ServiceCatalog.service_code == service_code.strip().lower()
        )

    stmt = stmt.order_by(
        ServiceCatalog.service_code.asc(),
        ServiceCatalog.price_toman.asc(),
        ServiceCatalog.id.asc(),
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())
