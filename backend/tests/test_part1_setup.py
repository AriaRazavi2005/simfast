import httpx

from app.core.config import Settings
from app.main import create_app


async def test_health_endpoint_returns_ok() -> None:
    app = create_app(Settings(_env_file=None))
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
    ) as client:
        response = await client.get("/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "SimFast API"
    assert payload["version"] == "1.0.0"
    assert payload["environment"] == "development"


async def test_openapi_and_swagger_docs_available() -> None:
    app = create_app(Settings(_env_file=None))
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
    ) as client:
        docs_res = await client.get("/docs")
        openapi_res = await client.get("/openapi.json")

    assert docs_res.status_code == 200
    assert openapi_res.status_code == 200
    assert openapi_res.json()["info"]["title"] == "SimFast API"


async def test_cors_allows_vite_frontend_origin() -> None:
    app = create_app(Settings(_env_file=None))
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
    ) as client:
        response = await client.options(
            "/health",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
            },
        )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert response.headers.get("access-control-allow-credentials") == "true"


async def test_cors_blocks_unlisted_origin() -> None:
    app = create_app(Settings(_env_file=None))
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://testserver",
    ) as client:
        response = await client.options(
            "/health",
            headers={
                "Origin": "https://untrusted.example.com",
                "Access-Control-Request-Method": "GET",
            },
        )

    assert "access-control-allow-origin" not in response.headers


def test_settings_parses_cors_origins_formats() -> None:
    csv_settings = Settings(
        _env_file=None,
        CORS_ORIGINS="http://localhost:5173, https://simfast.ir",
    )
    assert csv_settings.CORS_ORIGINS == ["http://localhost:5173", "https://simfast.ir"]

    json_settings = Settings(
        _env_file=None,
        CORS_ORIGINS='["http://localhost:5173", "https://simfast.ir"]',
    )
    assert json_settings.CORS_ORIGINS == ["http://localhost:5173", "https://simfast.ir"]

    empty_settings = Settings(_env_file=None, CORS_ORIGINS="")
    assert empty_settings.CORS_ORIGINS == []


def test_settings_defaults() -> None:
    settings = Settings(_env_file=None)
    assert settings.DATABASE_URL.startswith("sqlite+aiosqlite://")
    assert "http://localhost:5173" in settings.CORS_ORIGINS
