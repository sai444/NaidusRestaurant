from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from . import models, schemas
from .auth import get_optional_user
from .coins import award_coins_for_bill, coin_rates, earned_for_bill, refund_order_coins, set_order_coins
from .database import get_db
from .games import games
from .realtime import hub
from .routers_core import apply_offer, get_settings, order_out, price_delivery

router = APIRouter(prefix="/api", tags=["ops"])


ACTIVE_TABLE_STATUSES = ["open", "sent", "preparing", "served", "billed"]


def _open_order(db: Session, table: models.DiningTable) -> models.Order:
    order = (
        db.query(models.Order)
        .filter(models.Order.table_id == table.id, models.Order.status.in_(ACTIVE_TABLE_STATUSES))
        .order_by(models.Order.id.desc())
        .first()
    )
    if not order:
        order = models.Order(table_id=table.id, status="open")
        db.add(order)
        db.flush()
    return order


def _release_table_if_idle(db: Session, order: models.Order) -> None:
    if not order.table:
        return
    other = (
        db.query(models.Order)
        .filter(
            models.Order.table_id == order.table_id,
            models.Order.id != order.id,
            models.Order.status.in_(ACTIVE_TABLE_STATUSES),
        )
        .count()
    )
    if other == 0:
        order.table.status = "available"


def _sync_kitchen_status(order: models.Order) -> None:
    if not order.items or order.status in ("billed", "paid", "cancelled"):
        return
    if all(i.status in ("ready", "served") for i in order.items):
        order.status = "served"
    elif any(i.status == "cooking" for i in order.items):
        order.status = "preparing"


def _apply_bill_totals(db: Session, order: models.Order, discount: float | None = None) -> None:
    if not order.bill:
        return
    settings = get_settings(db)
    subtotal = sum(i.unit_price * i.quantity for i in order.items)
    tax = round(subtotal * settings.tax_percent / 100, 2)
    if order.order_type == "delivery":
        service = order.delivery_fee
    elif order.order_type == "party":
        service = 0.0
    else:
        service = round(subtotal * settings.service_percent / 100, 2)
    disc = discount if discount is not None else order.bill.discount
    disc = min(disc, subtotal)
    order.bill.subtotal = subtotal
    order.bill.tax = tax
    order.bill.service = service
    order.bill.discount = disc
    order.bill.total = round(subtotal + tax + service - disc, 2)


def _guard_editable(order: models.Order) -> None:
    if order.status in ("paid", "cancelled"):
        raise HTTPException(status_code=400, detail="This order can no longer be changed")


