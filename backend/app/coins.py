"""Loyalty coins for signed-in guests.

₹100 on a paid bill earns 1 coin. Each coin is worth ₹1 off a later bill.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from . import models

COIN_SPEND_RUPEES = 100
COIN_VALUE_RUPEES = 1


def coins_from_total(total: float) -> int:
    if total <= 0:
        return 0
    return int(total // COIN_SPEND_RUPEES)


def order_subtotal(order: models.Order) -> float:
    return sum(i.unit_price * i.quantity for i in order.items)


def redeem_cap(order: models.Order) -> int:
    leftover = order_subtotal(order) - (order.discount or 0)
    return max(0, int(leftover))


def set_order_coins(db: Session, order: models.Order, wanted: int) -> int:
    if order.status in ("paid", "cancelled"):
        return int(order.coins_used or 0)
    user = db.get(models.User, order.user_id) if order.user_id else None
    if not user:
        order.coins_used = 0
        return 0
    wanted = max(0, int(wanted or 0))
    current = int(order.coins_used or 0)
    user.coins = int(user.coins or 0) + current
    take = min(wanted, user.coins, redeem_cap(order))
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
                rupees=abs(delta) * COIN_VALUE_RUPEES,
                note=f"Order #{order.id}",
            )
        )
    return take


def refund_order_coins(db: Session, order: models.Order) -> int:
    if not order.coins_used:
        return 0
    return set_order_coins(db, order, 0)


def award_coins_for_bill(db: Session, bill: models.Bill) -> int:
    order = bill.order
    if not order or not order.user_id:
        return 0
    existing = db.query(models.CoinTxn).filter_by(bill_id=bill.id, kind="earn").first()
    if existing:
        return existing.coins
    coins = coins_from_total(bill.total)
    if coins <= 0:
        return 0
    user = db.get(models.User, order.user_id)
    if not user:
        return 0
    user.coins = int(user.coins or 0) + coins
    db.add(
        models.CoinTxn(
            user_id=user.id,
            order_id=order.id,
            bill_id=bill.id,
            kind="earn",
            coins=coins,
            rupees=coins * COIN_VALUE_RUPEES,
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
        return coins_from_total(bill.total)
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
