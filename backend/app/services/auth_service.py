from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import Settings
from app.core.exceptions import AppError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.enums import UserRole
from app.models.user import User
from app.models.wallet import Wallet
from app.schemas.auth import AuthResponse, UserProfile


async def register_user(
    db: AsyncSession,
    phone_number: str,
    password: str,
    settings: Settings,
) -> AuthResponse:
    """Create a new user and zero-balance wallet atomically, returning a JWT session."""
    existing = (
        await db.execute(select(User.id).where(User.phone_number == phone_number))
    ).scalar_one_or_none()
    if existing is not None:
        raise AppError(
            status_code=409,
            error_code="PHONE_ALREADY_EXISTS",
            message="این شماره موبایل قبلاً ثبت‌نام کرده است.",
        )

    user = User(
        phone_number=phone_number,
        password_hash=hash_password(password),
        role=UserRole.USER,
    )
    wallet = Wallet(user=user, available_balance=0, locked_balance=0)
    db.add_all([user, wallet])

    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise AppError(
            status_code=409,
            error_code="PHONE_ALREADY_EXISTS",
            message="این شماره موبایل قبلاً ثبت‌نام کرده است.",
        ) from exc

    loaded_user = (
        await db.execute(
            select(User)
            .options(selectinload(User.wallet))
            .where(User.id == user.id)
        )
    ).scalar_one()

    token, _, _ = create_access_token(
        subject=str(loaded_user.id),
        role=loaded_user.role.value,
        settings=settings,
    )
    return AuthResponse(
        access_token=token,
        token_type="bearer",
        user=UserProfile.model_validate(loaded_user),
    )


async def authenticate_user(
    db: AsyncSession,
    phone_number: str,
    password: str,
    settings: Settings,
) -> AuthResponse:
    """Verify phone number and password and return a fresh JWT session."""
    user = (
        await db.execute(
            select(User)
            .options(selectinload(User.wallet))
            .where(User.phone_number == phone_number)
        )
    ).scalar_one_or_none()

    if user is None or not verify_password(password, user.password_hash):
        raise AppError(
            status_code=401,
            error_code="INVALID_CREDENTIALS",
            message="شماره موبایل یا رمز عبور اشتباه است.",
        )

    token, _, _ = create_access_token(
        subject=str(user.id),
        role=user.role.value,
        settings=settings,
    )
    return AuthResponse(
        access_token=token,
        token_type="bearer",
        user=UserProfile.model_validate(user),
    )
