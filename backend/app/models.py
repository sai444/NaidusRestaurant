from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class Settings(Base):
    __tablename__ = "settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    restaurant_name: Mapped[str] = mapped_column(String(120), default="Naidu's Restaurant")
    tagline: Mapped[str] = mapped_column(String(200), default="Andhra flavours, served with heart")
    address: Mapped[str] = mapped_column(String(255), default="12 MG Road, Hyderabad")
    phone: Mapped[str] = mapped_column(String(40), default="+91 98765 43210")
    gstin: Mapped[str] = mapped_column(String(40), default="36AABCN1234F1Z5")
    tax_percent: Mapped[float] = mapped_column(Float, default=5.0)
    service_percent: Mapped[float] = mapped_column(Float, default=0.0)
    frontend_url: Mapped[str] = mapped_column(String(200), default="http://localhost:5180")
    staff_pin: Mapped[str] = mapped_column(String(20), default="1234")
    hours: Mapped[str] = mapped_column(String(200), default="11:30 AM – 11:00 PM · Daily")
    whatsapp: Mapped[str] = mapped_column(String(40), default="+91 98765 43210")
    email: Mapped[str] = mapped_column(String(120), default="hello@naidus.local")
    delivery_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    delivery_min_order: Mapped[float] = mapped_column(Float, default=299)
    delivery_fee: Mapped[float] = mapped_column(Float, default=40)
    delivery_areas: Mapped[str] = mapped_column(
        String(400), default="Banjara Hills, Jubilee Hills, Gachibowli, Madhapur, Somajiguda"
    )
    party_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    party_min_guests: Mapped[int] = mapped_column(Integer, default=15)
    party_lead_hours: Mapped[int] = mapped_column(Integer, default=24)
    logo_url: Mapped[str] = mapped_column(String(400), default="")
    short_name: Mapped[str] = mapped_column(String(80), default="Naidu's")
    brand_line: Mapped[str] = mapped_column(String(80), default="EST. NAGARI")
    coin_spend_rupees: Mapped[int] = mapped_column(Integer, default=100)
    coin_value_rupees: Mapped[int] = mapped_column(Integer, default=1)


class DiningTable(Base):
    __tablename__ = "tables"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    number: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80), default="")
    seats: Mapped[int] = mapped_column(Integer, default=4)
    zone: Mapped[str] = mapped_column(String(40), default="Hall")
    qr_token: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    status: Mapped[str] = mapped_column(String(20), default="available")
    # available | occupied | reserved | billing

    orders: Mapped[list["Order"]] = relationship(back_populates="table")
    bookings: Mapped[list["Booking"]] = relationship(back_populates="table")


class MenuCategory(Base):
    __tablename__ = "menu_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    subcategories: Mapped[list["MenuSubcategory"]] = relationship(
        back_populates="category", cascade="all, delete-orphan"
    )
    items: Mapped[list["MenuItem"]] = relationship(back_populates="category")


class MenuSubcategory(Base):
    __tablename__ = "menu_subcategories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("menu_categories.id"))
    name: Mapped[str] = mapped_column(String(80))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    category: Mapped["MenuCategory"] = relationship(back_populates="subcategories")
    items: Mapped[list["MenuItem"]] = relationship(back_populates="subcategory")


