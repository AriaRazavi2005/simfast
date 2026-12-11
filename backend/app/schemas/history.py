from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import TransactionType
from app.schemas.order import OrderResponse


class TransactionItem(BaseModel):
    """Financial ledger entry matching OpenAPI TransactionItem."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    order_id: int | None = None
    amount: int
    tx_type: TransactionType
    description: str
    created_at: datetime


class HistoryResponse(BaseModel):
    """Authenticated user's order and wallet transaction history."""

    orders: list[OrderResponse]
    transactions: list[TransactionItem]
