"""Loyalty coins for signed-in guests.

₹100 on a paid bill earns 1 coin. Each coin is worth ₹1 off a later bill.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from . import models

COIN_SPEND_RUPEES = 100
COIN_VALUE_RUPEES = 1


def coin_rates(db: Session) -> tuple[int, int]:
    row = db.query(models.Settings).first()
    spend = int(getattr(row, "coin_spend_rupees", None) or COIN_SPEND_RUPEES)
    value = int(getattr(row, "coin_value_rupees", None) or COIN_VALUE_RUPEES)
    return max(1, spend), max(1, value)


def coins_from_total(total: float, db: Session | None = None) -> int:
    if total <= 0:
        return 0
    spend = coin_rates(db)[0] if db is not None else COIN_SPEND_RUPEES
    return int(total // spend)


def order_subtotal(order: models.Order) -> float:
    return sum(i.unit_price * i.quantity for i in order.items)


def redeem_cap(order: models.Order, value: int = 1) -> int:
    leftover = order_subtotal(order) - (order.discount or 0)
    if leftover <= 0 or value < 1:
        return 0
    return max(0, int(leftover // value))


def set_order_coins(db: Session, order: models.Order, wanted: int) -> int:
    if order.status in ("paid", "cancelled"):
        return int(order.coins_used or 0)
    user = db.get(models.User, order.user_id) if order.user_id else None
    if not user:
        order.coins_used = 0
        return 0
    _, value = coin_rates(db)
    wanted = max(0, int(wanted or 0))
    current = int(order.coins_used or 0)
    user.coins = int(user.coins or 0) + current
    take = min(wanted, user.coins, redeem_cap(order, value))
    user.coins -= take
    delta = take - current
    order.coins_used = take
    if delta:
        db.add(
            models.CoinTxn(
                user_id=user.id,
                order_id=order.id,
                kind="redeem" if delta > 0 else "refund",
                coins=abs(delta),
                rupees=abs(delta) * value,
                note=f"Order #{order.id}",
            )
        )
    return take


def refund_order_coins(db: Session, order: models.Order) -> int:
    current = int(order.coins_used or 0)
    if not current:
        return 0
    user = db.get(models.User, order.user_id) if order.user_id else None
    if user:
        user.coins = int(user.coins or 0) + current
        _, value = coin_rates(db)
        db.add(
            models.CoinTxn(
                user_id=user.id,
                order_id=order.id,
                kind="refund",
                coins=current,
                rupees=current * value,
                note=f"Order #{order.id} cancelled",
            )
        )
    order.coins_used = 0
    return current


def award_coins_for_bill(db: Session, bill: models.Bill) -> int:
    order = bill.order
    if not order or not order.user_id:
        return 0
    existing = db.query(models.CoinTxn).filter_by(bill_id=bill.id, kind="earn").first()
    if existing:
        return existing.coins
    coins = coins_from_total(bill.total, db)
    if coins <= 0:
        return 0
    user = db.get(models.User, order.user_id)
    if not user:
        return 0
    user.coins = int(user.coins or 0) + coins
    _, value = coin_rates(db)
    db.add(
        models.CoinTxn(
            user_id=user.id,
            order_id=order.id,
            bill_id=bill.id,
            kind="earn",
            coins=coins,
            rupees=coins * value,
            note=f"Bill #{bill.id}",
        )
    )
    return coins


def earned_for_bill(db: Session, bill: models.Bill) -> int:
    txn = db.query(models.CoinTxn).filter_by(bill_id=bill.id, kind="earn").first()
    if txn:
        return txn.coins
    order = bill.order
    if order and order.user_id:
        return coins_from_total(bill.total, db)
    return 0


def backfill_paid_bills(db: Session) -> None:
    rows = (
        db.query(models.Bill)
        .join(models.Order)
        .filter(models.Order.status == "paid", models.Order.user_id.isnot(None))
        .all()
    )
    for bill in rows:
        award_coins_for_bill(db, bill)
    db.commit()