class MenuItem(Base):
    __tablename__ = "menu_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("menu_categories.id"))
    subcategory_id: Mapped[int | None] = mapped_column(ForeignKey("menu_subcategories.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    price: Mapped[float] = mapped_column(Float)
    is_veg: Mapped[bool] = mapped_column(Boolean, default=True)
    spice_level: Mapped[int] = mapped_column(Integer, default=1)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    image_url: Mapped[str] = mapped_column(String(400), default="")
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)

    category: Mapped["MenuCategory"] = relationship(back_populates="items")
    subcategory: Mapped["MenuSubcategory | None"] = relationship(back_populates="items")


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    table_id: Mapped[int | None] = mapped_column(ForeignKey("tables.id"), nullable=True)
    guest_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(40))
    party_size: Mapped[int] = mapped_column(Integer, default=2)
    booked_for: Mapped[datetime] = mapped_column(DateTime)
    notes: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(20), default="pending")
    # pending | confirmed | seated | cancelled | completed
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    table: Mapped["DiningTable | None"] = relationship(back_populates="bookings")
    user: Mapped["User | None"] = relationship(back_populates="bookings")


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    table_id: Mapped[int | None] = mapped_column(ForeignKey("tables.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="open")
    # open | pending | sent | preparing | served | out | billed | paid | cancelled | completed
    guest_name: Mapped[str] = mapped_column(String(120), default="Guest")
    notes: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    order_type: Mapped[str] = mapped_column(String(20), default="dine_in")
    # dine_in | delivery | party
    phone: Mapped[str] = mapped_column(String(40), default="")
    address: Mapped[str] = mapped_column(Text, default="")
    guest_count: Mapped[int] = mapped_column(Integer, default=0)
    scheduled_for: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    offer_code: Mapped[str] = mapped_column(String(40), default="")
    discount: Mapped[float] = mapped_column(Float, default=0)
    delivery_fee: Mapped[float] = mapped_column(Float, default=0)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    coins_used: Mapped[int] = mapped_column(Integer, default=0)

    table: Mapped["DiningTable | None"] = relationship(back_populates="orders")
    user: Mapped["User | None"] = relationship(back_populates="orders")
    items: Mapped[list["OrderItem"]] = relationship(back_populates="order", cascade="all, delete-orphan")
    bill: Mapped["Bill | None"] = relationship(back_populates="order", uselist=False)


class Offer(Base):
    __tablename__ = "offers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    badge: Mapped[str] = mapped_column(String(40), default="")
    code: Mapped[str] = mapped_column(String(40), default="")
    discount_percent: Mapped[float] = mapped_column(Float, default=0)
    discount_amount: Mapped[float] = mapped_column(Float, default=0)
    min_order: Mapped[float] = mapped_column(Float, default=0)
    valid_from: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    valid_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    applies_to: Mapped[str] = mapped_column(String(20), default="all")
    # all | dine_in | delivery | party
    waives_delivery: Mapped[bool] = mapped_column(Boolean, default=False)


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    menu_item_id: Mapped[int | None] = mapped_column(ForeignKey("menu_items.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(120))
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    unit_price: Mapped[float] = mapped_column(Float)
    notes: Mapped[str] = mapped_column(String(200), default="")
    status: Mapped[str] = mapped_column(String(20), default="queued")
    # queued | cooking | ready | served

    order: Mapped["Order"] = relationship(back_populates="items")


class Bill(Base):
    __tablename__ = "bills"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), unique=True)
    subtotal: Mapped[float] = mapped_column(Float)
    tax: Mapped[float] = mapped_column(Float)
    service: Mapped[float] = mapped_column(Float, default=0)
    discount: Mapped[float] = mapped_column(Float, default=0)
    total: Mapped[float] = mapped_column(Float)
    payment_method: Mapped[str] = mapped_column(String(40), default="cash")
    printed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    order: Mapped["Order"] = relationship(back_populates="bill")


class WaiterCall(Base):
    __tablename__ = "waiter_calls"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    table_id: Mapped[int] = mapped_column(ForeignKey("tables.id"))
    message: Mapped[str] = mapped_column(String(200), default="Please come to the table")
    status: Mapped[str] = mapped_column(String(20), default="open")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class SalaryGrade(Base):
    __tablename__ = "salary_grades"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(80), unique=True)
    department: Mapped[str] = mapped_column(String(40), default="Floor")
    basic: Mapped[float] = mapped_column(Float)
    hra_percent: Mapped[float] = mapped_column(Float, default=40.0)
    da_percent: Mapped[float] = mapped_column(Float, default=10.0)
    special_allowance: Mapped[float] = mapped_column(Float, default=0)
    meal_allowance: Mapped[float] = mapped_column(Float, default=1500)
    pf_percent: Mapped[float] = mapped_column(Float, default=12.0)
    esi_percent: Mapped[float] = mapped_column(Float, default=0.75)
    pt_amount: Mapped[float] = mapped_column(Float, default=200)
    ot_rate_per_hour: Mapped[float] = mapped_column(Float, default=80)
    notes: Mapped[str] = mapped_column(Text, default="")

    employees: Mapped[list["Employee"]] = relationship(back_populates="grade")


class Employee(Base):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(40), default="")
    email: Mapped[str] = mapped_column(String(120), default="")
    grade_id: Mapped[int] = mapped_column(ForeignKey("salary_grades.id"))
    join_date: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    status: Mapped[str] = mapped_column(String(20), default="active")
    # active | on_leave | exited
    shift: Mapped[str] = mapped_column(String(20), default="morning")
    basic_override: Mapped[float | None] = mapped_column(Float, nullable=True)
    bank_name: Mapped[str] = mapped_column(String(80), default="")
    account_no: Mapped[str] = mapped_column(String(40), default="")
    ifsc: Mapped[str] = mapped_column(String(20), default="")
    notes: Mapped[str] = mapped_column(Text, default="")

    grade: Mapped["SalaryGrade"] = relationship(back_populates="employees")
    attendance: Mapped[list["Attendance"]] = relationship(back_populates="employee", cascade="all, delete-orphan")
    payslips: Mapped[list["Payslip"]] = relationship(back_populates="employee", cascade="all, delete-orphan")


