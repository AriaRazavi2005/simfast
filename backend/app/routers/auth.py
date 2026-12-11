from typing import Any

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.deps import get_current_token_payload, get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas import (
    AuthRequest,
    AuthResponse,
    ErrorResponse,
    LogoutResponse,
    UserProfile,
)
from app.services.auth_service import authenticate_user, register_user
from app.services.order_service import reconcile_expired_orders_for_user

router = APIRouter(prefix="/api")


@router.post(
    "/auth/register",
    status_code=status.HTTP_201_CREATED,
    response_model=AuthResponse,
    tags=["Authentication"],
    summary="ثبت‌نام کاربر جدید و ایجاد کیف پول اولیه",
    responses={
        409: {"model": ErrorResponse, "description": "شماره موبایل تکراری است"},
    },
)
async def register(
    payload: AuthRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> AuthResponse:
    """Register a new user with a zero-balance wallet and return a JWT token."""
    settings = getattr(request.app.state, "settings", get_settings())
    return await register_user(
        db=db,
        phone_number=payload.phone_number,
        password=payload.password,
        settings=settings,
    )


@router.post(
    "/auth/login",
    status_code=status.HTTP_200_OK,
    response_model=AuthResponse,
    tags=["Authentication"],
    summary="ورود به حساب کاربری و دریافت توکن JWT",
    responses={
        401: {
            "model": ErrorResponse,
            "description": "شماره موبایل یا رمز عبور اشتباه است",
        },
    },
)
async def login(
    payload: AuthRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> AuthResponse:
    """Authenticate an existing user and issue a JWT access token."""
    settings = getattr(request.app.state, "settings", get_settings())
    return await authenticate_user(
        db=db,
        phone_number=payload.phone_number,
        password=payload.password,
        settings=settings,
    )


@router.post(
    "/auth/logout",
    status_code=status.HTTP_200_OK,
    response_model=LogoutResponse,
    tags=["Authentication"],
    summary="خروج از حساب کاربری و ابطال توکن نشست",
    responses={
        401: {"model": ErrorResponse, "description": "عدم احراز هویت"},
    },
)
async def logout(
    request: Request,
    token_payload: dict[str, Any] = Depends(get_current_token_payload),
) -> LogoutResponse:
    """Revoke the current JWT token identifier for this session."""
    revoked_jtis: set[str] = getattr(request.app.state, "revoked_jtis", set())
    jti = token_payload.get("jti")
    if jti:
        revoked_jtis.add(str(jti))
    request.app.state.revoked_jtis = revoked_jtis
    return LogoutResponse(message="خروج با موفقیت انجام شد.")


@router.get(
    "/me",
    status_code=status.HTTP_200_OK,
    response_model=UserProfile,
    tags=["User & Wallet"],
    summary="دریافت اطلاعات کاربر لاگین‌شده و موجودی لحظه‌ای کیف پول دو جیب",
    responses={
        401: {"model": ErrorResponse, "description": "عدم احراز هویت"},
    },
)
async def get_me(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserProfile:
    """Return the authenticated user's profile and current two-pocket wallet balances."""
    provider = getattr(request.app.state, "sms_provider", None)
    expired_count = await reconcile_expired_orders_for_user(
        db=db,
        user_id=current_user.id,
        provider=provider,
    )
    if expired_count > 0 and current_user.wallet is not None:
        await db.refresh(current_user.wallet)
    return UserProfile.model_validate(current_user)
