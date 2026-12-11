from collections.abc import AsyncGenerator
from datetime import timedelta

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.db.base import utcnow
from app.db.database import create_engine_for_url, create_session_factory, get_db, init_db
from app.db.seed import seed_catalog
from app.main import create_app
from app.models.catalog import ServiceCatalog
from app.models.enums import OrderStatus, TransactionType
from app.models.order import Order
from app.models.transaction import Transaction


@pytest.fixture
async def lifecycle_client() -> AsyncGenerator[
    tuple[httpx.AsyncClient, AsyncSession, object], None
]:
    """Provide AsyncClient + seeded in-memory DB for order lifecycle tests."""
    test_engine = create_engine_for_url("sqlite+aiosqlite:///:memory:")
    await init_db(test_engine)
    session_factory = create_session_factory(test_engine)

    async with session_factory() as seed_session:
        await seed_catalog(seed_session)

    settings = Settings(
        _env_file=None,
        SECRET_KEY="test-secret-key-for-part8-lifecycle-32b!",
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
        yield client, inspection_session, app

    app.dependency_overrides.clear()
    await test_engine.dispose()


async def _register_topup_and_buy(
    client: httpx.AsyncClient,
    phone: str = "09123456789",
    topup_amount: int = 100000,
) -> tuple[dict[str, str], dict, int]:
    reg = await client.post(
        "/api/auth/register",
        json={"phone_number": phone, "password": "Pass@1234"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    topup = await client.post(
        "/api/wallet/topup",
        json={"amount": topup_amount, "gateway": "rial"},
        headers=headers,
    )
    assert topup.status_code == 200

    cat_res = await client.get("/api/catalog", params={"service_code": "telegram"})
    telegram_us = next(i for i in cat_res.json() if i["country_code"] == "US")

    order_res = await client.post(
        "/api/orders",
        json={"catalog_id": telegram_us["id"]},
        headers=headers,
    )
    assert order_res.status_code == 201
    return headers, order_res.json(), telegram_us["id"]


async def test_get_and_cancel_order_require_authentication(
    lifecycle_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, _, _ = lifecycle_client

    get_res = await client.get("/api/orders/1")
    assert get_res.status_code == 401
    assert get_res.json()["error_code"] == "UNAUTHORIZED"

    cancel_res = await client.post("/api/orders/1/cancel")
    assert cancel_res.status_code == 401
    assert cancel_res.json()["error_code"] == "UNAUTHORIZED"


async def test_get_order_while_waiting_returns_waiting_and_countdown(
    lifecycle_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, _, _ = lifecycle_client
    headers, order_data, _ = await _register_topup_and_buy(client)

    res = await client.get(f"/api/orders/{order_data['id']}", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "WAITING_FOR_SMS"
    assert body["otp_code"] is None
    assert 840 <= body["remaining_seconds"] <= 900


async def test_get_order_receives_otp_and_commits_locked_balance(
    lifecycle_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, app = lifecycle_client
    headers, order_data, _ = await _register_topup_and_buy(client)
    order_id = order_data["id"]

    order_row = (
        await db_session.execute(select(Order).where(Order.id == order_id))
    ).scalar_one()
    app.state.sms_provider.set_mock_otp(order_row.external_provider_id, "48291")

    res = await client.get(f"/api/orders/{order_id}", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "RECEIVED"
    assert body["otp_code"] == "48291"
    assert body["remaining_seconds"] == 0

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.json()["wallet"]["available_balance"] == 45000
    assert me_res.json()["wallet"]["locked_balance"] == 0

    # Second poll must remain idempotent and not record a second COMMIT.
    second_res = await client.get(f"/api/orders/{order_id}", headers=headers)
    assert second_res.status_code == 200
    assert second_res.json()["status"] == "RECEIVED"
    assert second_res.json()["otp_code"] == "48291"

    commit_txs = (
        await db_session.execute(
            select(Transaction).where(
                Transaction.order_id == order_id,
                Transaction.tx_type == TransactionType.COMMIT,
            )
        )
    ).scalars().all()
    assert len(commit_txs) == 1
    assert commit_txs[0].amount == 55000


async def test_cancel_waiting_order_refunds_locked_balance_and_restores_stock(
    lifecycle_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, _ = lifecycle_client
    headers, order_data, catalog_id = await _register_topup_and_buy(client)
    order_id = order_data["id"]

    res = await client.post(f"/api/orders/{order_id}/cancel", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "CANCELED"
    assert body["otp_code"] is None
    assert body["remaining_seconds"] == 0

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.json()["wallet"]["available_balance"] == 100000
    assert me_res.json()["wallet"]["locked_balance"] == 0

    cat_row = (
        await db_session.execute(
            select(ServiceCatalog).where(ServiceCatalog.id == catalog_id)
        )
    ).scalar_one()
    assert cat_row.stock_count == 142

    refund_txs = (
        await db_session.execute(
            select(Transaction).where(
                Transaction.order_id == order_id,
                Transaction.tx_type == TransactionType.REFUND,
            )
        )
    ).scalars().all()
    assert len(refund_txs) == 1
    assert refund_txs[0].amount == 55000


async def test_cannot_cancel_received_order_returns_409_no_refund(
    lifecycle_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, app = lifecycle_client
    headers, order_data, _ = await _register_topup_and_buy(client)
    order_id = order_data["id"]

    order_row = (
        await db_session.execute(select(Order).where(Order.id == order_id))
    ).scalar_one()
    app.state.sms_provider.set_mock_otp(order_row.external_provider_id, "99001")

    poll_res = await client.get(f"/api/orders/{order_id}", headers=headers)
    assert poll_res.json()["status"] == "RECEIVED"

    cancel_res = await client.post(f"/api/orders/{order_id}/cancel", headers=headers)
    assert cancel_res.status_code == 409
    assert cancel_res.json()["error_code"] == "INVALID_STATE_TRANSITION"

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.json()["wallet"]["available_balance"] == 45000
    assert me_res.json()["wallet"]["locked_balance"] == 0

    refund_txs = (
        await db_session.execute(
            select(Transaction).where(
                Transaction.order_id == order_id,
                Transaction.tx_type == TransactionType.REFUND,
            )
        )
    ).scalars().all()
    assert refund_txs == []


async def test_cannot_cancel_already_canceled_order_returns_409_no_double_refund(
    lifecycle_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, _ = lifecycle_client
    headers, order_data, _ = await _register_topup_and_buy(client)
    order_id = order_data["id"]

    first_cancel = await client.post(f"/api/orders/{order_id}/cancel", headers=headers)
    assert first_cancel.status_code == 200

    second_cancel = await client.post(
        f"/api/orders/{order_id}/cancel", headers=headers
    )
    assert second_cancel.status_code == 409
    assert second_cancel.json()["error_code"] == "INVALID_STATE_TRANSITION"

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.json()["wallet"]["available_balance"] == 100000
    assert me_res.json()["wallet"]["locked_balance"] == 0

    refund_txs = (
        await db_session.execute(
            select(Transaction).where(
                Transaction.order_id == order_id,
                Transaction.tx_type == TransactionType.REFUND,
            )
        )
    ).scalars().all()
    assert len(refund_txs) == 1


async def test_expired_order_auto_timeouts_and_refunds_on_poll(
    lifecycle_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, _ = lifecycle_client
    headers, order_data, catalog_id = await _register_topup_and_buy(client)
    order_id = order_data["id"]

    order_row = (
        await db_session.execute(select(Order).where(Order.id == order_id))
    ).scalar_one()
    order_row.expires_at = utcnow() - timedelta(seconds=5)
    await db_session.commit()

    poll_res = await client.get(f"/api/orders/{order_id}", headers=headers)
    assert poll_res.status_code == 200
    assert poll_res.json()["status"] == "TIMEOUT"
    assert poll_res.json()["remaining_seconds"] == 0

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.json()["wallet"]["available_balance"] == 100000
    assert me_res.json()["wallet"]["locked_balance"] == 0

    cat_row = (
        await db_session.execute(
            select(ServiceCatalog).where(ServiceCatalog.id == catalog_id)
        )
    ).scalar_one()
    assert cat_row.stock_count == 142

    cancel_after_timeout = await client.post(
        f"/api/orders/{order_id}/cancel", headers=headers
    )
    assert cancel_after_timeout.status_code == 409


async def test_ownership_enforcement_other_user_gets_403_on_get_and_cancel(
    lifecycle_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, _ = lifecycle_client
    headers_a, order_data, _ = await _register_topup_and_buy(client, phone="09121110001")
    order_id = order_data["id"]

    reg_b = await client.post(
        "/api/auth/register",
        json={"phone_number": "09121110002", "password": "Pass@1234"},
    )
    assert reg_b.status_code == 201
    headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

    get_by_b = await client.get(f"/api/orders/{order_id}", headers=headers_b)
    assert get_by_b.status_code == 403
    assert get_by_b.json()["error_code"] == "FORBIDDEN"

    cancel_by_b = await client.post(f"/api/orders/{order_id}/cancel", headers=headers_b)
    assert cancel_by_b.status_code == 403
    assert cancel_by_b.json()["error_code"] == "FORBIDDEN"

    # Owner's order must remain untouched.
    owner_poll = await client.get(f"/api/orders/{order_id}", headers=headers_a)
    assert owner_poll.status_code == 200
    assert owner_poll.json()["status"] == "WAITING_FOR_SMS"

    order_row = (
        await db_session.execute(select(Order).where(Order.id == order_id))
    ).scalar_one()
    assert order_row.status == OrderStatus.WAITING_FOR_SMS


async def test_nonexistent_order_returns_404_on_get_and_cancel(
    lifecycle_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, _, _ = lifecycle_client
    reg = await client.post(
        "/api/auth/register",
        json={"phone_number": "09125550099", "password": "Pass@1234"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    get_res = await client.get("/api/orders/999999", headers=headers)
    assert get_res.status_code == 404
    assert get_res.json()["error_code"] == "ORDER_NOT_FOUND"

    cancel_res = await client.post("/api/orders/999999/cancel", headers=headers)
    assert cancel_res.status_code == 404
    assert cancel_res.json()["error_code"] == "ORDER_NOT_FOUND"
