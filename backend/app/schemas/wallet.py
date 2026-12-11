from typing import Literal

from pydantic import BaseModel, Field

from app.adapters.payment_gateway import PaymentGatewayType
from app.schemas.auth import WalletSummary


class TopUpRequest(BaseModel):
    """Wallet top-up initiation payload."""

    amount: int = Field(..., ge=10000, le=50000000, examples=[200000])
    gateway: PaymentGatewayType = Field(..., examples=["rial"])


class TopUpResponse(BaseModel):
    """Payment checkout payload returned when initiating a top-up."""

    payment_id: str
    payment_url: str
    gateway: PaymentGatewayType
    amount: int


class WalletCallbackRequest(BaseModel):
    """Signed payment gateway callback payload."""

    payment_id: str = Field(..., min_length=3, max_length=64)
    status: Literal["success", "failed", "canceled"]
    signature: str = Field(..., min_length=1)


class WalletCallbackResponse(BaseModel):
    """Result payload returned after settling a verified payment callback."""

    payment_id: str
    status: str
    amount: int
    wallet: WalletSummary
    transaction_id: int
