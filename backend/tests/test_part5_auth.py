from collections.abc import AsyncGenerator
from datetime import timedelta

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import create_access_token, hash_password, verify_password
from app.db.database import create_engine_for_url, create_session_factory, get_db, init_db
from app.main import create_app
from app.models.user import User


@pytest.fixture
async def auth_client() -> AsyncGenerator[
    tuple[httpx.AsyncClient, AsyncSession, Settings], None
]:
    """Provide an AsyncClient and isolated in-memory DB session for auth tests."""
    test_engine = create_engine_for_url("sqlite+aiosqlite:///:memory:")
    await init_db(test_engine)
    session_factory = create_session_factory(test_engine)

    settings = Settings(
        _env_file=None,
        SECRET_KEY="test-secret-key-for-part5-auth-32bytes!",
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
        yield client, inspection_session, settings

    app.dependency_overrides.clear()
    await test_engine.dispose()


async def test_register_creates_user_and_zero_balance_wallet_and_returns_jwt(
    auth_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, db_session, _ = auth_client
    res = await client.post(
        "/api/auth/register",
        json={"phone_number": "09123456789", "password": "Pass@1234"},
    )

    assert res.status_code == 201
    body = res.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 20

    user = body["user"]
    assert isinstance(user["id"], int)
    assert user["phone_number"] == "09123456789"
    assert user["role"] == "user"
    assert user["wallet"]["available_balance"] == 0
    assert user["wallet"]["locked_balance"] == 0
    assert "updated_at" in user["wallet"]

    db_user = (
        await db_session.execute(select(User).where(User.id == user["id"]))
    ).scalar_one()
    assert db_user.password_hash != "Pass@1234"
    assert db_user.password_hash.startswith("scrypt$")


async def test_register_duplicate_phone_returns_409(
    auth_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, _, _ = auth_client
    payload = {"phone_number": "09129998877", "password": "Pass@1234"}

    first = await client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    second = await client.post("/api/auth/register", json=payload)
    assert second.status_code == 409
    err = second.json()
    assert err["error_code"] == "PHONE_ALREADY_EXISTS"
    assert isinstance(err["message"], str) and len(err["message"]) > 0


async def test_register_invalid_phone_or_short_password_returns_422(
    auth_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, _, _ = auth_client

    bad_phone = await client.post(
        "/api/auth/register",
        json={"phone_number": "12345", "password": "Pass@1234"},
    )
    assert bad_phone.status_code == 422

    short_pass = await client.post(
        "/api/auth/register",
        json={"phone_number": "09121112233", "password": "123"},
    )
    assert short_pass.status_code == 422


async def test_login_success_and_wrong_credentials_return_401(
    auth_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, _, _ = auth_client
    await client.post(
        "/api/auth/register",
        json={"phone_number": "09123334455", "password": "Secret@123"},
    )

    ok_res = await client.post(
        "/api/auth/login",
        json={"phone_number": "09123334455", "password": "Secret@123"},
    )
    assert ok_res.status_code == 200
    assert ok_res.json()["user"]["phone_number"] == "09123334455"
    assert ok_res.json()["token_type"] == "bearer"

    wrong_pass = await client.post(
        "/api/auth/login",
        json={"phone_number": "09123334455", "password": "Wrong@999"},
    )
    assert wrong_pass.status_code == 401
    assert wrong_pass.json()["error_code"] == "INVALID_CREDENTIALS"

    unknown_user = await client.post(
        "/api/auth/login",
        json={"phone_number": "09190000000", "password": "Secret@123"},
    )
    assert unknown_user.status_code == 401
    assert unknown_user.json()["error_code"] == "INVALID_CREDENTIALS"


async def test_me_requires_valid_bearer_token(
    auth_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, _, settings = auth_client
    reg = await client.post(
        "/api/auth/register",
        json={"phone_number": "09125556677", "password": "Pass@1234"},
    )
    data = reg.json()
    token = data["access_token"]
    user_id = data["user"]["id"]

    no_auth = await client.get("/api/me")
    assert no_auth.status_code == 401
    assert no_auth.json()["error_code"] == "UNAUTHORIZED"

    bad_token = await client.get(
        "/api/me",
        headers={"Authorization": "Bearer not.a.valid.jwt"},
    )
    assert bad_token.status_code == 401
    assert bad_token.json()["error_code"] == "INVALID_TOKEN"

    expired_token, _, _ = create_access_token(
        subject=str(user_id),
        role="user",
        settings=settings,
        expires_delta=timedelta(seconds=-10),
    )
    expired_res = await client.get(
        "/api/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert expired_res.status_code == 401
    assert expired_res.json()["error_code"] == "TOKEN_EXPIRED"

    ok_me = await client.get(
        "/api/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert ok_me.status_code == 200
    assert ok_me.json()["id"] == user_id
    assert ok_me.json()["phone_number"] == "09125556677"
    assert ok_me.json()["wallet"]["available_balance"] == 0
    assert ok_me.json()["wallet"]["locked_balance"] == 0


async def test_logout_revokes_token_and_subsequent_me_returns_401(
    auth_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, _, _ = auth_client
    reg = await client.post(
        "/api/auth/register",
        json={"phone_number": "09127770011", "password": "Pass@1234"},
    )
    token = reg.json()["access_token"]

    guest_logout = await client.post("/api/auth/logout")
    assert guest_logout.status_code == 401

    logout_res = await client.post(
        "/api/auth/logout",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert logout_res.status_code == 200
    assert "message" in logout_res.json()

    me_after_logout = await client.get(
        "/api/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_after_logout.status_code == 401
    assert me_after_logout.json()["error_code"] == "TOKEN_REVOKED"

    second_logout = await client.post(
        "/api/auth/logout",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert second_logout.status_code == 401
    assert second_logout.json()["error_code"] == "TOKEN_REVOKED"

    relogin = await client.post(
        "/api/auth/login",
        json={"phone_number": "09127770011", "password": "Pass@1234"},
    )
    assert relogin.status_code == 200
    fresh_token = relogin.json()["access_token"]

    me_after_relogin = await client.get(
        "/api/me",
        headers={"Authorization": f"Bearer {fresh_token}"},
    )
    assert me_after_relogin.status_code == 200
    assert me_after_relogin.json()["phone_number"] == "09127770011"


def test_password_hash_uses_unique_salt_and_verifies() -> None:
    h1 = hash_password("MyStrongPass1!")
    h2 = hash_password("MyStrongPass1!")

    assert h1 != h2
    assert verify_password("MyStrongPass1!", h1) is True
    assert verify_password("MyStrongPass1!", h2) is True
    assert verify_password("WrongPass", h1) is False
    assert verify_password("MyStrongPass1!", "invalid-hash-format") is False


async def test_openapi_includes_auth_and_me_endpoints(
    auth_client: tuple[httpx.AsyncClient, AsyncSession, Settings],
) -> None:
    client, _, _ = auth_client
    res = await client.get("/openapi.json")

    assert res.status_code == 200
    paths = res.json()["paths"]
    assert "/api/auth/register" in paths
    assert "/api/auth/login" in paths
    assert "/api/auth/logout" in paths
    assert "/api/me" in paths
