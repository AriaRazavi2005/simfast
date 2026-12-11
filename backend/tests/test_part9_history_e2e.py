from collections.abc import AsyncGenerator
from datetime import timedelta
from pathlib import Path

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.payment_gateway import PaymentGatewayType, get_payment_adapter
from app.core.config import Settings
from app.db.base import utcnow
from app.db.database import create_engine_for_url, create_session_factory, get_db, init_db
from app.db.seed import seed_catalog
from app.main import create_app
from app.models.order import Order


@pytest.fixture
async def history_client() -> AsyncGenerator[
    tuple[httpx.AsyncClient, AsyncSession, object], None
]:
    """Provide AsyncClient + seeded in-memory DB for history and E2E tests."""
    test_engine = create_engine_for_url("sqlite+aiosqlite:///:memory:")
    await init_db(test_engine)
    session_factory = create_session_factory(test_engine)

    async with session_factory() as seed_session:
        await seed_catalog(seed_session)

    settings = Settings(
        _env_file=None,
        SECRET_KEY="test-secret-key-for-part9-history-32b!",
        PAYMENT_WEBHOOK_SECRET="test-webhook-secret-part9-32bytes!",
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


async def _register_user(client: httpx.AsyncClient, phone: str) -> dict[str, str]:
    res = await client.post(
        "/api/auth/register",
        json={"phone_number": phone, "password": "Pass@1234"},
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


async def test_my_history_requires_authentication(
    history_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, _, _ = history_client
    res = await client.get("/api/my-history")
    assert res.status_code == 401
    assert res.json()["error_code"] == "UNAUTHORIZED"


async def test_my_history_empty_for_new_user(
    history_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, _, _ = history_client
    headers = await _register_user(client, "09120001001")

    res = await client.get("/api/my-history", headers=headers)
    assert res.status_code == 200
    assert res.json() == {"orders": [], "transactions": []}


async def test_my_history_isolates_users_completely(
    history_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, app = history_client
    headers_a = await _register_user(client, "09120002001")
    headers_b = await _register_user(client, "09120002002")

    # Top up both users
    assert (
        await client.post(
            "/api/wallet/topup",
            json={"amount": 100000, "gateway": "rial"},
            headers=headers_a,
        )
    ).status_code == 200
    assert (
        await client.post(
            "/api/wallet/topup",
            json={"amount": 150000, "gateway": "crypto"},
            headers=headers_b,
        )
    ).status_code == 200

    catalog = (await client.get("/api/catalog")).json()
    telegram_us = next(
        c for c in catalog if c["service_code"] == "telegram" and c["country_code"] == "US"
    )
    openai_gb = next(
        c for c in catalog if c["service_code"] == "openai" and c["country_code"] == "GB"
    )

    # User A buys Telegram US and receives OTP (DEPOSIT, HOLD, COMMIT)
    order_a = (
        await client.post(
            "/api/orders",
            json={"catalog_id": telegram_us["id"]},
            headers=headers_a,
        )
    ).json()
    row_a = (
        await db_session.execute(select(Order).where(Order.id == order_a["id"]))
    ).scalar_one()
    app.state.sms_provider.set_mock_otp(row_a.external_provider_id, "77123")
    assert (
        await client.get(f"/api/orders/{order_a['id']}", headers=headers_a)
    ).json()["status"] == "RECEIVED"

    # User B buys OpenAI GB and cancels (DEPOSIT, HOLD, REFUND)
    order_b = (
        await client.post(
            "/api/orders",
            json={"catalog_id": openai_gb["id"]},
            headers=headers_b,
        )
    ).json()
    assert (
        await client.post(f"/api/orders/{order_b['id']}/cancel", headers=headers_b)
    ).json()["status"] == "CANCELED"

    hist_a = (await client.get("/api/my-history", headers=headers_a)).json()
    assert [o["id"] for o in hist_a["orders"]] == [order_a["id"]]
    assert hist_a["orders"][0]["status"] == "RECEIVED"
    assert hist_a["orders"][0]["otp_code"] == "77123"
    assert [t["tx_type"] for t in hist_a["transactions"]] == [
        "COMMIT",
        "HOLD",
        "DEPOSIT",
    ]
    for tx in hist_a["transactions"]:
        assert set(tx.keys()) == {
            "id",
            "order_id",
            "amount",
            "tx_type",
            "description",
            "created_at",
        }

    hist_b = (await client.get("/api/my-history", headers=headers_b)).json()
    assert [o["id"] for o in hist_b["orders"]] == [order_b["id"]]
    assert hist_b["orders"][0]["status"] == "CANCELED"
    assert [t["tx_type"] for t in hist_b["transactions"]] == [
        "REFUND",
        "HOLD",
        "DEPOSIT",
    ]


async def test_me_and_my_history_auto_reconcile_expired_orders(
    history_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, db_session, _ = history_client
    headers = await _register_user(client, "09120003001")

    assert (
        await client.post(
            "/api/wallet/topup",
            json={"amount": 100000, "gateway": "rial"},
            headers=headers,
        )
    ).status_code == 200

    catalog = (await client.get("/api/catalog", params={"service_code": "telegram"})).json()
    telegram_us = next(c for c in catalog if c["country_code"] == "US")
    order = (
        await client.post(
            "/api/orders",
            json={"catalog_id": telegram_us["id"]},
            headers=headers,
        )
    ).json()

    order_row = (
        await db_session.execute(select(Order).where(Order.id == order["id"]))
    ).scalar_one()
    order_row.expires_at = utcnow() - timedelta(minutes=1)
    await db_session.commit()

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["wallet"]["available_balance"] == 100000
    assert me_res.json()["wallet"]["locked_balance"] == 0

    hist_res = await client.get("/api/my-history", headers=headers)
    assert hist_res.status_code == 200
    hist = hist_res.json()
    assert len(hist["orders"]) == 1
    assert hist["orders"][0]["status"] == "TIMEOUT"
    assert [t["tx_type"] for t in hist["transactions"]] == [
        "REFUND",
        "HOLD",
        "DEPOSIT",
    ]


async def test_full_end_to_end_business_journey_on_real_sqlite_file(
    tmp_path: Path,
) -> None:
    db_path = tmp_path / "simfast_e2e.db"
    webhook_secret = "e2e-webhook-secret-key-32bytes-minimum!"
    settings = Settings(
        _env_file=None,
        DATABASE_URL=f"sqlite+aiosqlite:///{db_path.as_posix()}",
        SECRET_KEY="e2e-jwt-secret-key-32bytes-minimum!!",
        PAYMENT_WEBHOOK_SECRET=webhook_secret,
        PAYMENT_SANDBOX_AUTO_SETTLE=False,
        SEED_ON_STARTUP=True,
    )
    app = create_app(settings)

    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            # 1. Catalog
            catalog = (await client.get("/api/catalog")).json()
            assert len(catalog) == 6
            telegram_us = next(
                c
                for c in catalog
                if c["service_code"] == "telegram" and c["country_code"] == "US"
            )
            openai_gb = next(
                c
                for c in catalog
                if c["service_code"] == "openai" and c["country_code"] == "GB"
            )

            # 2. Register
            reg = await client.post(
                "/api/auth/register",
                json={"phone_number": "09129876543", "password": "E2E@Password"},
            )
            assert reg.status_code == 201
            token = reg.json()["access_token"]
            headers = {"Authorization": f"Bearer {token}"}

            # 3. Top up via Rial gateway + signed callback
            topup = (
                await client.post(
                    "/api/wallet/topup",
                    json={"amount": 200000, "gateway": "rial"},
                    headers=headers,
                )
            ).json()
            rial_adapter = get_payment_adapter(PaymentGatewayType.RIAL, webhook_secret)
            sig = rial_adapter.sign_callback(topup["payment_id"], "success")
            cb = await client.post(
                "/api/wallet/callback",
                json={
                    "payment_id": topup["payment_id"],
                    "status": "success",
                    "signature": sig,
                },
            )
            assert cb.status_code == 200
            assert cb.json()["wallet"]["available_balance"] == 200000

            # 4. Buy Telegram US (HOLD 55,000) -> receive OTP (COMMIT 55,000)
            order1 = (
                await client.post(
                    "/api/orders",
                    json={"catalog_id": telegram_us["id"]},
                    headers=headers,
                )
            ).json()
            async with app.state.session_factory() as s:
                row1 = (
                    await s.execute(select(Order).where(Order.id == order1["id"]))
                ).scalar_one()
                app.state.sms_provider.set_mock_otp(row1.external_provider_id, "55443")

            polled1 = (
                await client.get(f"/api/orders/{order1['id']}", headers=headers)
            ).json()
            assert polled1["status"] == "RECEIVED"
            assert polled1["otp_code"] == "55443"

            # 5. Buy OpenAI GB (HOLD 68,000) -> cancel (REFUND 68,000)
            order2 = (
                await client.post(
                    "/api/orders",
                    json={"catalog_id": openai_gb["id"]},
                    headers=headers,
                )
            ).json()
            canceled2 = (
                await client.post(
                    f"/api/orders/{order2['id']}/cancel", headers=headers
                )
            ).json()
            assert canceled2["status"] == "CANCELED"

            # 6. Verify final wallet & history
            me = (await client.get("/api/me", headers=headers)).json()
            assert me["wallet"]["available_balance"] == 145000
            assert me["wallet"]["locked_balance"] == 0

            history = (await client.get("/api/my-history", headers=headers)).json()
            assert [o["id"] for o in history["orders"]] == [order2["id"], order1["id"]]
            assert [t["tx_type"] for t in history["transactions"]] == [
                "REFUND",
                "HOLD",
                "COMMIT",
                "HOLD",
                "DEPOSIT",
            ]

            # 7. Logout revokes token; re-login preserves persisted data
            assert (await client.post("/api/auth/logout", headers=headers)).status_code == 200
            assert (await client.get("/api/my-history", headers=headers)).status_code == 401

            relogin = await client.post(
                "/api/auth/login",
                json={"phone_number": "09129876543", "password": "E2E@Password"},
            )
            assert relogin.status_code == 200
            fresh_headers = {
                "Authorization": f"Bearer {relogin.json()['access_token']}"
            }
            persisted_hist = (
                await client.get("/api/my-history", headers=fresh_headers)
            ).json()
            assert len(persisted_hist["orders"]) == 2
            assert len(persisted_hist["transactions"]) == 5


async def test_all_eleven_api_contract_endpoints_registered_in_openapi(
    history_client: tuple[httpx.AsyncClient, AsyncSession, object],
) -> None:
    client, _, _ = history_client
    res = await client.get("/openapi.json")
    assert res.status_code == 200

    paths = set(res.json()["paths"].keys())
    expected_paths = {
        "/health",
        "/api/auth/register",
        "/api/auth/login",
        "/api/auth/logout",
        "/api/me",
        "/api/catalog",
        "/api/wallet/topup",
        "/api/wallet/callback",
        "/api/orders",
        "/api/orders/{order_id}",
        "/api/orders/{order_id}/cancel",
        "/api/my-history",
    }
    assert expected_paths.issubset(paths)
