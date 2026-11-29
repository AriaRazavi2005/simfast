from collections.abc import AsyncGenerator

import pytest
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import create_engine_for_url, create_session_factory, init_db
from app.db.seed import DEFAULT_CATALOG_ITEMS, run_seed, seed_catalog
from app.models.catalog import ServiceCatalog


@pytest.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Provide an isolated in-memory SQLite session with all tables initialized."""
    test_engine = create_engine_for_url("sqlite+aiosqlite:///:memory:")
    await init_db(test_engine)
    session_factory = create_session_factory(test_engine)

    async with session_factory() as session:
        yield session

    await test_engine.dispose()


async def test_seed_catalog_inserts_six_sample_services(
    db_session: AsyncSession,
) -> None:
    inserted = await seed_catalog(db_session)
    assert inserted == len(DEFAULT_CATALOG_ITEMS) == 6

    rows = (await db_session.execute(select(ServiceCatalog))).scalars().all()
    assert len(rows) == 6
    assert {row.service_code for row in rows} == {
        "telegram",
        "openai",
        "whatsapp",
        "google",
        "apple",
    }

    telegram_rows = [row for row in rows if row.service_code == "telegram"]
    assert len(telegram_rows) == 2

    out_of_stock = [row for row in rows if row.stock_count == 0]
    assert len(out_of_stock) == 1
    assert out_of_stock[0].service_code == "apple"
    assert out_of_stock[0].country_code == "US"

    for row in rows:
        assert row.price_toman > 0
        assert 0.0 <= row.success_rate <= 100.0
        assert row.is_active is True


async def test_seed_catalog_is_idempotent(db_session: AsyncSession) -> None:
    first_inserted = await seed_catalog(db_session)
    second_inserted = await seed_catalog(db_session)
    third_inserted = await seed_catalog(db_session)

    assert first_inserted == 6
    assert second_inserted == 0
    assert third_inserted == 0

    rows = (await db_session.execute(select(ServiceCatalog))).scalars().all()
    assert len(rows) == 6


async def test_seed_catalog_preserves_existing_edits_and_fills_missing(
    db_session: AsyncSession,
) -> None:
    assert await seed_catalog(db_session) == 6

    telegram_us = (
        await db_session.execute(
            select(ServiceCatalog).where(
                ServiceCatalog.service_code == "telegram",
                ServiceCatalog.country_code == "US",
            )
        )
    ).scalar_one()
    telegram_us.price_toman = 99000

    await db_session.execute(
        delete(ServiceCatalog).where(
            ServiceCatalog.service_code == "google",
            ServiceCatalog.country_code == "NL",
        )
    )
    await db_session.commit()

    inserted_again = await seed_catalog(db_session)
    assert inserted_again == 1

    rows = (await db_session.execute(select(ServiceCatalog))).scalars().all()
    assert len(rows) == 6

    refreshed_telegram_us = (
        await db_session.execute(
            select(ServiceCatalog).where(
                ServiceCatalog.service_code == "telegram",
                ServiceCatalog.country_code == "US",
            )
        )
    ).scalar_one()
    assert refreshed_telegram_us.price_toman == 99000

    restored_google_nl = (
        await db_session.execute(
            select(ServiceCatalog).where(
                ServiceCatalog.service_code == "google",
                ServiceCatalog.country_code == "NL",
            )
        )
    ).scalar_one()
    assert restored_google_nl.price_toman == 49000


async def test_run_seed_initializes_tables_and_seeds_cleanly() -> None:
    test_engine = create_engine_for_url("sqlite+aiosqlite:///:memory:")
    try:
        first_inserted = await run_seed(test_engine)
        second_inserted = await run_seed(test_engine)

        assert first_inserted == 6
        assert second_inserted == 0

        session_factory = create_session_factory(test_engine)
        async with session_factory() as session:
            rows = (await session.execute(select(ServiceCatalog))).scalars().all()
            assert len(rows) == 6
    finally:
        await test_engine.dispose()