class Attendance(Base):
    __tablename__ = "attendance"
    __table_args__ = (UniqueConstraint("employee_id", "work_date", name="uq_attendance_employee_day"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"))
    work_date: Mapped[str] = mapped_column(String(10), index=True)  # YYYY-MM-DD
    status: Mapped[str] = mapped_column(String(20), default="present")
    # present | absent | half | leave | weekoff
    in_time: Mapped[str] = mapped_column(String(10), default="")
    out_time: Mapped[str] = mapped_column(String(10), default="")
    ot_hours: Mapped[float] = mapped_column(Float, default=0)
    note: Mapped[str] = mapped_column(String(200), default="")

    employee: Mapped["Employee"] = relationship(back_populates="attendance")


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    phone: Mapped[str] = mapped_column(String(40), default="")
    address: Mapped[str] = mapped_column(Text, default="")
    password_hash: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20), default="guest")
    # guest | admin
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    coins: Mapped[int] = mapped_column(Integer, default=0)

    sessions: Mapped[list["AuthSession"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    orders: Mapped[list["Order"]] = relationship(back_populates="user")
    bookings: Mapped[list["Booking"]] = relationship(back_populates="user")
    coin_txns: Mapped[list["CoinTxn"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class CoinTxn(Base):
    __tablename__ = "coin_txns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    order_id: Mapped[int | None] = mapped_column(ForeignKey("orders.id"), nullable=True)
    bill_id: Mapped[int | None] = mapped_column(ForeignKey("bills.id"), nullable=True)
    kind: Mapped[str] = mapped_column(String(20), default="earn")
    # earn | redeem | refund
    coins: Mapped[int] = mapped_column(Integer, default=0)
    rupees: Mapped[float] = mapped_column(Float, default=0)
    note: Mapped[str] = mapped_column(String(200), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="coin_txns")


class AuthSession(Base):
    __tablename__ = "auth_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    token: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="sessions")


class Payslip(Base):
    __tablename__ = "payslips"
    __table_args__ = (UniqueConstraint("employee_id", "period", name="uq_payslip_employee_period"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"))
    period: Mapped[str] = mapped_column(String(7), index=True)  # YYYY-MM
    grade_title: Mapped[str] = mapped_column(String(80), default="")
    employee_name: Mapped[str] = mapped_column(String(120), default="")
    employee_code: Mapped[str] = mapped_column(String(20), default="")
    working_days: Mapped[float] = mapped_column(Float, default=30)
    payable_days: Mapped[float] = mapped_column(Float, default=30)
    present_days: Mapped[float] = mapped_column(Float, default=0)
    ot_hours: Mapped[float] = mapped_column(Float, default=0)
    basic: Mapped[float] = mapped_column(Float, default=0)
    hra: Mapped[float] = mapped_column(Float, default=0)
    da: Mapped[float] = mapped_column(Float, default=0)
    special: Mapped[float] = mapped_column(Float, default=0)
    meal: Mapped[float] = mapped_column(Float, default=0)
    ot_pay: Mapped[float] = mapped_column(Float, default=0)
    gross: Mapped[float] = mapped_column(Float, default=0)
    pf: Mapped[float] = mapped_column(Float, default=0)
    esi: Mapped[float] = mapped_column(Float, default=0)
    pt: Mapped[float] = mapped_column(Float, default=0)
    other_deduction: Mapped[float] = mapped_column(Float, default=0)
    net: Mapped[float] = mapped_column(Float, default=0)
    status: Mapped[str] = mapped_column(String(20), default="processed")
    # processed | paid
    paid_via: Mapped[str] = mapped_column(String(40), default="bank")
    paid_on: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    employee: Mapped["Employee"] = relationship(back_populates="payslips")


class Expense(Base):
    __tablename__ = "expenses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    work_date: Mapped[str] = mapped_column(String(10), index=True)  # YYYY-MM-DD
    category: Mapped[str] = mapped_column(String(40), default="other")
    # produce | grocery | meat | dairy | gas | utilities | rent | wages | packaging | maintenance | transport | other
    description: Mapped[str] = mapped_column(String(200), default="")
    amount: Mapped[float] = mapped_column(Float)
    paid_via: Mapped[str] = mapped_column(String(40), default="cash")
    note: Mapped[str] = mapped_column(String(200), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
