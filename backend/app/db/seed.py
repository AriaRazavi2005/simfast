import asyncio

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.db.database import create_session_factory, engine, init_db
from app.models.catalog import ServiceCatalog

DEFAULT_CATALOG_ITEMS: tuple[dict[str, object], ...] = (
    {
        "service_code": "telegram",
        "service_name": "تلگرام (Telegram)",
        "country_code": "US",
        "country_name": "ایالات متحده",
        "operator_name": "virtual21",
        "price_toman": 55000,
        "stock_count": 142,
        "success_rate": 94.5,
        "is_active": True,
    },
    {
        "service_code": "telegram",
        "service_name": "تلگرام (Telegram)",
        "country_code": "ID",
        "country_name": "اندونزی",
        "operator_name": "virtual4",
        "price_toman": 32000,
        "stock_count": 85,
        "success_rate": 91.2,
        "is_active": True,
    },
    {
        "service_code": "openai",
        "service_name": "اوپن‌ای‌آی (OpenAI / ChatGPT)",
        "country_code": "GB",
        "country_name": "بریتانیا",
        "operator_name": "virtual38",
        "price_toman": 68000,
        "stock_count": 64,
        "success_rate": 96.0,
        "is_active": True,
    },
    {
        "service_code": "whatsapp",
        "service_name": "واتساپ (WhatsApp)",
        "country_code": "DE",
        "country_name": "آلمان",
        "operator_name": "virtual12",
        "price_toman": 74000,
        "stock_count": 39,
        "success_rate": 92.8,
        "is_active": True,
    },
    {
        "service_code": "google",
        "service_name": "گوگل (Google)",
        "country_code": "NL",
        "country_name": "هلند",
        "operator_name": "virtual18",
        "price_toman": 49000,
        "stock_count": 110,
        "success_rate": 95.4,
        "is_active": True,
    },
    {
        "service_code": "apple",
        "service_name": "اپل آیدی (Apple ID)",
        "country_code": "US",
        "country_name": "ایالات متحده",
        "operator_name": "virtual7",
        "price_toman": 89000,
        "stock_count": 0,
        "success_rate": 88.0,
        "is_active": True,
    },
)


async def seed_catalog(session: AsyncSession) -> int:
    """Insert missing default service catalog entries without duplicating existing rows."""
    result = await session.execute(
        select(
            ServiceCatalog.service_code,
            ServiceCatalog.country_code,
            ServiceCatalog.operator_name,
        )
    )
    existing_keys = {(row[0], row[1], row[2]) for row in result.all()}

    new_items = [
        ServiceCatalog(**item)
        for item in DEFAULT_CATALOG_ITEMS
        if (item["service_code"], item["country_code"], item["operator_name"])
        not in existing_keys
    ]

    if not new_items:
        return 0

    session.add_all(new_items)
    await session.commit()
    return len(new_items)


async def run_seed(target_engine: AsyncEngine | None = None) -> int:
    """Initialize schema if needed and run the idempotent catalog seed."""
    active_engine = target_engine or engine
    await init_db(active_engine)
    session_factory = create_session_factory(active_engine)
    async with session_factory() as session:
        return await seed_catalog(session)


if __name__ == "__main__":
    inserted = asyncio.run(run_seed())
    print(f"Seeded {inserted} catalog item(s).")
