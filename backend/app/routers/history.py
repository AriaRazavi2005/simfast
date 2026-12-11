from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas import ErrorResponse, HistoryResponse
from app.services.history_service import get_user_history

router = APIRouter(prefix="/api", tags=["History & Ledger"])


@router.get(
    "/my-history",
    status_code=status.HTTP_200_OK,
    response_model=HistoryResponse,
    summary="دریافت تاریخچه سفارش‌ها و دفتر کل تراکنش‌های مالی کاربر جاری",
    responses={
        401: {"model": ErrorResponse, "description": "عدم احراز هویت"},
    },
)
async def my_history(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> HistoryResponse:
    """Return the authenticated user's order history and financial ledger."""
    provider = getattr(request.app.state, "sms_provider", None)
    return await get_user_history(db=db, user=current_user, provider=provider)
