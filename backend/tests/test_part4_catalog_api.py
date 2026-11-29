from collections.abc import AsyncGenerator
from pathlib import Path

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.db.database import create_engine_for_url, create_session_factory, get_db, init_db
from app.db.seed import seed_catalog
from app.main import create_app
from app.models.catalog import ServiceCatalog

EXPECTED_CATALOG_KEYS = {
    "id",
    "service_code",
    "service_name",
    "country_code",
    "country_name",
    "operator_name",
    "price_toman",
    "stock_count",
    "success_rate",
}


@pytest.fixture
async def seeded_api_client() -> AsyncGenerator[
    tuple[httpx.AsyncClient, AsyncSession], None
]:
    """Provide an AsyncClient wired to an isolated seeded in-memory SQLite DB."""
    test_engine = create_engine_for_url("sqlite+aiosqlite:///:memory:")
    await init_db(test_engine)
    session_factory = create_session_factory(test_engine)

    async with session_factory() as seed_session:
        await seed_catalog(seed_session)

    app = create_app(Settings(_env_file=None, SEED_ON_STARTUP=False))

    async def _override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db

    async with (
        httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        ) as client,
        session_factory() as inspection_session,
    ):
        yield client, inspection_session

    app.dependency_overrides.clear()
    await test_engine.dispose()


async def test_get_catalog_returns_all_active_seeded_items_matching_openapi(
    seeded_api_client: tuple[httpx.AsyncClient, AsyncSession],
) -> None:
    client, _ = seeded_api_client
    response = await client.get("/api/catalog")

    assert response.status_code == 200
    items = response.json()
    assert len(items) == 6

    for item in items:
        assert set(item.keys()) == EXPECTED_CATALOG_KEYS
        assert isinstance(item["id"], int)
        assert isinstance(item["service_code"], str)
        assert isinstance(item["service_name"], str)
        assert isinstance(item["country_code"], str)
        assert isinstance(item["country_name"], str)
        assert isinstance(item["operator_name"], str)
        assert isinstance(item["price_toman"], int)
        assert isinstance(item["stock_count"], int)
        assert isinstance(item["success_rate"], float)

    telegram_us = next(
        item
        for item in items
        if item["service_code"] == "telegram" and item["country_code"] == "US"
    )
    assert telegram_us["price_toman"] == 55000
    assert telegram_us["stock_count"] == 142
    assert telegram_us["success_rate"] == 94.5


async def test_get_catalog_filters_by_service_code_case_insensitive(
    seeded_api_client: tuple[httpx.AsyncClient, AsyncSession],
) -> None:
    client, _ = seeded_api_client

    telegram_res = await client.get("/api/catalog", params={"service_code": "telegram"})
    assert telegram_res.status_code == 200
    telegram_items = telegram_res.json()
    assert len(telegram_items) == 2
    assert [item["country_code"] for item in telegram_items] == ["ID", "US"]
    assert [item["price_toman"] for item in telegram_items] == [32000, 55000]

    openai_res = await client.get("/api/catalog", params={"service_code": "  OpenAI  "})
    assert openai_res.status_code == 200
    openai_items = openai_res.json()
    assert len(openai_items) == 1
    assert openai_items[0]["service_code"] == "openai"
    assert openai_items[0]["country_code"] == "GB"


async def test_get_catalog_unknown_service_code_returns_empty_list(
    seeded_api_client: tuple[httpx.AsyncClient, AsyncSession],
) -> None:
    client, _ = seeded_api_client
    response = await client.get("/api/catalog", params={"service_code": "nonexistent"})

    assert response.status_code == 200
    assert response.json() == []


async def test_get_catalog_excludes_inactive_items(
    seeded_api_client: tuple[httpx.AsyncClient, AsyncSession],
) -> None:
    client, db_session = seeded_api_client
    db_session.add(
        ServiceCatalog(
            service_code="discord",
            service_name="دیسکورد (Discord)",
            country_code="DE",
            country_name="آلمان",
            operator_name="virtual9",
            price_toman=45000,
            stock_count=20,
            success_rate=90.0,
            is_active=False,
        )
    )
    await db_session.commit()

    all_res = await client.get("/api/catalog")
    assert all_res.status_code == 200
    assert len(all_res.json()) == 6

    discord_res = await client.get("/api/catalog", params={"service_code": "discord"})
    assert discord_res.status_code == 200
    assert discord_res.json() == []


async def test_get_catalog_cors_header_for_vite_frontend(
    seeded_api_client: tuple[httpx.AsyncClient, AsyncSession],
) -> None:
    client, _ = seeded_api_client
    response = await client.get(
        "/api/catalog",
        headers={"Origin": "http://localhost:5173"},
    )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert response.headers.get("access-control-allow-credentials") == "true"


async def test_openapi_schema_contains_catalog_endpoint_and_fields(
    seeded_api_client: tuple[httpx.AsyncClient, AsyncSession],
) -> None:
    client, _ = seeded_api_client
    response = await client.get("/openapi.json")

    assert response.status_code == 200
    schema = response.json()
    assert "/api/catalog" in schema["paths"]

    get_op = schema["paths"]["/api/catalog"]["get"]
    params = {p["name"]: p for p in get_op.get("parameters", [])}
    assert "service_code" in params
    assert params["service_code"]["in"] == "query"
    assert params["service_code"]["required"] is False

    catalog_schema = schema["components"]["schemas"]["CatalogItem"]
    assert set(catalog_schema["required"]) == EXPECTED_CATALOG_KEYS


async def test_app_lifespan_auto_initializes_and_seeds_real_sqlite_file(
    tmp_path: Path,
) -> None:
    db_path = tmp_path / "lifespan.db"
    app = create_app(
        Settings(
            _env_file=None,
            DATABASE_URL=f"sqlite+aiosqlite:///{db_path.as_posix()}",
            SEED_ON_STARTUP=True,
        )
    )

    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            first_res = await client.get("/api/catalog")
            assert first_res.status_code == 200
            assert len(first_res.json()) == 6

    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            second_res = await client.get("/api/catalog")
            assert second_res.status_code == 200
            assert len(second_res.json()) == 6
