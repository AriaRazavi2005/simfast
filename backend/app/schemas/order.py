from datetime import datetime, timezone

from pydantic import BaseModel, Field

from app.db.base import utcnow
from app.models.catalog import ServiceCatalog
from app.models.enums import OrderStatus
from app.models.order import Order


def ensure_utc(dt: datetime) -> datetime:
    """Attach UTC tzinfo when reading naive datetimes from SQLite."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


class CreateOrderRequest(BaseModel):
    """Request payload for purchasing a virtual number from a catalog entry."""

    catalog_id: int = Field(..., ge=1, examples=[1])


class OrderResponse(BaseModel):
    """Virtual number order representation matching OpenAPI OrderResponse."""

    id: int
    service_name: str
    country_name: str
    virtual_number: str
    otp_code: str | None = None
    price_toman: int
    status: OrderStatus
    expires_at: datetime
    remaining_seconds: int
    created_at: datetime


def build_order_response(
    order: Order,
    catalog: ServiceCatalog,
    now: datetime | None = None,
) -> OrderResponse:
    """Construct an OrderResponse with accurate remaining countdown seconds."""
    current_time = ensure_utc(now or utcnow())
    expires_at = ensure_utc(order.expires_at)
    created_at = ensure_utc(order.created_at)

    if order.status == OrderStatus.WAITING_FOR_SMS:
        remaining_seconds = max(0, int((expires_at - current_time).total_seconds()))
    else:
        remaining_seconds = 0

    return OrderResponse(
        id=order.id,
        service_name=catalog.service_name,
        country_name=catalog.country_name,
        virtual_number=order.virtual_number,
        otp_code=order.otp_code,
        price_toman=order.price_toman,
        status=order.status,
        expires_at=expires_at,
        remaining_seconds=remaining_seconds,
        created_at=created_at,
    )
