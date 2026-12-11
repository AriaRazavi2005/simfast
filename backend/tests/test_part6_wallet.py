from collections.abc import AsyncGenerator

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.payment_gateway import PaymentGatewayType, get_payment_adapter
from app.core.config import Settings
from app.db.database import create_engine_for_url, create_session_factory, get_db, init_db
from app.main import create_app
from app.models.enums import TransactionType
from app.models.transaction import Transaction


async def _build_wallet_client(
    auto_settle: bool = False,
) -> tuple[
    httpx.AsyncClient,
    AsyncSession,
    Settings,
    object,
]:
    test_engine = create_engine_for_url("sqlite+aiosqlite:///:memory:")
    await init_db(test_engine)
    session_factory = create_session_factory(test_engine)

    settings = Settings(
        _env_file=None,
        SECRET_KEY="test-secret-key-for-part6-wallet-32bytes!",
        PAYMENT_WEBHOOK_SECRET="test-webhook-secret-for-part6-32bytes!",
        PAYMENT_SANDBOX_AUTO_SETTLE=auto_settle,
        SEED_ON_STARTUP=False,
    )
    app = create_app(settings)

    async def _override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db

    client = httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
    )
    inspection_session = session_factory()
    return client, inspection_session, settings, (app, test_engine)


@pytest.fixture
async def wallet_client() -> AsyncGenerator[
    tuple[httpx.AsyncClient, AsyncSession, Settings], None
]:
    """Provide AsyncClient + isolated DB in strict payment callback mode."""
    client, inspection_session, settings, (app, test_engine) = (
        await _build_wallet_client(auto_settle=False)
    )
    try:
        yield client, inspection_session, settings
    finally:
        await inspection_session.close()
        await client.aclose()
        app.dependency_overrides.clear()
        await test_engine.dispose()


async def _register_and_get_token(
    client: httpx.AsyncClient,
    phone: str = "09123456789",
) -> str:
    res = await client.post(
        "/api/auth/register",
        json={"phone_number": phone, "password": "Pass@1234"},
    )
    assert res.status_code == 201
    return res.json()["access_token"]