def _reload_order(db: Session, order_id: int) -> models.Order:
    order = (
        db.query(models.Order)
        .options(joinedload(models.Order.items), joinedload(models.Order.table), joinedload(models.Order.user))
        .filter(models.Order.id == order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


async def _broadcast_order(order: models.Order, token: str | None) -> schemas.OrderOut:
    out = order_out(order)
    try:
        await hub.broadcast_all({"type": "order", "order": out.model_dump(mode="json")}, token)
    except Exception:
        pass
    return out


def _bill_out(db: Session, bill: models.Bill) -> schemas.BillOut:
    out = schemas.BillOut.model_validate(bill)
    out.order = order_out(bill.order) if bill.order else None
    out.coins_used = int(bill.order.coins_used or 0) if bill.order else 0
    out.coins_earned = earned_for_bill(db, bill)
    return out


@router.post("/tables/{token}/orders", response_model=schemas.OrderOut)
async def place_order(
    token: str,
    payload: schemas.PlaceOrder,
    db: Session = Depends(get_db),
    user: models.User | None = Depends(get_optional_user),
):
    table = db.query(models.DiningTable).filter_by(qr_token=token).first()
    if not table:
        raise HTTPException(status_code=404, detail="Unknown table")
    if not payload.items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    order = _open_order(db, table)
    order.guest_name = payload.guest_name or order.guest_name
    if user and not order.user_id:
        order.user_id = user.id
        if not payload.guest_name or payload.guest_name == "Guest":
            order.guest_name = user.name
    if payload.notes:
        order.notes = payload.notes
    order.status = "sent"
    table.status = "occupied"

    for line in payload.items:
        item = db.get(models.MenuItem, line.menu_item_id)
        if not item or not item.is_available:
            raise HTTPException(status_code=400, detail="Item unavailable")
        existing = next(
            (
                row
                for row in order.items
                if row.menu_item_id == item.id
                and (row.notes or "") == (line.notes or "")
                and row.status in ("queued", "cooking")
            ),
            None,
        )
        if existing:
            existing.quantity += line.quantity
        else:
            order.items.append(
                models.OrderItem(
                    menu_item_id=item.id,
                    name=item.name,
                    quantity=line.quantity,
                    unit_price=item.price,
                    notes=line.notes,
                    status="queued",
                )
            )
    _apply_bill_totals(db, order)
    db.commit()
    order = _reload_order(db, order.id)
    return await _broadcast_order(order, token)


def _lines_from_cart(db: Session, lines: list[schemas.CartLine]) -> list[models.OrderItem]:
    items: list[models.OrderItem] = []
    for line in lines:
        item = db.get(models.MenuItem, line.menu_item_id)
        if not item or not item.is_available:
            raise HTTPException(status_code=400, detail="Item unavailable")
        items.append(
            models.OrderItem(
                menu_item_id=item.id,
                name=item.name,
                quantity=line.quantity,
                unit_price=item.price,
                notes=line.notes,
                status="queued",
            )
        )
    return items


@router.post("/orders/delivery", response_model=schemas.OrderOut)
async def place_delivery(
    payload: schemas.PlaceServiceOrder,
    db: Session = Depends(get_db),
    user: models.User | None = Depends(get_optional_user),
):
    settings = get_settings(db)
    if not settings.delivery_enabled:
        raise HTTPException(status_code=400, detail="Home delivery is paused right now")
    if not payload.items:
        raise HTTPException(status_code=400, detail="Cart is empty")
    if not payload.address.strip():
        raise HTTPException(status_code=400, detail="Delivery address is required")
    lines = _lines_from_cart(db, payload.items)
    subtotal = sum(i.unit_price * i.quantity for i in lines)
    if subtotal < settings.delivery_min_order:
        raise HTTPException(status_code=400, detail=f"Minimum order ₹{settings.delivery_min_order:.0f} for delivery")
    discount, code, fee = price_delivery(db, payload.offer_code, subtotal, settings)
    order = models.Order(
        table_id=None,
        status="sent",
        order_type="delivery",
        guest_name=payload.guest_name,
        phone=payload.phone,
        address=payload.address,
        notes=payload.notes,
        offer_code=code,
        discount=discount,
        delivery_fee=fee,
        user_id=user.id if user else None,
    )
    order.items = lines
    db.add(order)
    db.flush()
    if user and payload.coins:
        set_order_coins(db, order, payload.coins)
    db.commit()
    db.refresh(order)
    out = order_out(order)
    await hub.broadcast_staff({"type": "order", "order": out.model_dump()})
    return out


@router.post("/orders/party", response_model=schemas.OrderOut)
async def place_party(
    payload: schemas.PlaceServiceOrder,
    db: Session = Depends(get_db),
    user: models.User | None = Depends(get_optional_user),
):
    settings = get_settings(db)
    if not settings.party_enabled:
        raise HTTPException(status_code=400, detail="Party orders are paused right now")
    if not payload.items:
        raise HTTPException(status_code=400, detail="Cart is empty")
    if payload.guest_count < settings.party_min_guests:
        raise HTTPException(status_code=400, detail=f"Party orders need at least {settings.party_min_guests} guests")
    if not payload.scheduled_for:
        raise HTTPException(status_code=400, detail="Event date and time is required")
    when = payload.scheduled_for.replace(tzinfo=None) if payload.scheduled_for.tzinfo else payload.scheduled_for
    lead = (when - datetime.utcnow()).total_seconds() / 3600
    if lead < settings.party_lead_hours:
        raise HTTPException(status_code=400, detail=f"Please book at least {settings.party_lead_hours} hours ahead")
    lines = _lines_from_cart(db, payload.items)
    subtotal = sum(i.unit_price * i.quantity for i in lines)
    discount, code = apply_offer(db, payload.offer_code, subtotal, "party")
    order = models.Order(
        table_id=None,
        status="pending",
        order_type="party",
        guest_name=payload.guest_name,
        phone=payload.phone,
        address=payload.address,
        notes=payload.notes,
        guest_count=payload.guest_count,
        scheduled_for=when,
        offer_code=code,
        discount=discount,
        user_id=user.id if user else None,
    )
    order.items = lines
    db.add(order)
    db.flush()
    if user and payload.coins:
        set_order_coins(db, order, payload.coins)
    db.commit()
    db.refresh(order)
    out = order_out(order)
    await hub.broadcast_staff({"type": "order", "order": out.model_dump()})
    return out


@router.get("/tables/{token}/orders", response_model=list[schemas.OrderOut])
def table_orders(token: str, db: Session = Depends(get_db)):
    table = db.query(models.DiningTable).filter_by(qr_token=token).first()
    if not table:
        raise HTTPException(status_code=404, detail="Unknown table")
    rows = (
        db.query(models.Order)
        .options(joinedload(models.Order.items), joinedload(models.Order.table), joinedload(models.Order.user))
        .filter_by(table_id=table.id)
        .order_by(models.Order.id.desc())
        .all()
    )
    return [order_out(o) for o in rows]


@router.get("/orders", response_model=list[schemas.OrderOut])
def all_orders(active: bool = True, kind: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Order).options(joinedload(models.Order.items), joinedload(models.Order.table), joinedload(models.Order.user))
    if kind:
        q = q.filter(models.Order.order_type == kind)
    if active:
        q = q.filter(models.Order.status.in_(["open", "pending", "sent", "preparing", "served", "out", "billed"]))
    return [order_out(o) for o in q.order_by(models.Order.id.desc()).all()]


@router.get("/orders/{order_id}", response_model=schemas.OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db)):
    order = (
        db.query(models.Order)
        .options(joinedload(models.Order.items), joinedload(models.Order.table), joinedload(models.Order.user))
        .filter_by(id=order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order_out(order)


@router.patch("/orders/{order_id}", response_model=schemas.OrderOut)
async def update_order(order_id: int, payload: schemas.OrderStatusUpdate, db: Session = Depends(get_db)):
    order = db.get(models.Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    order.status = payload.status
    if payload.status == "cancelled":
        refund_order_coins(db, order)
    if payload.status == "paid" and order.bill and not order.bill.paid_at:
        order.bill.paid_at = datetime.utcnow()
        award_coins_for_bill(db, order.bill)
    if payload.status == "paid" and order.table:
        other = (
            db.query(models.Order)
            .filter(
                models.Order.table_id == order.table_id,
                models.Order.id != order.id,
                models.Order.status.in_(["open", "sent", "preparing", "served", "billed"]),
            )
            .count()
        )
        if other == 0:
            order.table.status = "available"
    db.commit()
    db.refresh(order)
    token = order.table.qr_token if order.table else None
    out = order_out(order)
    await hub.broadcast_all({"type": "order", "order": out.model_dump()}, token)
    return out


@router.patch("/order-items/{item_id}", response_model=schemas.OrderItemOut)
async def update_item(item_id: int, payload: schemas.ItemStatusUpdate, db: Session = Depends(get_db)):
    item = db.get(models.OrderItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    if payload.status is None and payload.quantity is None:
        raise HTTPException(status_code=400, detail="Nothing to update")
    order = item.order
    if payload.quantity is not None:
        _guard_editable(order)
        item.quantity = payload.quantity
        _apply_bill_totals(db, order)
    if payload.status is not None:
        item.status = payload.status
        _sync_kitchen_status(order)
    db.commit()
    item = db.get(models.OrderItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    order = _reload_order(db, order.id)
    token = order.table.qr_token if order.table else None
    await _broadcast_order(order, token)
    return item


@router.delete("/order-items/{item_id}", response_model=schemas.OrderOut)
async def delete_order_item(item_id: int, db: Session = Depends(get_db)):
    item = db.get(models.OrderItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    order = item.order
    _guard_editable(order)
    token = order.table.qr_token if order.table else None
    order.items.remove(item)
    if not order.items:
        refund_order_coins(db, order)
        order.status = "cancelled"
        if order.bill:
            db.delete(order.bill)
        _release_table_if_idle(db, order)
    else:
        if order.coins_used:
            set_order_coins(db, order, order.coins_used)
        _sync_kitchen_status(order)
        _apply_bill_totals(db, order)
    db.commit()
    order = _reload_order(db, order.id)
    return await _broadcast_order(order, token)


@router.post("/orders/{order_id}/bill", response_model=schemas.BillOut)
async def create_bill(order_id: int, payload: schemas.CreateBill, db: Session = Depends(get_db)):
    order = db.get(models.Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    settings = get_settings(db)
    subtotal = sum(i.unit_price * i.quantity for i in order.items)
    tax = round(subtotal * settings.tax_percent / 100, 2)
    if order.order_type == "delivery":
        service = order.delivery_fee
    elif order.order_type == "party":
        service = 0.0
    else:
        service = round(subtotal * settings.service_percent / 100, 2)
    if payload.coins is not None:
        if payload.coins > 0 and not order.user_id:
            raise HTTPException(status_code=400, detail="Link a signed-in guest before using coins")
        if order.user_id:
            set_order_coins(db, order, payload.coins)
    staff_disc = payload.discount if payload.discount else (order.discount or 0)
    coins = int(order.coins_used or 0)
    _, coin_value = coin_rates(db)
    discount = min(staff_disc + coins * coin_value, subtotal)
    total = round(subtotal + tax + service - discount, 2)

    if order.bill:
        bill = order.bill
        bill.subtotal, bill.tax, bill.service = subtotal, tax, service
        bill.discount, bill.total = discount, total
        bill.payment_method = payload.payment_method
    else:
        bill = models.Bill(
            order_id=order.id,
            subtotal=subtotal,
            tax=tax,
            service=service,
            discount=discount,
            total=total,
            payment_method=payload.payment_method,
        )
        db.add(bill)
    order.status = "billed"
    if order.table:
        order.table.status = "billing"
    db.commit()
    db.refresh(bill)
    token = order.table.qr_token if order.table else None
    await hub.broadcast_all({"type": "bill", "order_id": order.id}, token)
    return _bill_out(db, bill)


@router.post("/bills/{bill_id}/print", response_model=schemas.BillOut)
def mark_printed(bill_id: int, db: Session = Depends(get_db)):
    bill = db.get(models.Bill, bill_id)
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    bill.printed_at = datetime.utcnow()
    db.commit()
    db.refresh(bill)
    return _bill_out(db, bill)


@router.post("/bills/{bill_id}/pay", response_model=schemas.BillOut)
async def pay_bill(bill_id: int, payload: schemas.CreateBill, db: Session = Depends(get_db)):
    bill = db.get(models.Bill, bill_id)
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    bill.payment_method = payload.payment_method
    bill.order.status = "paid"
    first_pay = not bill.paid_at
    if first_pay:
        bill.paid_at = datetime.utcnow()
        award_coins_for_bill(db, bill)
    if bill.order.table:
        other = (
            db.query(models.Order)
            .filter(
                models.Order.table_id == bill.order.table_id,
                models.Order.id != bill.order.id,
                models.Order.status.in_(["open", "sent", "preparing", "served", "billed"]),
            )
            .count()
        )
        if other == 0:
            bill.order.table.status = "available"
    db.commit()
    db.refresh(bill)
    token = bill.order.table.qr_token if bill.order.table else None
    await hub.broadcast_all({"type": "paid", "order_id": bill.order_id}, token)
    return _bill_out(db, bill)


@router.get("/bills/{order_id}", response_model=schemas.BillOut)
def get_bill(order_id: int, db: Session = Depends(get_db)):
    order = db.get(models.Order, order_id)
    if not order or not order.bill:
        raise HTTPException(status_code=404, detail="No bill yet")
    return _bill_out(db, order.bill)


def _phone_digits(phone: str) -> str:
    digits = "".join(ch for ch in (phone or "") if ch.isdigit())
    return digits[-10:] if len(digits) >= 10 else digits


def _booking_out(booking: models.Booking) -> schemas.BookingOut:
    out = schemas.BookingOut.model_validate(booking)
    out.table_number = booking.table.number if booking.table else None
    return out


def _checkin_window(db: Session, phone: str, user: models.User | None) -> list[models.Booking]:
    now = datetime.utcnow()
    rows = (
        db.query(models.Booking)
        .filter(
            models.Booking.status.in_(["pending", "confirmed"]),
            models.Booking.booked_for >= now - timedelta(hours=6),
            models.Booking.booked_for <= now + timedelta(hours=18),
        )
        .order_by(models.Booking.booked_for.asc())
        .all()
    )
    target = _phone_digits(phone) or (_phone_digits(user.phone) if user else "")
    matches: list[models.Booking] = []
    for booking in rows:
        if user and booking.user_id == user.id:
            matches.append(booking)
        elif target and _phone_digits(booking.phone) == target:
            matches.append(booking)
    return matches


@router.post("/bookings", response_model=schemas.BookingOut)
async def create_booking(
    payload: schemas.BookingCreate,
    db: Session = Depends(get_db),
    user: models.User | None = Depends(get_optional_user),
):
    booking = models.Booking(**payload.model_dump(), user_id=user.id if user else None)
    db.add(booking)
    if payload.table_id:
        table = db.get(models.DiningTable, payload.table_id)
        if table and table.status == "available":
            table.status = "reserved"
            booking.status = "confirmed"
    db.commit()
    db.refresh(booking)
    out = _booking_out(booking)
    await hub.broadcast_staff({"type": "booking", "booking": out.model_dump()})
    return out


@router.get("/bookings", response_model=list[schemas.BookingOut])
def list_bookings(db: Session = Depends(get_db)):
    rows = db.query(models.Booking).order_by(models.Booking.booked_for.asc()).all()
    out = []
    for b in rows:
        item = schemas.BookingOut.model_validate(b)
        item.table_number = b.table.number if b.table else None
        out.append(item)
    return out


@router.patch("/bookings/{booking_id}", response_model=schemas.BookingOut)
async def update_booking(booking_id: int, payload: schemas.BookingStatusUpdate, db: Session = Depends(get_db)):
    booking = db.get(models.Booking, booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    booking.status = payload.status
    if payload.table_id:
        booking.table_id = payload.table_id
        table = db.get(models.DiningTable, payload.table_id)
        if table:
            if payload.status == "seated":
                table.status = "occupied"
            elif payload.status == "confirmed":
                table.status = "reserved"
    if payload.status in ("cancelled", "completed") and booking.table and booking.table.status == "reserved":
        booking.table.status = "available"
    db.commit()
    db.refresh(booking)
    out = schemas.BookingOut.model_validate(booking)
    out.table_number = booking.table.number if booking.table else None
    await hub.broadcast_staff({"type": "booking", "booking": out.model_dump()})
    return out


@router.get("/tables/{token}/checkin", response_model=list[schemas.BookingOut])
def list_checkins(
    token: str,
    phone: str = "",
    db: Session = Depends(get_db),
    user: models.User | None = Depends(get_optional_user),
):
    table = db.query(models.DiningTable).filter_by(qr_token=token).first()
    if not table:
        raise HTTPException(status_code=404, detail="Unknown table")
    return [_booking_out(b) for b in _checkin_window(db, phone, user)]


@router.post("/tables/{token}/checkin", response_model=schemas.BookingOut)
async def checkin_table(
    token: str,
    payload: schemas.CheckinIn,
    db: Session = Depends(get_db),
    user: models.User | None = Depends(get_optional_user),
):
    table = db.query(models.DiningTable).filter_by(qr_token=token).first()
    if not table:
        raise HTTPException(status_code=404, detail="Unknown table")
    matches = _checkin_window(db, payload.phone, user)
    booking: models.Booking | None = None
    if payload.booking_id:
        booking = db.get(models.Booking, payload.booking_id)
        if not booking or booking.status not in ("pending", "confirmed"):
            raise HTTPException(status_code=404, detail="No reservation to check in")
        expected = _phone_digits(payload.phone) or (_phone_digits(user.phone) if user else "")
        owned = user and booking.user_id == user.id
        if not owned and expected and _phone_digits(booking.phone) != expected:
            raise HTTPException(status_code=400, detail="That reservation does not match this phone")
        if not owned and not expected:
            raise HTTPException(status_code=400, detail="Enter the phone used on the booking")
    elif matches:
        booking = matches[0]
    else:
        raise HTTPException(status_code=404, detail="No reservation found for this phone today")

    if booking.table_id and booking.table_id != table.id and booking.table and booking.table.status == "reserved":
        booking.table.status = "available"
    booking.table_id = table.id
    booking.status = "seated"
    table.status = "occupied"
    if user and not booking.user_id:
        booking.user_id = user.id
    db.commit()
    db.refresh(booking)
    out = _booking_out(booking)
    await hub.broadcast_staff({"type": "booking", "booking": out.model_dump()})
    await hub.broadcast_all({"type": "checkin", "booking": out.model_dump()}, token)
    return out


@router.post("/tables/{token}/call", response_model=schemas.WaiterCallOut)
async def call_waiter(token: str, payload: schemas.WaiterCallCreate, db: Session = Depends(get_db)):
    table = db.query(models.DiningTable).filter_by(qr_token=token).first()
    if not table:
        raise HTTPException(status_code=404, detail="Unknown table")
    call = models.WaiterCall(table_id=table.id, message=payload.message)
    db.add(call)
    db.commit()
    db.refresh(call)
    out = schemas.WaiterCallOut.model_validate(call)
    out.table_number = table.number
    await hub.broadcast_staff({"type": "call", "call": out.model_dump()})
    return out


@router.get("/calls", response_model=list[schemas.WaiterCallOut])
def list_calls(db: Session = Depends(get_db)):
    rows = (
        db.query(models.WaiterCall)
        .filter_by(status="open")
        .order_by(models.WaiterCall.id.desc())
        .all()
    )
    out = []
    for c in rows:
        table = db.get(models.DiningTable, c.table_id)
        item = schemas.WaiterCallOut.model_validate(c)
        item.table_number = table.number if table else None
        out.append(item)
    return out


@router.post("/calls/{call_id}/ack")
async def ack_call(call_id: int, db: Session = Depends(get_db)):
    call = db.get(models.WaiterCall, call_id)
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    call.status = "ack"
    db.commit()
    await hub.broadcast_staff({"type": "call-ack", "id": call_id})
    return {"ok": True}


@router.get("/games/{token}")
def get_game(token: str, db: Session = Depends(get_db)):
    table = db.query(models.DiningTable).filter_by(qr_token=token).first()
    if not table:
        raise HTTPException(status_code=404, detail="Unknown table")
    return {**games.room(token), "table": table.number, "table_name": table.name}


@router.post("/games/{token}")
async def play_game(token: str, payload: schemas.GameAction, db: Session = Depends(get_db)):
    table = db.query(models.DiningTable).filter_by(qr_token=token).first()
    if not table:
        raise HTTPException(status_code=404, detail="Unknown table")
    room = {**games.act(token, payload.action, payload.payload), "table": table.number, "table_name": table.name}
    await hub.broadcast_table(token, {"type": "game", "room": room})
    return room
