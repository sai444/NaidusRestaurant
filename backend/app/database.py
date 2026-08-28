import os
import time

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./naidus.db")
if SQLALCHEMY_DATABASE_URL.startswith("postgres://"):
    SQLALCHEMY_DATABASE_URL = SQLALCHEMY_DATABASE_URL.replace(
        "postgres://", "postgresql+psycopg2://", 1
    )
elif SQLALCHEMY_DATABASE_URL.startswith("postgresql://") and "+psycopg" not in SQLALCHEMY_DATABASE_URL:
    SQLALCHEMY_DATABASE_URL = SQLALCHEMY_DATABASE_URL.replace(
        "postgresql://", "postgresql+psycopg2://", 1
    )

connect_args = (
    {"check_same_thread": False, "timeout": 30} if SQLALCHEMY_DATABASE_URL.startswith("sqlite") else {}
)

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
)
if SQLALCHEMY_DATABASE_URL.startswith("sqlite"):
    with engine.connect() as conn:
        conn.execute(text("PRAGMA journal_mode=WAL"))
        conn.commit()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


SETTINGS_COLUMNS = {
    "hours": "VARCHAR(200) DEFAULT '11:30 AM – 11:00 PM · Daily'",
    "whatsapp": "VARCHAR(40) DEFAULT '+91 98765 43210'",
    "email": "VARCHAR(120) DEFAULT 'hello@naidus.local'",
    "delivery_enabled": "BOOLEAN DEFAULT 1",
    "delivery_min_order": "FLOAT DEFAULT 299",
    "delivery_fee": "FLOAT DEFAULT 40",
    "delivery_areas": "VARCHAR(400) DEFAULT 'Banjara Hills, Jubilee Hills, Gachibowli, Madhapur, Somajiguda'",
    "party_enabled": "BOOLEAN DEFAULT 1",
    "party_min_guests": "INTEGER DEFAULT 15",
    "party_lead_hours": "INTEGER DEFAULT 24",
    "logo_url": "VARCHAR(400) DEFAULT ''",
    "short_name": "VARCHAR(80) DEFAULT 'Naidu''s'",
    "brand_line": "VARCHAR(80) DEFAULT 'EST. NAGARI'",
    "coin_spend_rupees": "INTEGER DEFAULT 100",
    "coin_value_rupees": "INTEGER DEFAULT 1",
}

ORDER_COLUMNS = {
    "order_type": "VARCHAR(20) DEFAULT 'dine_in'",
    "phone": "VARCHAR(40) DEFAULT ''",
    "address": "TEXT DEFAULT ''",
    "guest_count": "INTEGER DEFAULT 0",
    "scheduled_for": "DATETIME",
    "offer_code": "VARCHAR(40) DEFAULT ''",
    "discount": "FLOAT DEFAULT 0",
    "delivery_fee": "FLOAT DEFAULT 0",
    "user_id": "INTEGER",
    "coins_used": "INTEGER DEFAULT 0",
}

USER_COLUMNS = {
    "coins": "INTEGER DEFAULT 0",
}

BOOKING_COLUMNS = {
    "user_id": "INTEGER",
}

OFFER_COLUMNS = {
    "waives_delivery": "BOOLEAN DEFAULT 0",
}

BILL_COLUMNS = {
    "paid_at": "DATETIME",
}


def wait_for_db(retries: int = 60, delay: float = 1.0) -> None:
    last: Exception | None = None
    for _ in range(retries):
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
                conn.commit()
            return
        except Exception as exc:  # noqa: BLE001 — retry until Postgres accepts connections
            last = exc
            time.sleep(delay)
    raise RuntimeError(f"Database not ready after {retries}s: {last}") from last


def _adapt_ddl(ddl: str) -> str:
    if engine.dialect.name == "postgresql":
        return (
            ddl.replace("BOOLEAN DEFAULT 1", "BOOLEAN DEFAULT TRUE")
            .replace("BOOLEAN DEFAULT 0", "BOOLEAN DEFAULT FALSE")
            .replace("DATETIME", "TIMESTAMP")
        )
    return ddl