async def test_topup_requires_authentication(
    wallet_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, _, _ = wallet_client
    res = await client.post(
        "/api/wallet/topup",
        json={"amount": 200000, "gateway": "rial"},
    )
    assert res.status_code == 401
    assert res.json()["error_code"] == "UNAUTHORIZED"


async def test_topup_rejects_invalid_amounts_and_gateway(
    wallet_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, _, _ = wallet_client
    token = await _register_and_get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    for bad_payload in (
        {"amount": 0, "gateway": "rial"},
        {"amount": -5000, "gateway": "rial"},
        {"amount": 5000, "gateway": "rial"},
        {"amount": "abc", "gateway": "rial"},
        {"amount": 100000, "gateway": "paypal"},
    ):
        res = await client.post(
            "/api/wallet/topup",
            json=bad_payload,
            headers=headers,
        )
        assert res.status_code == 422


async def test_rial_topup_and_valid_callback_credits_wallet_and_records_deposit(
    wallet_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, db_session, settings = wallet_client
    token = await _register_and_get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    topup_res = await client.post(
        "/api/wallet/topup",
        json={"amount": 200000, "gateway": "rial"},
        headers=headers,
    )
    assert topup_res.status_code == 200
    topup_data = topup_res.json()
    assert topup_data["payment_id"].startswith("PAY-")
    assert topup_data["payment_url"].startswith("https://gateway.zibal.ir/start/")
    assert topup_data["gateway"] == "rial"
    assert topup_data["amount"] == 200000

    me_before = await client.get("/api/me", headers=headers)
    assert me_before.status_code == 200
    assert me_before.json()["wallet"]["available_balance"] == 0

    adapter = get_payment_adapter(
        PaymentGatewayType.RIAL,
        settings.PAYMENT_WEBHOOK_SECRET,
    )
    sig = adapter.sign_callback(topup_data["payment_id"], "success")

    cb_res = await client.post(
        "/api/wallet/callback",
        json={
            "payment_id": topup_data["payment_id"],
            "status": "success",
            "signature": sig,
        },
    )
    assert cb_res.status_code == 200
    cb_data = cb_res.json()
    assert cb_data["wallet"]["available_balance"] == 200000
    assert cb_data["wallet"]["locked_balance"] == 0
    assert isinstance(cb_data["transaction_id"], int)

    me_after = await client.get("/api/me", headers=headers)
    assert me_after.status_code == 200
    assert me_after.json()["wallet"]["available_balance"] == 200000

    txs = (await db_session.execute(select(Transaction))).scalars().all()
    assert len(txs) == 1
    assert txs[0].tx_type == TransactionType.DEPOSIT
    assert txs[0].amount == 200000
    assert txs[0].order_id is None


async def test_crypto_topup_and_valid_callback_credits_wallet(
    wallet_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, db_session, settings = wallet_client
    token = await _register_and_get_token(client, phone="09120001122")
    headers = {"Authorization": f"Bearer {token}"}

    topup_res = await client.post(
        "/api/wallet/topup",
        json={"amount": 350000, "gateway": "crypto"},
        headers=headers,
    )
    assert topup_res.status_code == 200
    topup_data = topup_res.json()
    assert topup_data["gateway"] == "crypto"
    assert "/crypto/" in topup_data["payment_url"]

    adapter = get_payment_adapter(
        PaymentGatewayType.CRYPTO,
        settings.PAYMENT_WEBHOOK_SECRET,
    )
    sig = adapter.sign_callback(topup_data["payment_id"], "success")

    cb_res = await client.post(
        "/api/wallet/callback",
        json={
            "payment_id": topup_data["payment_id"],
            "status": "success",
            "signature": sig,
        },
    )
    assert cb_res.status_code == 200
    assert cb_res.json()["wallet"]["available_balance"] == 350000

    tx = (await db_session.execute(select(Transaction))).scalar_one()
    assert tx.tx_type == TransactionType.DEPOSIT
    assert tx.amount == 350000
    assert "کریپتو" in tx.description


async def test_callback_canceled_or_failed_leaves_balance_unchanged_and_returns_400(
    wallet_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, db_session, settings = wallet_client
    token = await _register_and_get_token(client, phone="09121113344")
    headers = {"Authorization": f"Bearer {token}"}

    topup_res = await client.post(
        "/api/wallet/topup",
        json={"amount": 150000, "gateway": "rial"},
        headers=headers,
    )
    payment_id = topup_res.json()["payment_id"]

    adapter = get_payment_adapter(
        PaymentGatewayType.RIAL,
        settings.PAYMENT_WEBHOOK_SECRET,
    )
    sig = adapter.sign_callback(payment_id, "canceled")

    cb_res = await client.post(
        "/api/wallet/callback",
        json={"payment_id": payment_id, "status": "canceled", "signature": sig},
    )
    assert cb_res.status_code == 400
    assert cb_res.json()["error_code"] == "PAYMENT_FAILED"

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.json()["wallet"]["available_balance"] == 0
    assert (await db_session.execute(select(Transaction))).scalars().all() == []


async def test_callback_invalid_signature_returns_403_and_leaves_balance_unchanged(
    wallet_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, db_session, _ = wallet_client
    token = await _register_and_get_token(client, phone="09122224455")
    headers = {"Authorization": f"Bearer {token}"}

    topup_res = await client.post(
        "/api/wallet/topup",
        json={"amount": 120000, "gateway": "rial"},
        headers=headers,
    )
    payment_id = topup_res.json()["payment_id"]

    cb_res = await client.post(
        "/api/wallet/callback",
        json={
            "payment_id": payment_id,
            "status": "success",
            "signature": "forged-invalid-signature",
        },
    )
    assert cb_res.status_code == 403
    assert cb_res.json()["error_code"] == "INVALID_WEBHOOK_SIGNATURE"

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.json()["wallet"]["available_balance"] == 0
    assert (await db_session.execute(select(Transaction))).scalars().all() == []


async def test_callback_replay_rejected_with_409_no_double_credit(
    wallet_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, db_session, settings = wallet_client
    token = await _register_and_get_token(client, phone="09123335566")
    headers = {"Authorization": f"Bearer {token}"}

    topup_res = await client.post(
        "/api/wallet/topup",
        json={"amount": 100000, "gateway": "rial"},
        headers=headers,
    )
    payment_id = topup_res.json()["payment_id"]
    adapter = get_payment_adapter(
        PaymentGatewayType.RIAL,
        settings.PAYMENT_WEBHOOK_SECRET,
    )
    sig = adapter.sign_callback(payment_id, "success")

    first = await client.post(
        "/api/wallet/callback",
        json={"payment_id": payment_id, "status": "success", "signature": sig},
    )
    assert first.status_code == 200

    replay = await client.post(
        "/api/wallet/callback",
        json={"payment_id": payment_id, "status": "success", "signature": sig},
    )
    assert replay.status_code == 409
    assert replay.json()["error_code"] == "PAYMENT_ALREADY_SETTLED"

    me_res = await client.get("/api/me", headers=headers)
    assert me_res.json()["wallet"]["available_balance"] == 100000
    txs = (await db_session.execute(select(Transaction))).scalars().all()
    assert len(txs) == 1


async def test_sandbox_auto_settle_mode_credits_immediately_on_topup() -> None:
    client, db_session, _, (app, test_engine) = await _build_wallet_client(
        auto_settle=True
    )
    try:
        token = await _register_and_get_token(client, phone="09126667788")
        headers = {"Authorization": f"Bearer {token}"}

        res = await client.post(
            "/api/wallet/topup",
            json={"amount": 250000, "gateway": "rial"},
            headers=headers,
        )
        assert res.status_code == 200

        me_res = await client.get("/api/me", headers=headers)
        assert me_res.status_code == 200
        assert me_res.json()["wallet"]["available_balance"] == 250000

        tx = (await db_session.execute(select(Transaction))).scalar_one()
        assert tx.tx_type == TransactionType.DEPOSIT
        assert tx.amount == 250000
    finally:
        await db_session.close()
        await client.aclose()
        app.dependency_overrides.clear()
        await test_engine.dispose()
