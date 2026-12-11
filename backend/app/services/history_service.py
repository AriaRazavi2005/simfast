from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.adapters.sms_provider import SMSProviderAdapter
from app.models.order import Order
from app.models.transaction import Transaction
from app.models.user import User
from app.models.wallet import Wallet
from app.schemas.history import HistoryResponse, TransactionItem
from app.schemas.order import build_order_response, ensure_utc
from app.services.order_service import reconcile_expired_orders_for_user


async def get_user_history(
    db: AsyncSession,
    user: User,
    provider: SMSProviderAdapter | None = None,
) -> HistoryResponse:
    """Reconcile expired orders and return the user's orders and ledger newest-first."""
    await reconcile_expired_orders_for_user(db, user.id, provider)

    orders = (
        await db.execute(
            select(Order)
            .options(selectinload(Order.catalog_item))
            .where(Order.user_id == user.id)
            .order_by(Order.created_at.desc(), Order.id.desc())
        )
    ).scalars().all()

    wallet = (
        await db.execute(select(Wallet).where(Wallet.user_id == user.id))
    ).scalar_one_or_none()

    transactions: list[Transaction] = []
    if wallet is not None:
        transactions = list(
            (
                await db.execute(
                    select(Transaction)
                    .where(Transaction.wallet_id == wallet.id)
                    .order_by(Transaction.created_at.desc(), Transaction.id.desc())
                )
            )
            .scalars()
            .all()
        )

    return HistoryResponse(
        orders=[
            build_order_response(order, order.catalog_item)
            for order in orders
        ],
        transactions=[
            TransactionItem(
                id=tx.id,
                order_id=tx.order_id,
                amount=tx.amount,
                tx_type=tx.tx_type,
                description=tx.description,
                created_at=ensure_utc(tx.created_at),
            )
            for tx in transactions
        ],
    )
