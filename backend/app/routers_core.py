from datetime import datetime
from io import BytesIO
from pathlib import Path
import os
import secrets

from fastapi import APIRouter, Depends, File, Header, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload
import qrcode
import re

from . import models, schemas
from .auth import create_session, get_current_user, hash_password, verify_password
from .coins import set_order_coins
from .database import get_db

router = APIRouter(prefix="/api", tags=["core"])

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
PHOTO_TYPES = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


def get_settings(db: Session) -> models.Settings:
    row = db.query(models.Settings).first()
    if not row:
        row = models.Settings()
        db.add(row)
        db.commit()
        db.refresh(row)
    frontend_url = os.getenv("FRONTEND_URL")
    if frontend_url and row.frontend_url != frontend_url:
        row.frontend_url = frontend_url
        db.commit()
        db.refresh(row)
    return row


TABLE_STATUSES = {"available", "occupied", "reserved", "billing"}
ACTIVE_ORDER_STATUSES = ["open", "sent", "preparing", "served", "billed"]


def table_out(table: models.DiningTable, frontend_url: str) -> schemas.TableOut:
    data = schemas.TableOut.model_validate(table)
    data.qr_url = f"{frontend_url.rstrip('/')}/t/{table.qr_token}"
    return data


def _normalize_qr_token(raw: str | None) -> str | None:
    if raw is None:
        return None
    value = raw.strip()
    if not value:
        return None
    match = re.search(r"/t/([^/?#]+)", value)
    if match:
        value = match.group(1)
    value = value.strip().replace(" ", "")
    if len(value) > 40:
        raise HTTPException(status_code=400, detail="Barcode is too long (max 40 characters)")
    if not re.fullmatch(r"[A-Za-z0-9_\-]+", value):
        raise HTTPException(status_code=400, detail="Barcode can only use letters, numbers, dash and underscore")
    return value


def _next_table_number(db: Session, prefix: str, start: int | None) -> str:
    existing = {t.number for t in db.query(models.DiningTable).all()}
    n = start or 1
    while True:
        candidate = f"{prefix}{n}"
        if candidate not in existing:
            return candidate
        n += 1


def _save_table(db: Session, table: models.DiningTable, frontend_url: str) -> schemas.TableOut:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="That table number or barcode is already in use")
    db.refresh(table)
    return table_out(table, frontend_url)


def order_out(order: models.Order) -> schemas.OrderOut:
    data = schemas.OrderOut.model_validate(order)
    data.table_number = order.table.number if order.table else None
    data.user_id = order.user_id
    data.coins_used = int(order.coins_used or 0)
    if order.user:
        data.guest_coins = int(order.user.coins or 0)
    return data


def _offer_is_live(offer: models.Offer, now: datetime | None = None) -> bool:
    now = now or datetime.utcnow()
    if not offer.is_active:
        return False
    if offer.valid_from and offer.valid_from > now:
        return False
    if offer.valid_until and offer.valid_until < now:
        return False
    return True


def apply_offer(db: Session, code: str, subtotal: float, kind: str) -> tuple[float, str]:
    if not code:
        return 0.0, ""
    offer = db.query(models.Offer).filter_by(code=code.upper().strip(), is_active=True).first()
    if not offer:
        raise HTTPException(status_code=400, detail="Unknown offer code")
    now = datetime.utcnow()
    if offer.valid_from and offer.valid_from > now:
        raise HTTPException(status_code=400, detail="Offer not started yet")
    if offer.valid_until and offer.valid_until < now:
        raise HTTPException(status_code=400, detail="Offer has expired")
    if offer.applies_to not in ("all", kind):
        raise HTTPException(status_code=400, detail="Offer does not apply to this order")
    if subtotal < offer.min_order:
        raise HTTPException(status_code=400, detail=f"Minimum order ₹{offer.min_order:.0f} for this offer")
    if offer.waives_delivery:
        return 0.0, offer.code
    if offer.discount_amount:
        discount = min(offer.discount_amount, subtotal)
    else:
        discount = round(subtotal * offer.discount_percent / 100, 2)
    return discount, offer.code


