from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import UserRole


class AuthRequest(BaseModel):
    """Credentials payload for registration and login."""

    phone_number: str = Field(
        ...,
        pattern=r"^09[0-9]{9}$",
        examples=["09123456789"],
    )
    password: str = Field(
        ...,
        min_length=6,
        max_length=128,
        examples=["Pass@1234"],
    )


class WalletSummary(BaseModel):
    """Two-pocket wallet balances matching OpenAPI WalletSummary."""

    model_config = ConfigDict(from_attributes=True)

    available_balance: int
    locked_balance: int
    updated_at: datetime


class UserProfile(BaseModel):
    """Authenticated user profile with embedded wallet summary."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    phone_number: str
    role: UserRole
    wallet: WalletSummary


class AuthResponse(BaseModel):
    """JWT authentication response returned by register and login endpoints."""

    access_token: str
    token_type: str = "bearer"
    user: UserProfile


class LogoutResponse(BaseModel):
    """Confirmation payload returned after revoking the active session token."""

    message: str
