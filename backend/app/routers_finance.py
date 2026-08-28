from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from . import models, schemas
from .database import get_db

router = APIRouter(prefix="/api/finance", tags=["finance"])

IST = timezone(timedelta(hours=5, minutes=30))
EXPENSE_CATEGORIES = {
    "produce",
    "grocery",
    "meat",
    "dairy",
    "gas",
    "utilities",
    "rent",
    "wages",
    "packaging",
    "maintenance",
    "transport",
    "other",
}


def _parse_day(iso: str) -> datetime:
    try:
        y, m, d = (int(p) for p in iso.split("-"))
        return datetime(y, m, d, tzinfo=IST)
    except (ValueError, AttributeError):
        raise HTTPException(status_code=400, detail="Date must be YYYY-MM-DD") from None


def _day_bounds_utc(iso: str) -> tuple[datetime, datetime]:
    start = _parse_day(iso).astimezone(timezone.utc).replace(tzinfo=None)
    end = (_parse_day(iso) + timedelta(days=1)).astimezone(timezone.utc).replace(tzinfo=None)
    return start, end


def _naive_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt
    return dt.astimezone(timezone.utc).replace(tzinfo=None)


def _local_day(dt: datetime) -> str:
    aware = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt
    return aware.astimezone(IST).strftime("%Y-%m-%d")


def _bill_day(bill: models.Bill) -> str:
    return _local_day(bill.paid_at or bill.created_at)


def _add(bucket: dict[str, float], key: str, amount: float) -> None:
    bucket[key] = round(bucket.get(key, 0) + amount, 2)


def _empty_day(iso: str) -> schemas.DailyBooks:
    return schemas.DailyBooks(date=iso, sales=0, tax=0, bills=0, outstanding=0, expenses=0, expense_count=0, profit=0)


def _build_days(from_date: str, to_date: str, db: Session, detail: bool) -> list[schemas.DailyBooks]:
    start, _ = _day_bounds_utc(from_date)
    _, end = _day_bounds_utc(to_date)
    pad_start = start - timedelta(hours=12)
    pad_end = end + timedelta(hours=12)

    bills = (
        db.query(models.Bill)
        .options(joinedload(models.Bill.order).joinedload(models.Order.table))
        .join(models.Order)
        .filter(
            models.Order.status.in_(["paid", "billed"]),
            models.Bill.created_at >= pad_start,
            models.Bill.created_at < pad_end,
        )
        .all()
    )
    paid_extra = (
        db.query(models.Bill)
        .options(joinedload(models.Bill.order).joinedload(models.Order.table))
        .join(models.Order)
        .filter(
            models.Order.status == "paid",
            models.Bill.paid_at.is_not(None),
            models.Bill.paid_at >= pad_start,
            models.Bill.paid_at < pad_end,
        )
        .all()
    )
    by_id = {b.id: b for b in bills}
    for bill in paid_extra:
        by_id[bill.id] = bill

    expenses = (
        db.query(models.Expense)
        .filter(models.Expense.work_date >= from_date, models.Expense.work_date <= to_date)
        .order_by(models.Expense.id)
        .all()
    )

    days: dict[str, schemas.DailyBooks] = {}
    cursor = _parse_day(from_date)
    last = _parse_day(to_date)
    while cursor <= last:
        iso = cursor.strftime("%Y-%m-%d")
        days[iso] = _empty_day(iso)
        cursor += timedelta(days=1)

    for bill in by_id.values():
        order = bill.order
        if not order:
            continue
        day = _bill_day(bill) if order.status == "paid" else _local_day(bill.created_at)
        row = days.get(day)
        if not row:
            continue
        if order.status == "paid":
            row.sales = round(row.sales + bill.total, 2)
            row.tax = round(row.tax + bill.tax, 2)
            row.bills += 1
            _add(row.by_method, bill.payment_method or "cash", bill.total)
            _add(row.by_type, order.order_type or "dine_in", bill.total)
            if detail:
                row.sales_list.append(
                    schemas.SaleLine(
                        bill_id=bill.id,
                        order_id=order.id,
                        guest_name=order.guest_name,
                        order_type=order.order_type or "dine_in",
                        payment_method=bill.payment_method or "cash",
                        total=bill.total,
                        tax=bill.tax,
                        table_number=order.table.number if order.table else None,
                    )
                )
        elif order.status == "billed":
            row.outstanding = round(row.outstanding + bill.total, 2)

    for exp in expenses:
        row = days.get(exp.work_date)
        if not row:
            continue
        row.expenses = round(row.expenses + exp.amount, 2)
        row.expense_count += 1
        _add(row.by_category, exp.category or "other", exp.amount)
        if detail:
            row.expenses_list.append(schemas.ExpenseOut.model_validate(exp))

    for row in days.values():
        row.profit = round(row.sales - row.expenses, 2)
        if not detail:
            row.sales_list = []
            row.expenses_list = []
    return list(days.values())