def find_delivery_waiver(db: Session, subtotal: float) -> models.Offer | None:
    now = datetime.utcnow()
    rows = (
        db.query(models.Offer)
        .filter_by(is_active=True, waives_delivery=True)
        .order_by(models.Offer.min_order.desc())
        .all()
    )
    for offer in rows:
        if not _offer_is_live(offer, now):
            continue
        if offer.applies_to not in ("all", "delivery"):
            continue
        if subtotal >= offer.min_order:
            return offer
    return None


def price_delivery(db: Session, code: str, subtotal: float, settings: models.Settings) -> tuple[float, str, float]:
    discount, applied = apply_offer(db, code, subtotal, "delivery") if code else (0.0, "")
    typed = (
        db.query(models.Offer).filter_by(code=applied, is_active=True).first()
        if applied
        else None
    )
    waives = bool(typed and typed.waives_delivery)
    auto = find_delivery_waiver(db, subtotal)
    if auto and not waives:
        waives = True
        if applied and auto.code and auto.code != applied:
            applied = f"{applied}+{auto.code}"
        else:
            applied = auto.code or applied
    fee = 0.0 if waives else settings.delivery_fee
    return discount, applied, fee


@router.get("/settings", response_model=schemas.SettingsOut)
def read_settings(db: Session = Depends(get_db)):
    return get_settings(db)


@router.put("/settings", response_model=schemas.SettingsOut)
def update_settings(payload: schemas.SettingsUpdate, db: Session = Depends(get_db)):
    row = get_settings(db)
    data = payload.model_dump(exclude_none=True)
    if data.get("coin_spend_rupees") is not None and data["coin_spend_rupees"] < 1:
        raise HTTPException(status_code=400, detail="₹ spent per coin must be at least 1")
    if data.get("coin_value_rupees") is not None and data["coin_value_rupees"] < 1:
        raise HTTPException(status_code=400, detail="Each coin must be worth at least ₹1")
    for key, value in data.items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row


async def _store_photo(file: UploadFile, prefix: str) -> str:
    ext = Path(file.filename or "photo.jpg").suffix.lower()
    if ext not in PHOTO_TYPES:
        raise HTTPException(status_code=400, detail="Use a jpg, png, webp or gif photo")
    data = await file.read()
    if len(data) > 8 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Photo must be under 8 MB")
    name = f"{prefix}-{secrets.token_hex(6)}{ext}"
    (UPLOAD_DIR / name).write_bytes(data)
    return f"/uploads/{name}"


@router.post("/settings/logo", response_model=schemas.SettingsOut)
async def upload_logo(file: UploadFile = File(...), db: Session = Depends(get_db)):
    row = get_settings(db)
    row.logo_url = await _store_photo(file, "logo")
    db.commit()
    db.refresh(row)
    return row


@router.post("/staff/login")
def staff_login(payload: schemas.StaffLogin, db: Session = Depends(get_db)):
    pin = get_settings(db).staff_pin
    if payload.pin != pin:
        raise HTTPException(status_code=401, detail="Wrong PIN")
    return {"ok": True, "role": "staff"}


def _auth_out(token: str, user: models.User) -> schemas.AuthOut:
    return schemas.AuthOut(token=token, user=schemas.UserOut.model_validate(user))


