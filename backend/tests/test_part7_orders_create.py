import asyncio
from collections.abc import AsyncGenerator
from pathlib import Path

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.db.database import create_engine_for_url, create_session_factory, get_db, init_db
from app.db.seed import seed_catalog
from app.main import create_app
from app.models.catalog import ServiceCatalog
from app.models.enums import OrderStatus, TransactionType
from app.models.order import Order
from app.models.transaction import Transaction
from app.models.wallet import Wallet


@pytest.fixture
async def order_client() -> AsyncGenerator[
    tuple[httpx.AsyncClient, AsyncSession, object], None
]:
    """Provide AsyncClient + seeded in-memory DB for order creation tests."""
    test_engine = create_engine_for_url("sqlite+aiosqlite:///:memory:")
    await init_db(test_engine)
    session_factory = create_session_factory(test_engine)

    async with session_factory() as seed_session:
        await seed_catalog(seed_session)

    settings = Settings(
        _env_file=None,
        SECRET_KEY="test-secret-key-for-part7-orders-32bytes!",
        PAYMENT_WEBHOOK_SECRET="test-webhook-secret-part7-32bytes!",
        PAYMENT_SANDBOX_AUTO_SETTLE=True,
        SEED_ON_STARTUP=False,
    )
    app = create_app(settings)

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
        yield client, inspection_session, (app, session_factory)

    app.dependency_overrides.clear()
    await test_engine.dispose()


