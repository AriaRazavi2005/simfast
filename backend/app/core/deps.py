from typing import Any

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.security import decode_access_token
from app.db.database import get_db
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_token_payload(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, Any]:
    """Validate Bearer JWT header and ensure token has not been revoked."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AppError(
            status_code=401,
            error_code="UNAUTHORIZED",
            message="برای دسترسی به این بخش ابتدا وارد حساب کاربری شوید.",
        )

    settings = getattr(request.app.state, "settings", get_settings())
    payload = decode_access_token(credentials.credentials, settings)

    revoked_jtis: set[str] = getattr(request.app.state, "revoked_jtis", set())
    jti = payload.get("jti")
    if not jti or jti in revoked_jtis:
        raise AppError(
            status_code=401,
            error_code="TOKEN_REVOKED",
            message="نشست کاربری خاتمه یافته است. لطفاً مجدداً وارد شوید.",
        )

    return payload


async def get_current_user(
    payload: dict[str, Any] = Depends(get_current_token_payload),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Resolve the authenticated User (with Wallet eagerly loaded) from token payload."""
    try:
        user_id = int(payload["sub"])
    except (KeyError, TypeError, ValueError) as exc:
        raise AppError(
            status_code=401,
            error_code="INVALID_TOKEN",
            message="توکن احراز هویت نامعتبر است.",
        ) from exc

    stmt = (
        select(User)
        .options(selectinload(User.wallet))
        .where(User.id == user_id)
    )
    user = (await db.execute(stmt)).scalar_one_or_none()
    if user is None:
        raise AppError(
            status_code=401,
            error_code="UNAUTHORIZED",
            message="حساب کاربری یافت نشد.",
        )
    return user
