from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.deps import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas import (
    ErrorResponse,
    TopUpRequest,
    TopUpResponse,
    WalletCallbackRequest,
    WalletCallbackResponse,
)
from app.services.wallet_service import initiate_topup, process_payment_callback

router = APIRouter(prefix="/api/wallet", tags=["User & Wallet"])


@router.post(
    "/topup",
    status_code=status.HTTP_200_OK,
    response_model=TopUpResponse,
    summary="ایجاد درخواست شارژ کیف پول (درگاه ریالی یا کریپتو)",
    responses={
        401: {"model": ErrorResponse, "description": "عدم احراز هویت"},
    },
)
async def topup_wallet(
    payload: TopUpRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TopUpResponse:
    """Initiate a Rial or Crypto wallet top-up and return a payment URL."""
    settings = getattr(request.app.state, "settings", get_settings())
    payment_intents = getattr(request.app.state, "payment_intents", {})
    request.app.state.payment_intents = payment_intents
    return await initiate_topup(
        db=db,
        user=current_user,
        amount=payload.amount,
        gateway=payload.gateway,
        settings=settings,
        payment_intents=payment_intents,
    )


@router.post(
    "/callback",
    status_code=status.HTTP_200_OK,
    response_model=WalletCallbackResponse,
    summary="تاییدیه پرداخت درگاه ریالی یا Webhook کریپتو",
    responses={
        400: {"model": ErrorResponse, "description": "تراکنش ناموفق یا لغوشده"},
        403: {"model": ErrorResponse, "description": "امضای نامعتبر Webhook"},
        404: {"model": ErrorResponse, "description": "تراکنش یافت نشد"},
        409: {"model": ErrorResponse, "description": "تراکنش قبلاً پردازش شده است"},
    },
)
async def wallet_callback(
    payload: WalletCallbackRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> WalletCallbackResponse:
    """Verify gateway webhook signature and credit wallet on successful payment."""
    settings = getattr(request.app.state, "settings", get_settings())
    payment_intents = getattr(request.app.state, "payment_intents", {})
    request.app.state.payment_intents = payment_intents
    return await process_payment_callback(
        db=db,
        payment_id=payload.payment_id,
        callback_status=payload.status,
        signature=payload.signature,
        settings=settings,
        payment_intents=payment_intents,
    )