def _ensure_unique_index(conn, inspector, table: str, name: str, columns: tuple[str, ...]) -> None:
    existing = inspector.get_indexes(table)
    if any(idx.get("name") == name or (idx.get("unique") and tuple(idx.get("column_names") or ()) == columns) for idx in existing):
        return
    grouped = ", ".join(columns)
    conn.execute(
        text(
            f"DELETE FROM {table} WHERE id NOT IN ("
            f"SELECT id FROM (SELECT MAX(id) AS id FROM {table} GROUP BY {grouped}) keep)"
        )
    )
    conn.execute(text(f"CREATE UNIQUE INDEX IF NOT EXISTS {name} ON {table} ({grouped})"))


def migrate() -> None:
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    with engine.begin() as conn:
        if "settings" in tables:
            existing = {c["name"] for c in inspector.get_columns("settings")}
            for col, ddl in SETTINGS_COLUMNS.items():
                if col not in existing:
                    conn.execute(text(f"ALTER TABLE settings ADD COLUMN {col} {_adapt_ddl(ddl)}"))
        if "orders" in tables:
            existing = {c["name"] for c in inspector.get_columns("orders")}
            for col, ddl in ORDER_COLUMNS.items():
                if col not in existing:
                    conn.execute(text(f"ALTER TABLE orders ADD COLUMN {col} {_adapt_ddl(ddl)}"))
        if "bookings" in tables:
            existing = {c["name"] for c in inspector.get_columns("bookings")}
            for col, ddl in BOOKING_COLUMNS.items():
                if col not in existing:
                    conn.execute(text(f"ALTER TABLE bookings ADD COLUMN {col} {_adapt_ddl(ddl)}"))
        if "offers" in tables:
            existing = {c["name"] for c in inspector.get_columns("offers")}
            for col, ddl in OFFER_COLUMNS.items():
                if col not in existing:
                    conn.execute(text(f"ALTER TABLE offers ADD COLUMN {col} {_adapt_ddl(ddl)}"))
            is_pg = engine.dialect.name == "postgresql"
            yes, no = ("TRUE", "FALSE") if is_pg else ("1", "0")
            conn.execute(
                text(
                    f"UPDATE offers SET waives_delivery = {yes}, discount_amount = 0 "
                    f"WHERE UPPER(code) = 'FREEDEL' AND waives_delivery = {no}"
                )
            )
        if "users" in tables:
            existing = {c["name"] for c in inspector.get_columns("users")}
            for col, ddl in USER_COLUMNS.items():
                if col not in existing:
                    conn.execute(text(f"ALTER TABLE users ADD COLUMN {col} {_adapt_ddl(ddl)}"))
        if "bills" in tables:
            existing = {c["name"] for c in inspector.get_columns("bills")}
            for col, ddl in BILL_COLUMNS.items():
                if col not in existing:
                    conn.execute(text(f"ALTER TABLE bills ADD COLUMN {col} {_adapt_ddl(ddl)}"))
            conn.execute(
                text(
                    "UPDATE bills SET paid_at = created_at WHERE paid_at IS NULL AND order_id IN "
                    "(SELECT id FROM orders WHERE status = 'paid')"
                )
            )
        if "menu_items" in tables:
            existing = {c["name"] for c in inspector.get_columns("menu_items")}
            if "subcategory_id" not in existing:
                conn.execute(text("ALTER TABLE menu_items ADD COLUMN subcategory_id INTEGER"))
        if "attendance" in tables:
            _ensure_unique_index(conn, inspector, "attendance", "uq_attendance_employee_day", ("employee_id", "work_date"))
        if "payslips" in tables:
            _ensure_unique_index(conn, inspector, "payslips", "uq_payslip_employee_period", ("employee_id", "period"))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