@router.get("/expenses", response_model=list[schemas.ExpenseOut])
def list_expenses(
    work_date: str | None = None,
    from_date: str | None = None,
    to_date: str | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(models.Expense)
    if work_date:
        _parse_day(work_date)
        q = q.filter_by(work_date=work_date)
    if from_date:
        _parse_day(from_date)
        q = q.filter(models.Expense.work_date >= from_date)
    if to_date:
        _parse_day(to_date)
        q = q.filter(models.Expense.work_date <= to_date)
    return q.order_by(models.Expense.work_date.desc(), models.Expense.id.desc()).all()


@router.post("/expenses", response_model=schemas.ExpenseOut)
def create_expense(payload: schemas.ExpenseIn, db: Session = Depends(get_db)):
    _parse_day(payload.work_date)
    category = (payload.category or "other").lower()
    if category not in EXPENSE_CATEGORIES:
        raise HTTPException(status_code=400, detail="Unknown expense category")
    data = payload.model_dump()
    data["category"] = category
    row = models.Expense(**data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.patch("/expenses/{expense_id}", response_model=schemas.ExpenseOut)
def patch_expense(expense_id: int, payload: schemas.ExpenseUpdate, db: Session = Depends(get_db)):
    row = db.get(models.Expense, expense_id)
    if not row:
        raise HTTPException(status_code=404, detail="Expense not found")
    data = payload.model_dump(exclude_none=True)
    if "work_date" in data:
        _parse_day(data["work_date"])
    if "category" in data:
        data["category"] = data["category"].lower()
        if data["category"] not in EXPENSE_CATEGORIES:
            raise HTTPException(status_code=400, detail="Unknown expense category")
    for key, value in data.items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/expenses/{expense_id}")
def delete_expense(expense_id: int, db: Session = Depends(get_db)):
    row = db.get(models.Expense, expense_id)
    if not row:
        raise HTTPException(status_code=404, detail="Expense not found")
    db.delete(row)
    db.commit()
    return {"ok": True}


@router.get("/daily", response_model=schemas.DailyBooks)
def daily_books(work_date: str | None = None, db: Session = Depends(get_db)):
    day = work_date or _local_day(_naive_utc(datetime.now(timezone.utc)))
    _parse_day(day)
    return _build_days(day, day, db, detail=True)[0]


@router.get("/range", response_model=schemas.BooksRange)
def range_books(from_date: str, to_date: str, db: Session = Depends(get_db)):
    _parse_day(from_date)
    _parse_day(to_date)
    if from_date > to_date:
        raise HTTPException(status_code=400, detail="from_date must be on or before to_date")
    days = _build_days(from_date, to_date, db, detail=False)
    return schemas.BooksRange(
        from_date=from_date,
        to_date=to_date,
        sales=round(sum(d.sales for d in days), 2),
        tax=round(sum(d.tax for d in days), 2),
        bills=sum(d.bills for d in days),
        outstanding=round(sum(d.outstanding for d in days), 2),
        expenses=round(sum(d.expenses for d in days), 2),
        expense_count=sum(d.expense_count for d in days),
        profit=round(sum(d.profit for d in days), 2),
        days=days,
    )
