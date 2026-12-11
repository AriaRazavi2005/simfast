from uuid import uuid4

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.payment_gateway import (
    PaymentGatewayType,
    PaymentIntent,
    PaymentIntentStatus,
    get_payment_adapter,
)
from app.core.config import Settings
from app.core.exceptions import AppError
from app.db.base import utcnow
from app.models.enums import TransactionType
from app.models.transaction import Transaction
from app.models.user import User
from app.models.wallet import Wallet
from app.schemas.auth import WalletSummary
from app.schemas.wallet import TopUpResponse, WalletCallbackResponse


async def credit_wallet_deposit(
    db: AsyncSession,
    user_id: int,
    amount: int,
    description: str,
) -> tuple[Wallet, Transaction]:
    """Atomically increment wallet available_balance and record a DEPOSIT transaction."""
    wallet = (
        await db.execute(select(Wallet).where(Wallet.user_id == user_id))
    ).scalar_one_or_none()
    if wallet is None:
        raise AppError(
            status_code=404,
            error_code="WALLET_NOT_FOUND",
            message="کیف پول کاربر یافت نشد.",
        )

    await db.execute(
        update(Wallet)
        .where(Wallet.id == wallet.id)
        .values(
            available_balance=Wallet.available_balance + amount,
            updated_at=utcnow(),
        )
    )

    tx = Transaction(
        wallet_id=wallet.id,
        order_id=None,
        amount=amount,
        tx_type=TransactionType.DEPOSIT,
        description=description,
    )
    db.add(tx)
    await db.commit()
    await db.refresh(wallet)
    await db.refresh(tx)
    return wallet, tx


async def initiate_topup(
    db: AsyncSession,
    user: User,
    amount: int,
    gateway: PaymentGatewayType,
    settings: Settings,
    payment_intents: dict[str, PaymentIntent],
) -> TopUpResponse:
    """Create a payment intent and optionally auto-settle in sandbox mode."""
    payment_id = f"PAY-{uuid4().hex[:8].upper()}"
    adapter = get_payment_adapter(
        gateway=gateway,
        webhook_secret=settings.PAYMENT_WEBHOOK_SECRET,
    )
    payment_url = adapter.create_payment_url(payment_id=payment_id, amount=amount)

    intent = PaymentIntent(
        payment_id=payment_id,
        user_id=user.id,
        amount=amount,
        gateway=gateway,
        payment_url=payment_url,
    )
    payment_intents[payment_id] = intent

    if settings.PAYMENT_SANDBOX_AUTO_SETTLE:
        await credit_wallet_deposit(
            db=db,
            user_id=user.id,
            amount=amount,
            description=f"{adapter.deposit_description} - {payment_id}",
        )
        intent.status = PaymentIntentStatus.PAID

    return TopUpResponse(
        payment_id=payment_id,
        payment_url=payment_url,
        gateway=gateway,
        amount=amount,
    )


async def process_payment_callback(
    db: AsyncSession,
    payment_id: str,
    callback_status: str,
    signature: str,
    settings: Settings,
    payment_intents: dict[str, PaymentIntent],
) -> WalletCallbackResponse:
    """Verify gateway webhook signature and settle or fail the pending payment intent."""
    intent = payment_intents.get(payment_id)
    if intent is None:
        raise AppError(
            status_code=404,
            error_code="PAYMENT_NOT_FOUND",
            message="تراکنش پرداخت یافت نشد.",
        )

    adapter = get_payment_adapter(
        gateway=intent.gateway,
        webhook_secret=settings.PAYMENT_WEBHOOK_SECRET,
    )
    if not adapter.verify_signature(payment_id, callback_status, signature):
        raise AppError(
            status_code=403,
            error_code="INVALID_WEBHOOK_SIGNATURE",
            message="امضای تاییدیه درگاه پرداخت نامعتبر است.",
        )

    if intent.status == PaymentIntentStatus.PAID:
        raise AppError(
            status_code=409,
            error_code="PAYMENT_ALREADY_SETTLED",
            message="این تراکنش پرداخت قبلاً تایید و اعمال شده است.",
        )

    if intent.status == PaymentIntentStatus.FAILED:
        raise AppError(
            status_code=409,
            error_code="PAYMENT_ALREADY_CLOSED",
            message="این تراکنش پرداخت قبلاً بسته شده است.",
        )

    if callback_status != "success":
        intent.status = PaymentIntentStatus.FAILED
        raise AppError(
            status_code=400,
            error_code="PAYMENT_FAILED",
            message="پرداخت توسط کاربر لغو شد یا از سمت درگاه تایید نشد.",
        )

    wallet, tx = await credit_wallet_deposit(
        db=db,
        user_id=intent.user_id,
        amount=intent.amount,
        description=f"{adapter.deposit_description} - {payment_id}",
    )
    intent.status = PaymentIntentStatus.PAID

    return WalletCallbackResponse(
        payment_id=payment_id,
        status=callback_status,
        amount=intent.amount,
        wallet=WalletSummary.model_validate(wallet),
        transaction_id=tx.id,
    )
