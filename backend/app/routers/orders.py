from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.sms_provider import MockSMSProviderAdapter, SMSProviderAdapter
from app.core.config import get_settings
from app.core.deps import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas import CreateOrderRequest, ErrorResponse, OrderResponse
from app.services.order_service import cancel_order, create_order, get_order_status

router = APIRouter(prefix="/api/orders", tags=["Orders"])


def _get_sms_provider(request: Request) -> SMSProviderAdapter:
    provider: SMSProviderAdapter = getattr(
        request.app.state,
        "sms_provider",
        MockSMSProviderAdapter(),
    )
    request.app.state.sms_provider = provider
    return provider


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=OrderResponse,
    summary="خرید شماره مجازی (بلوکه اتمیک وجه HOLD + دریافت شماره از تامین‌کننده)",
    responses={
        400: {"model": ErrorResponse, "description": "موجودی آزاد یا خط کافی نیست"},
        401: {"model": ErrorResponse, "description": "عدم احراز هویت"},
        404: {"model": ErrorResponse, "description": "تعرفه انتخاب‌شده یافت نشد"},
        502: {
            "model": ErrorResponse,
            "description": "خطای تامین‌کننده در ارائه خط (مبلغ فوراً بازگشت)",
        },
    },
)
async def purchase_number(
    payload: CreateOrderRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    """Purchase a virtual number with atomic wallet HOLD and provider provisioning."""
    settings = getattr(request.app.state, "settings", get_settings())
    return await create_order(
        db=db,
        user=current_user,
        catalog_id=payload.catalog_id,
        provider=_get_sms_provider(request),
        settings=settings,
    )


@router.get(
    "/{order_id}",
    status_code=status.HTTP_200_OK,
    response_model=OrderResponse,
    summary="استعلام لحظه‌ای وضعیت سفارش و کد OTP (Polling)",
    responses={
        401: {"model": ErrorResponse, "description": "عدم احراز هویت"},
        403: {"model": ErrorResponse, "description": "عدم مالکیت سفارش"},
        404: {"model": ErrorResponse, "description": "سفارش یافت نشد"},
    },
)
async def poll_order(
    order_id: int,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    """Return live order status, committing on OTP arrival or refunding on timeout."""
    return await get_order_status(
        db=db,
        order_id=order_id,
        user=current_user,
        provider=_get_sms_provider(request),
    )


@router.post(
    "/{order_id}/cancel",
    status_code=status.HTTP_200_OK,
    response_model=OrderResponse,
    summary="لغو سفارش در حال انتظار و بازگشت آنی وجه به موجودی آزاد (REFUND)",
    responses={
        401: {"model": ErrorResponse, "description": "عدم احراز هویت"},
        403: {"model": ErrorResponse, "description": "عدم مالکیت سفارش"},
        404: {"model": ErrorResponse, "description": "سفارش یافت نشد"},
        409: {
            "model": ErrorResponse,
            "description": "کد پیامک قبلاً دریافت شده یا سفارش بسته شده است",
        },
    },
)
async def cancel_existing_order(
    order_id: int,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    """Cancel an active WAITING_FOR_SMS order and refund locked funds."""
    return await cancel_order(
        db=db,
        order_id=order_id,
        user=current_user,
        provider=_get_sms_provider(request),
    )