async def _register_and_topup(
    client: httpx.AsyncClient,
    phone: str,
    amount: int = 0,
) -> dict[str, str]:
    reg = await client.post(
        "/api/auth/register",
        json={"phone_number": phone, "password": "Pass@1234"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    if amount > 0:
        topup = await client.post(
            "/api/wallet/topup",
            json={"amount": amount, "gateway": "rial"},
            headers=headers,
        )
        assert topup.status_code == 200
    return headers


async def _find_catalog_id(
    client: httpx.AsyncClient,
    service_code: str,
    country_code: str,
) -> int:
    res = await client.get("/api/catalog", params={"service_code": service_code})
    assert res.status_code == 200
    match = next(
        item for item in res.json() if item["country_code"] == country_code
    )
    return match["id"]


async def test_create_order_requires_authentication(
    order_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, _, _ = order_client
    res = await client.post("/api/orders", json={"catalog_id": 1})
    assert res.status_code == 401
    assert res.json()["error_code"] == "UNAUTHORIZED"


async def test_create_order_success_holds_funds_decrements_stock_and_creates_order(
    order_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, _ = order_client
    headers = await _register_and_topup(client, "09123456789", amount=100000)
    telegram_us_id = await _find_catalog_id(client, "telegram", "US")

    res = await client.post(
        "/api/orders",
        json={"catalog_id": telegram_us_id},
        headers=headers,
    )
    assert res.status_code == 201
    data = res.json()

    assert set(data.keys()) == {
        "id",
        "service_name",
        "country_name",
        "virtual_number",
        "otp_code",
        "price_toman",
        "status",
        "expires_at",
        "remaining_seconds",
        "created_at",
    }
    assert data["service_name"] == "تلگرام (Telegram)"
    assert data["country_name"] == "ایالات متحده"
    assert data["virtual_number"].startswith("+1")
    assert data["otp_code"] is None
    assert data["price_toman"] == 55000
    assert data["status"] == "WAITING_FOR_SMS"
    assert 840 <= data["remaining_seconds"] <= 900

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["wallet"]["available_balance"] == 45000
    assert me_res.json()["wallet"]["locked_balance"] == 55000

    cat_row = (
        await db_session.execute(
            select(ServiceCatalog).where(ServiceCatalog.id == telegram_us_id)
        )
    ).scalar_one()
    assert cat_row.stock_count == 141

    hold_tx = (
        await db_session.execute(
            select(Transaction).where(Transaction.tx_type == TransactionType.HOLD)
        )
    ).scalar_one()
    assert hold_tx.order_id == data["id"]
    assert hold_tx.amount == 55000


async def test_create_order_insufficient_balance_returns_400_with_deficit_and_no_order(
    order_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, _ = order_client
    headers = await _register_and_topup(client, "09120001122", amount=20000)
    telegram_us_id = await _find_catalog_id(client, "telegram", "US")

    res = await client.post(
        "/api/orders",
        json={"catalog_id": telegram_us_id},
        headers=headers,
    )
    assert res.status_code == 400
    err = res.json()
    assert err["error_code"] == "INSUFFICIENT_BALANCE"
    assert "35,000" in err["message"]

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.json()["wallet"]["available_balance"] == 20000
    assert me_res.json()["wallet"]["locked_balance"] == 0
    assert (await db_session.execute(select(Order))).scalars().all() == []


async def test_create_order_out_of_stock_returns_400(
    order_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, _, _ = order_client
    headers = await _register_and_topup(client, "09121112233", amount=200000)
    apple_us_id = await _find_catalog_id(client, "apple", "US")

    res = await client.post(
        "/api/orders",
        json={"catalog_id": apple_us_id},
        headers=headers,
    )
    assert res.status_code == 400
    assert res.json()["error_code"] == "OUT_OF_STOCK"


async def test_create_order_nonexistent_or_inactive_catalog_returns_404(
    order_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, _ = order_client
    headers = await _register_and_topup(client, "09122223344", amount=200000)

    missing_res = await client.post(
        "/api/orders",
        json={"catalog_id": 99999},
        headers=headers,
    )
    assert missing_res.status_code == 404
    assert missing_res.json()["error_code"] == "CATALOG_ITEM_NOT_FOUND"

    inactive_item = ServiceCatalog(
        service_code="discord",
        service_name="دیسکورد (Discord)",
        country_code="DE",
        country_name="آلمان",
        operator_name="virtual9",
        price_toman=40000,
        stock_count=10,
        success_rate=90.0,
        is_active=False,
    )
    db_session.add(inactive_item)
    await db_session.commit()

    inactive_res = await client.post(
        "/api/orders",
        json={"catalog_id": inactive_item.id},
        headers=headers,
    )
    assert inactive_res.status_code == 404
    assert inactive_res.json()["error_code"] == "CATALOG_ITEM_NOT_FOUND"


async def test_create_order_provider_failure_returns_502_and_immediately_refunds_hold(
    order_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, (app, _) = order_client
    headers = await _register_and_topup(client, "09123334455", amount=100000)
    telegram_us_id = await _find_catalog_id(client, "telegram", "US")

    app.state.sms_provider.fail_next_buy = True

    res = await client.post(
        "/api/orders",
        json={"catalog_id": telegram_us_id},
        headers=headers,
    )
    assert res.status_code == 502
    assert res.json()["error_code"] == "PROVIDER_UNAVAILABLE"

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.json()["wallet"]["available_balance"] == 100000
    assert me_res.json()["wallet"]["locked_balance"] == 0

    cat_row = (
        await db_session.execute(
            select(ServiceCatalog).where(ServiceCatalog.id == telegram_us_id)
        )
    ).scalar_one()
    assert cat_row.stock_count == 142

    assert (await db_session.execute(select(Order))).scalars().all() == []

    tx_types = [
        tx.tx_type
        for tx in (
            await db_session.execute(select(Transaction).order_by(Transaction.id.asc()))
        )
        .scalars()
        .all()
    ]
    assert tx_types == [
        TransactionType.DEPOSIT,
        TransactionType.HOLD,
        TransactionType.REFUND,
    ]


async def test_concurrent_order_requests_prevent_double_spending(
    tmp_path: Path,
) -> None:
    db_path = tmp_path / "concurrent_orders.db"
    settings = Settings(
        _env_file=None,
        DATABASE_URL=f"sqlite+aiosqlite:///{db_path.as_posix()}",
        SECRET_KEY="test-secret-key-for-concurrency-32bytes!",
        PAYMENT_SANDBOX_AUTO_SETTLE=True,
        SEED_ON_STARTUP=True,
    )
    app = create_app(settings)

    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            headers = await _register_and_topup(client, "09128889900", amount=55000)
            telegram_us_id = await _find_catalog_id(client, "telegram", "US")

            r1, r2 = await asyncio.gather(
                client.post(
                    "/api/orders",
                    json={"catalog_id": telegram_us_id},
                    headers=headers,
                ),
                client.post(
                    "/api/orders",
                    json={"catalog_id": telegram_us_id},
                    headers=headers,
                ),
            )
            assert sorted([r1.status_code, r2.status_code]) == [201, 400]

            me_res = await client.get("/api/me", headers=headers)
            assert me_res.status_code == 200
            assert me_res.json()["wallet"]["available_balance"] == 0
            assert me_res.json()["wallet"]["locked_balance"] == 55000

        async with app.state.session_factory() as verify_session:
            orders = (await verify_session.execute(select(Order))).scalars().all()
            assert len(orders) == 1
            wallet = (await verify_session.execute(select(Wallet))).scalar_one()
            assert wallet.available_balance == 0
            assert wallet.locked_balance == 55000


async def test_order_persists_across_fresh_session(
    order_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, _, (_, session_factory) = order_client
    headers = await _register_and_topup(client, "09124445566", amount=100000)
    telegram_us_id = await _find_catalog_id(client, "telegram", "US")

    res = await client.post(
        "/api/orders",
        json={"catalog_id": telegram_us_id},
        headers=headers,
    )
    assert res.status_code == 201
    order_id = res.json()["id"]

    async with session_factory() as fresh_session:
        saved = (
            await fresh_session.execute(select(Order).where(Order.id == order_id))
        ).scalar_one()
        assert saved.status == OrderStatus.WAITING_FOR_SMS
        assert saved.price_toman == 55000
        assert saved.expires_at > saved.created_at