@router.post("/auth/signup", response_model=schemas.AuthOut)
def signup(payload: schemas.SignupIn, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Enter a valid email")
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    if db.query(models.User).filter_by(email=email).first():
        raise HTTPException(status_code=400, detail="An account already exists for that email")
    user = models.User(
        name=payload.name.strip() or "Guest",
        email=email,
        phone=payload.phone.strip(),
        address=payload.address.strip(),
        password_hash=hash_password(payload.password),
        role="guest",
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="An account already exists for that email")
    db.refresh(user)
    session = create_session(db, user)
    return _auth_out(session.token, user)


@router.post("/auth/login", response_model=schemas.AuthOut)
def login(payload: schemas.LoginIn, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(models.User).filter_by(email=email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Wrong email or password")
    session = create_session(db, user)
    return _auth_out(session.token, user)


@router.get("/auth/me", response_model=schemas.UserOut)
def read_me(user: models.User = Depends(get_current_user)):
    return user


@router.get("/auth/me/coins", response_model=list[schemas.CoinTxnOut])
def my_coins(user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(models.CoinTxn)
        .filter_by(user_id=user.id)
        .order_by(models.CoinTxn.id.desc())
        .limit(40)
        .all()
    )


@router.post("/orders/{order_id}/coins", response_model=schemas.OrderOut)
def apply_order_coins(
    order_id: int,
    payload: schemas.CoinsApply,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = (
        db.query(models.Order)
        .options(selectinload(models.Order.items), selectinload(models.Order.table), selectinload(models.Order.user))
        .filter_by(id=order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status in ("paid", "cancelled"):
        raise HTTPException(status_code=400, detail="This order can no longer use coins")
    if order.user_id and order.user_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="This bill is already on another account")
    if not order.user_id:
        order.user_id = user.id
    set_order_coins(db, order, payload.coins)
    db.commit()
    db.refresh(order)
    order.user = user
    return order_out(order)


@router.get("/auth/me/orders", response_model=list[schemas.OrderOut])
def my_orders(user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(models.Order)
        .options(joinedload(models.Order.items), joinedload(models.Order.table), joinedload(models.Order.user))
        .filter_by(user_id=user.id)
        .order_by(models.Order.id.desc())
        .all()
    )
    return [order_out(o) for o in rows]


@router.get("/auth/me/bookings", response_model=list[schemas.BookingOut])
def my_bookings(user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(models.Booking)
        .filter_by(user_id=user.id)
        .order_by(models.Booking.booked_for.desc())
        .all()
    )
    out = []
    for booking in rows:
        item = schemas.BookingOut.model_validate(booking)
        item.table_number = booking.table.number if booking.table else None
        out.append(item)
    return out


@router.patch("/auth/me", response_model=schemas.UserOut)
def update_me(payload: schemas.UserUpdate, user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = payload.model_dump(exclude_none=True)
    password = data.pop("password", None)
    for key, value in data.items():
        setattr(user, key, value)
    if password:
        if len(password) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
        user.password_hash = hash_password(password)
    db.commit()
    db.refresh(user)
    return user


@router.post("/auth/logout")
def logout(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    raw = (authorization or "").removeprefix("Bearer ").strip()
    session = db.query(models.AuthSession).filter_by(token=raw, user_id=user.id).first()
    if session:
        db.delete(session)
        db.commit()
    return {"ok": True}


@router.get("/tables", response_model=list[schemas.TableOut])
def list_tables(db: Session = Depends(get_db)):
    url = get_settings(db).frontend_url
    return [table_out(t, url) for t in db.query(models.DiningTable).order_by(models.DiningTable.id).all()]


@router.post("/tables", response_model=schemas.TableOut)
def create_table(payload: schemas.TableCreate, db: Session = Depends(get_db)):
    status = payload.status or "available"
    if status not in TABLE_STATUSES:
        raise HTTPException(status_code=400, detail="Unknown table status")
    number = payload.number.strip()
    if not number:
        raise HTTPException(status_code=400, detail="Table number is required")
    table = models.DiningTable(
        number=number,
        name=(payload.name or number).strip(),
        seats=max(1, payload.seats),
        zone=(payload.zone or "Hall").strip() or "Hall",
        qr_token=_normalize_qr_token(payload.qr_token) or secrets.token_urlsafe(8),
        status=status,
    )
    db.add(table)
    return _save_table(db, table, get_settings(db).frontend_url)


@router.post("/tables/bulk", response_model=list[schemas.TableOut])
def create_tables_bulk(payload: schemas.TableBulkCreate, db: Session = Depends(get_db)):
    if payload.count < 1 or payload.count > 80:
        raise HTTPException(status_code=400, detail="Add between 1 and 80 tables at a time")
    prefix = (payload.prefix or "T").strip() or "T"
    zone = (payload.zone or "Hall").strip() or "Hall"
    seats = max(1, payload.seats)
    url = get_settings(db).frontend_url
    created: list[models.DiningTable] = []
    start = payload.start_number
    for _ in range(payload.count):
        number = _next_table_number(db, prefix, start)
        start = int(re.sub(r"\D", "", number) or "0") + 1
        table = models.DiningTable(
            number=number,
            name=number,
            seats=seats,
            zone=zone,
            qr_token=secrets.token_urlsafe(8),
            status="available",
        )
        db.add(table)
        db.flush()
        created.append(table)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Could not add those tables — number or barcode already exists")
    for table in created:
        db.refresh(table)
    return [table_out(t, url) for t in created]


@router.get("/tables/token/{token}", response_model=schemas.TableOut)
def table_by_token(token: str, db: Session = Depends(get_db)):
    table = db.query(models.DiningTable).filter_by(qr_token=token).first()
    if not table:
        raise HTTPException(status_code=404, detail="Unknown table QR")
    return table_out(table, get_settings(db).frontend_url)


@router.patch("/tables/{table_id}", response_model=schemas.TableOut)
def patch_table(table_id: int, payload: schemas.TableUpdate, db: Session = Depends(get_db)):
    table = db.get(models.DiningTable, table_id)
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    data = payload.model_dump(exclude_none=True)
    if "number" in data:
        number = data["number"].strip()
        if not number:
            raise HTTPException(status_code=400, detail="Table number is required")
        data["number"] = number
        if not data.get("name") and not table.name:
            data["name"] = number
    if "name" in data:
        data["name"] = data["name"].strip() or table.number
    if "zone" in data:
        data["zone"] = (data["zone"] or "Hall").strip() or "Hall"
    if "seats" in data:
        data["seats"] = max(1, int(data["seats"]))
    if "status" in data:
        if data["status"] not in TABLE_STATUSES:
            raise HTTPException(status_code=400, detail="Unknown table status")
    if "qr_token" in data:
        token = _normalize_qr_token(data["qr_token"])
        if not token:
            raise HTTPException(status_code=400, detail="Barcode cannot be empty")
        data["qr_token"] = token
    for key, value in data.items():
        setattr(table, key, value)
    return _save_table(db, table, get_settings(db).frontend_url)


@router.post("/tables/{table_id}/qr/regenerate", response_model=schemas.TableOut)
def regenerate_table_qr(table_id: int, db: Session = Depends(get_db)):
    table = db.get(models.DiningTable, table_id)
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    table.qr_token = secrets.token_urlsafe(8)
    return _save_table(db, table, get_settings(db).frontend_url)


@router.delete("/tables/{table_id}")
def delete_table(table_id: int, db: Session = Depends(get_db)):
    table = db.get(models.DiningTable, table_id)
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    active = (
        db.query(models.Order)
        .filter(models.Order.table_id == table.id, models.Order.status.in_(ACTIVE_ORDER_STATUSES))
        .count()
    )
    if active:
        raise HTTPException(status_code=400, detail="Cannot remove a table with an open order. Close or pay the bill first.")
    db.query(models.WaiterCall).filter_by(table_id=table.id).delete(synchronize_session=False)
    db.query(models.Order).filter_by(table_id=table.id).update({"table_id": None}, synchronize_session=False)
    db.query(models.Booking).filter_by(table_id=table.id).update({"table_id": None}, synchronize_session=False)
    db.delete(table)
    db.commit()
    return {"ok": True}


@router.get("/tables/{table_id}/qr")
def table_qr(table_id: int, db: Session = Depends(get_db)):
    table = db.get(models.DiningTable, table_id)
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    url = f"{get_settings(db).frontend_url.rstrip('/')}/t/{table.qr_token}"
    img = qrcode.make(url)
    buf = BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return StreamingResponse(buf, media_type="image/png")


def _menu_query(db: Session):
    return (
        db.query(models.MenuCategory)
        .options(
            selectinload(models.MenuCategory.subcategories).selectinload(models.MenuSubcategory.items),
            selectinload(models.MenuCategory.items),
        )
        .order_by(models.MenuCategory.sort_order, models.MenuCategory.id)
    )


def category_to_out(cat: models.MenuCategory) -> schemas.CategoryOut:
    subs = sorted(cat.subcategories, key=lambda s: (s.sort_order, s.id))
    return schemas.CategoryOut(
        id=cat.id,
        name=cat.name,
        sort_order=cat.sort_order,
        subcategories=[
            schemas.SubcategoryOut(
                id=s.id,
                category_id=s.category_id,
                name=s.name,
                sort_order=s.sort_order,
                items=[schemas.MenuItemOut.model_validate(i) for i in sorted(s.items, key=lambda x: (x.code or "", x.id))],
            )
            for s in subs
        ],
        items=[
            schemas.MenuItemOut.model_validate(i)
            for i in sorted(cat.items, key=lambda x: (x.code or "", x.id))
            if i.subcategory_id is None
        ],
    )


def _next_sort(db: Session, model, **filters) -> int:
    q = db.query(func.max(model.sort_order))
    for key, value in filters.items():
        q = q.filter(getattr(model, key) == value)
    return (q.scalar() or 0) + 1


def _place_item(db: Session, category_id: int | None, subcategory_id: int | None) -> tuple[int, int | None]:
    if not subcategory_id:
        subcategory_id = None
    sub = db.get(models.MenuSubcategory, subcategory_id) if subcategory_id else None
    if subcategory_id and not sub:
        raise HTTPException(status_code=400, detail="Unknown subcategory")
    if sub:
        return sub.category_id, sub.id
    if not category_id or not db.get(models.MenuCategory, category_id):
        raise HTTPException(status_code=400, detail="Unknown category")
    return category_id, None


def _reload_category(db: Session, category_id: int) -> schemas.CategoryOut:
    cat = _menu_query(db).filter(models.MenuCategory.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    return category_to_out(cat)


@router.get("/menu", response_model=list[schemas.CategoryOut])
def get_menu(db: Session = Depends(get_db)):
    return [category_to_out(c) for c in _menu_query(db).all()]


@router.post("/menu/categories", response_model=schemas.CategoryOut)
def add_category(payload: schemas.CategoryCreate, db: Session = Depends(get_db)):
    sort = payload.sort_order or _next_sort(db, models.MenuCategory)
    cat = models.MenuCategory(name=payload.name.strip(), sort_order=sort)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return category_to_out(cat)


@router.patch("/menu/categories/{category_id}", response_model=schemas.CategoryOut)
def patch_category(category_id: int, payload: schemas.CategoryUpdate, db: Session = Depends(get_db)):
    cat = db.get(models.MenuCategory, category_id)
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    data = payload.model_dump(exclude_unset=True)
    if "name" in data:
        data["name"] = data["name"].strip()
    for key, value in data.items():
        setattr(cat, key, value)
    db.commit()
    return _reload_category(db, cat.id)


@router.delete("/menu/categories/{category_id}")
def delete_category(category_id: int, db: Session = Depends(get_db)):
    cat = db.get(models.MenuCategory, category_id)
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    if db.query(models.MenuItem).filter_by(category_id=category_id).count():
        raise HTTPException(status_code=400, detail="Move or delete dishes in this category first")
    db.query(models.MenuSubcategory).filter_by(category_id=category_id).delete()
    db.delete(cat)
    db.commit()
    return {"ok": True}


@router.post("/menu/subcategories", response_model=schemas.SubcategoryOut)
def add_subcategory(payload: schemas.SubcategoryCreate, db: Session = Depends(get_db)):
    if not db.get(models.MenuCategory, payload.category_id):
        raise HTTPException(status_code=400, detail="Unknown category")
    sort = payload.sort_order or _next_sort(db, models.MenuSubcategory, category_id=payload.category_id)
    sub = models.MenuSubcategory(category_id=payload.category_id, name=payload.name.strip(), sort_order=sort)
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return schemas.SubcategoryOut.model_validate(sub)


@router.patch("/menu/subcategories/{subcategory_id}", response_model=schemas.SubcategoryOut)
def patch_subcategory(subcategory_id: int, payload: schemas.SubcategoryUpdate, db: Session = Depends(get_db)):
    sub = db.get(models.MenuSubcategory, subcategory_id)
    if not sub:
        raise HTTPException(status_code=404, detail="Subcategory not found")
    data = payload.model_dump(exclude_unset=True)
    if "name" in data:
        data["name"] = data["name"].strip()
    if "category_id" in data:
        if not db.get(models.MenuCategory, data["category_id"]):
            raise HTTPException(status_code=400, detail="Unknown category")
        db.query(models.MenuItem).filter_by(subcategory_id=sub.id).update({"category_id": data["category_id"]})
    for key, value in data.items():
        setattr(sub, key, value)
    db.commit()
    db.refresh(sub)
    return schemas.SubcategoryOut(
        id=sub.id,
        category_id=sub.category_id,
        name=sub.name,
        sort_order=sub.sort_order,
        items=[schemas.MenuItemOut.model_validate(i) for i in sub.items],
    )


@router.delete("/menu/subcategories/{subcategory_id}")
def delete_subcategory(subcategory_id: int, db: Session = Depends(get_db)):
    sub = db.get(models.MenuSubcategory, subcategory_id)
    if not sub:
        raise HTTPException(status_code=404, detail="Subcategory not found")
    db.query(models.MenuItem).filter_by(subcategory_id=sub.id).update({models.MenuItem.subcategory_id: None})
    db.delete(sub)
    db.commit()
    return {"ok": True}


@router.post("/menu/items", response_model=schemas.MenuItemOut)
def add_item(payload: schemas.MenuItemCreate, db: Session = Depends(get_db)):
    category_id, subcategory_id = _place_item(db, payload.category_id, payload.subcategory_id)
    code = (payload.code or secrets.token_hex(3)).upper().strip()
    data = payload.model_dump(exclude={"code", "category_id", "subcategory_id"})
    item = models.MenuItem(**data, code=code, category_id=category_id, subcategory_id=subcategory_id)
    db.add(item)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="That dish code is already in use")
    db.refresh(item)
    return item


@router.patch("/menu/items/{item_id}", response_model=schemas.MenuItemOut)
def patch_item(item_id: int, payload: schemas.MenuItemUpdate, db: Session = Depends(get_db)):
    item = db.get(models.MenuItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    data = payload.model_dump(exclude_unset=True)
    if "code" in data and data["code"]:
        data["code"] = data["code"].upper().strip()
    if "category_id" in data or "subcategory_id" in data:
        requested_cat = data.get("category_id", item.category_id)
        requested_sub = data["subcategory_id"] if "subcategory_id" in data else item.subcategory_id
        if requested_sub and "subcategory_id" not in data:
            old_sub = db.get(models.MenuSubcategory, requested_sub)
            if old_sub and old_sub.category_id != requested_cat:
                requested_sub = None
        category_id, subcategory_id = _place_item(db, requested_cat, requested_sub)
        data["category_id"] = category_id
        data["subcategory_id"] = subcategory_id
    for key, value in data.items():
        setattr(item, key, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="That dish code is already in use")
    db.refresh(item)
    return item


@router.delete("/menu/items/{item_id}")
def delete_item(item_id: int, db: Session = Depends(get_db)):
    item = db.get(models.MenuItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    db.delete(item)
    db.commit()
    return {"ok": True}


@router.post("/menu/items/{item_id}/image", response_model=schemas.MenuItemOut)
async def upload_item_image(item_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    item = db.get(models.MenuItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    item.image_url = await _store_photo(file, f"dish-{item.id}")
    db.commit()
    db.refresh(item)
    return item


@router.get("/menu/code/{code}", response_model=schemas.MenuItemOut)
def item_by_code(code: str, db: Session = Depends(get_db)):
    item = db.query(models.MenuItem).filter_by(code=code.upper()).first()
    if not item:
        raise HTTPException(status_code=404, detail="Code not found")
    return item


@router.get("/offers", response_model=list[schemas.OfferOut])
def list_offers(active: bool | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Offer).order_by(models.Offer.id.desc())
    if active is True:
        now = datetime.utcnow()
        rows = q.filter_by(is_active=True).all()
        return [
            o
            for o in rows
            if (o.valid_from is None or o.valid_from <= now) and (o.valid_until is None or o.valid_until >= now)
        ]
    return q.all()


@router.post("/offers", response_model=schemas.OfferOut)
def create_offer(payload: schemas.OfferIn, db: Session = Depends(get_db)):
    offer = models.Offer(**payload.model_dump())
    if offer.code:
        offer.code = offer.code.upper().strip()
    db.add(offer)
    db.commit()
    db.refresh(offer)
    return offer


@router.patch("/offers/{offer_id}", response_model=schemas.OfferOut)
def patch_offer(offer_id: int, payload: schemas.OfferUpdate, db: Session = Depends(get_db)):
    offer = db.get(models.Offer, offer_id)
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
    data = payload.model_dump(exclude_none=True)
    if "code" in data and data["code"]:
        data["code"] = data["code"].upper().strip()
    for key, value in data.items():
        setattr(offer, key, value)
    db.commit()
    db.refresh(offer)
    return offer


@router.delete("/offers/{offer_id}")
def delete_offer(offer_id: int, db: Session = Depends(get_db)):
    offer = db.get(models.Offer, offer_id)
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
    db.delete(offer)
    db.commit()
    return {"ok": True}
