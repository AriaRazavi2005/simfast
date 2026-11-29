from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    String,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, utcnow
from app.models.enums import TransactionType

if TYPE_CHECKING:
    from app.models.order import Order
    from app.models.wallet import Wallet


class Transaction(Base):
    """Immutable financial ledger entry for wallet deposits, holds, commits, and refunds."""

    __tablename__ = "transactions"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_transactions_amount_positive"),
        Index(
            "uq_transactions_order_refund_once",
            "order_id",
            unique=True,
            sqlite_where=text("order_id IS NOT NULL AND tx_type = 'REFUND'"),
            postgresql_where=text("order_id IS NOT NULL AND tx_type = 'REFUND'"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    wallet_id: Mapped[int] = mapped_column(
        ForeignKey("wallets.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    order_id: Mapped[int | None] = mapped_column(
        ForeignKey("orders.id", ondelete="RESTRICT"), index=True, nullable=True
    )
    amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    tx_type: Mapped[TransactionType] = mapped_column(
        SAEnum(
            TransactionType,
            native_enum=False,
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
            validate_strings=True,
        ),
        index=True,
        nullable=False,
    )
    description: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    wallet: Mapped[Wallet] = relationship(back_populates="transactions")
    order: Mapped[Order | None] = relationship(back_populates="transactions")
