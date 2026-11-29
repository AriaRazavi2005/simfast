from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, utcnow

if TYPE_CHECKING:
    from app.models.transaction import Transaction
    from app.models.user import User


class Wallet(Base):
    """Two-pocket user wallet tracking available and locked Toman balances."""

    __tablename__ = "wallets"
    __table_args__ = (
        CheckConstraint(
            "available_balance >= 0",
            name="ck_wallets_available_balance_non_negative",
        ),
        CheckConstraint(
            "locked_balance >= 0",
            name="ck_wallets_locked_balance_non_negative",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    available_balance: Mapped[int] = mapped_column(
        BigInteger, default=0, nullable=False
    )
    locked_balance: Mapped[int] = mapped_column(
        BigInteger, default=0, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    user: Mapped[User] = relationship(back_populates="wallet")
    transactions: Mapped[list[Transaction]] = relationship(back_populates="wallet")
