from datetime import datetime

from pydantic import BaseModel, Field


class SettingsOut(BaseModel):
    restaurant_name: str
    tagline: str
    address: str
    phone: str
    gstin: str
    tax_percent: float
    service_percent: float
    frontend_url: str
    hours: str = "11:30 AM – 11:00 PM · Daily"
    whatsapp: str = ""
    email: str = ""
    delivery_enabled: bool = True
    delivery_min_order: float = 299
    delivery_fee: float = 40
    delivery_areas: str = ""
    party_enabled: bool = True
    party_min_guests: int = 15
    party_lead_hours: int = 24
    logo_url: str = ""
    short_name: str = "Naidu's"
    brand_line: str = "EST. NAGARI"
    coin_spend_rupees: int = 100
    coin_value_rupees: int = 1

    model_config = {"from_attributes": True}


class SettingsUpdate(BaseModel):
    restaurant_name: str | None = None
    tagline: str | None = None
    address: str | None = None
    phone: str | None = None
    gstin: str | None = None
    tax_percent: float | None = None
    service_percent: float | None = None
    frontend_url: str | None = None
    staff_pin: str | None = None
    hours: str | None = None
    whatsapp: str | None = None
    email: str | None = None
    delivery_enabled: bool | None = None
    delivery_min_order: float | None = None
    delivery_fee: float | None = None
    delivery_areas: str | None = None
    party_enabled: bool | None = None
    party_min_guests: int | None = None
    party_lead_hours: int | None = None
    logo_url: str | None = None
    short_name: str | None = None
    brand_line: str | None = None
    coin_spend_rupees: int | None = None
    coin_value_rupees: int | None = None


class StaffLogin(BaseModel):
    pin: str


class SignupIn(BaseModel):
    name: str
    email: str
    password: str
    phone: str = ""
    address: str = ""


class LoginIn(BaseModel):
    email: str
    password: str


class UserUpdate(BaseModel):
    name: str | None = None
    phone: str | None = None
    address: str | None = None
    password: str | None = None


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    phone: str
    address: str
    role: str
    coins: int = 0

    model_config = {"from_attributes": True}


class CoinTxnOut(BaseModel):
    id: int
    order_id: int | None = None
    bill_id: int | None = None
    kind: str
    coins: int
    rupees: float
    note: str
    created_at: datetime

    model_config = {"from_attributes": True}


class CoinsApply(BaseModel):
    coins: int = 0


class AuthOut(BaseModel):
    token: str
    user: UserOut


class TableOut(BaseModel):
    id: int
    number: str
    name: str
    seats: int
    zone: str
    qr_token: str
    status: str
    qr_url: str = ""

    model_config = {"from_attributes": True}


class TableCreate(BaseModel):
    number: str
    name: str = ""
    seats: int = 4
    zone: str = "Hall"
    qr_token: str | None = None
    status: str = "available"


class TableUpdate(BaseModel):
    number: str | None = None
    name: str | None = None
    seats: int | None = None
    zone: str | None = None
    qr_token: str | None = None
    status: str | None = None


class TableBulkCreate(BaseModel):
    count: int
    zone: str = "Hall"
    seats: int = 4
    prefix: str = "T"
    start_number: int | None = None


class MenuItemOut(BaseModel):
    id: int
    category_id: int
    subcategory_id: int | None = None
    name: str
    description: str
    price: float
    is_veg: bool
    spice_level: int
    is_available: bool
    image_url: str
    code: str

    model_config = {"from_attributes": True}


class MenuItemCreate(BaseModel):
    category_id: int
    subcategory_id: int | None = None
    name: str
    description: str = ""
    price: float
    is_veg: bool = True
    spice_level: int = 1
    is_available: bool = True
    image_url: str = ""
    code: str | None = None


class MenuItemUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    price: float | None = None
    is_veg: bool | None = None
    spice_level: int | None = None
    is_available: bool | None = None
    image_url: str | None = None
    category_id: int | None = None
    subcategory_id: int | None = None
    code: str | None = None


class SubcategoryOut(BaseModel):
    id: int
    category_id: int
    name: str
    sort_order: int
    items: list[MenuItemOut] = []

    model_config = {"from_attributes": True}


class SubcategoryCreate(BaseModel):
    category_id: int
    name: str
    sort_order: int = 0


class SubcategoryUpdate(BaseModel):
    name: str | None = None
    sort_order: int | None = None
    category_id: int | None = None


class CategoryOut(BaseModel):
    id: int
    name: str
    sort_order: int
    subcategories: list[SubcategoryOut] = []
    items: list[MenuItemOut] = []

    model_config = {"from_attributes": True}


class CategoryCreate(BaseModel):
    name: str
    sort_order: int = 0


class CategoryUpdate(BaseModel):
    name: str | None = None
    sort_order: int | None = None


class CartLine(BaseModel):
    menu_item_id: int
    quantity: int = Field(ge=1, le=200)
    notes: str = ""


class OrderItemOut(BaseModel):
    id: int
    menu_item_id: int | None
    name: str
    quantity: int
    unit_price: float
    notes: str
    status: str

    model_config = {"from_attributes": True}


class OrderOut(BaseModel):
    id: int
    table_id: int | None
    status: str
    guest_name: str
    notes: str
    created_at: datetime
    items: list[OrderItemOut]
    table_number: str | None = None
    order_type: str = "dine_in"
    phone: str = ""
    address: str = ""
    guest_count: int = 0
    scheduled_for: datetime | None = None
    offer_code: str = ""
    discount: float = 0
    delivery_fee: float = 0
    user_id: int | None = None
    coins_used: int = 0
    guest_coins: int | None = None

    model_config = {"from_attributes": True}


class PlaceOrder(BaseModel):
    guest_name: str = "Guest"
    notes: str = ""
    items: list[CartLine]


class PlaceServiceOrder(BaseModel):
    guest_name: str
    phone: str
    address: str
    notes: str = ""
    items: list[CartLine]
    offer_code: str = ""
    guest_count: int = 0
    scheduled_for: datetime | None = None
    coins: int = 0


class ItemStatusUpdate(BaseModel):
    status: str | None = None
    quantity: int | None = Field(default=None, ge=1, le=200)


class OrderStatusUpdate(BaseModel):
    status: str


class BillOut(BaseModel):
    id: int
    order_id: int
    subtotal: float
    tax: float
    service: float
    discount: float
    total: float
    payment_method: str
    printed_at: datetime | None
    created_at: datetime
    order: OrderOut | None = None
    coins_used: int = 0
    coins_earned: int = 0

    model_config = {"from_attributes": True}


class CreateBill(BaseModel):
    discount: float = 0
    payment_method: str = "cash"
    coins: int | None = None


class BookingCreate(BaseModel):
    guest_name: str
    phone: str
    party_size: int = 2
    booked_for: datetime
    notes: str = ""
    table_id: int | None = None


class BookingOut(BaseModel):
    id: int
    table_id: int | None
    guest_name: str
    phone: str
    party_size: int
    booked_for: datetime
    notes: str
    status: str
    created_at: datetime
    table_number: str | None = None

    model_config = {"from_attributes": True}


class BookingStatusUpdate(BaseModel):
    status: str
    table_id: int | None = None


class CheckinIn(BaseModel):
    phone: str = ""
    booking_id: int | None = None


class WaiterCallCreate(BaseModel):
    message: str = "Please come to the table"


class WaiterCallOut(BaseModel):
    id: int
    table_id: int
    message: str
    status: str
    created_at: datetime
    table_number: str | None = None

    model_config = {"from_attributes": True}


class GameAction(BaseModel):
    action: str
    payload: dict = {}


class OfferOut(BaseModel):
    id: int
    title: str
    description: str
    badge: str
    code: str
    discount_percent: float
    discount_amount: float
    min_order: float
    valid_from: datetime | None
    valid_until: datetime | None
    is_active: bool
    applies_to: str
    waives_delivery: bool = False

    model_config = {"from_attributes": True}


class OfferIn(BaseModel):
    title: str
    description: str = ""
    badge: str = ""
    code: str = ""
    discount_percent: float = 0
    discount_amount: float = 0
    min_order: float = 0
    valid_from: datetime | None = None
    valid_until: datetime | None = None
    is_active: bool = True
    applies_to: str = "all"
    waives_delivery: bool = False


class OfferUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    badge: str | None = None
    code: str | None = None
    discount_percent: float | None = None
    discount_amount: float | None = None
    min_order: float | None = None
    valid_from: datetime | None = None
    valid_until: datetime | None = None
    is_active: bool | None = None
    applies_to: str | None = None
    waives_delivery: bool | None = None


class SalaryGradeIn(BaseModel):
    title: str
    department: str = "Floor"
    basic: float
    hra_percent: float = 40
    da_percent: float = 10
    special_allowance: float = 0
    meal_allowance: float = 1500
    pf_percent: float = 12
    esi_percent: float = 0.75
    pt_amount: float = 200
    ot_rate_per_hour: float = 80
    notes: str = ""


class SalaryGradeOut(SalaryGradeIn):
    id: int
    model_config = {"from_attributes": True}


class EmployeeIn(BaseModel):
    code: str
    name: str
    phone: str = ""
    email: str = ""
    grade_id: int
    join_date: datetime | None = None
    status: str = "active"
    shift: str = "morning"
    basic_override: float | None = None
    bank_name: str = ""
    account_no: str = ""
    ifsc: str = ""
    notes: str = ""


class EmployeeUpdate(BaseModel):
    name: str | None = None
    phone: str | None = None
    email: str | None = None
    grade_id: int | None = None
    status: str | None = None
    shift: str | None = None
    basic_override: float | None = None
    bank_name: str | None = None
    account_no: str | None = None
    ifsc: str | None = None
    notes: str | None = None


class EmployeeOut(BaseModel):
    id: int
    code: str
    name: str
    phone: str
    email: str
    grade_id: int
    join_date: datetime
    status: str
    shift: str
    basic_override: float | None
    bank_name: str
    account_no: str
    ifsc: str
    notes: str
    grade_title: str = ""
    department: str = ""
    monthly_ctc: float = 0

    model_config = {"from_attributes": True}


class AttendanceIn(BaseModel):
    employee_id: int
    work_date: str
    status: str = "present"
    in_time: str = ""
    out_time: str = ""
    ot_hours: float = 0
    note: str = ""


class AttendanceOut(AttendanceIn):
    id: int
    employee_name: str = ""
    employee_code: str = ""
    model_config = {"from_attributes": True}


class PayrollGenerate(BaseModel):
    period: str  # YYYY-MM
    other_deduction: float = 0


class PayslipStatus(BaseModel):
    status: str = "paid"
    paid_via: str = "bank"


class PayslipOut(BaseModel):
    id: int
    employee_id: int
    period: str
    grade_title: str
    employee_name: str
    employee_code: str
    working_days: float
    payable_days: float
    present_days: float
    ot_hours: float
    basic: float
    hra: float
    da: float
    special: float
    meal: float
    ot_pay: float
    gross: float
    pf: float
    esi: float
    pt: float
    other_deduction: float
    net: float
    status: str
    paid_via: str
    paid_on: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class PayrollSummary(BaseModel):
    period: str
    headcount: int
    gross: float
    deductions: float
    net: float
    slips: list[PayslipOut]


class ExpenseIn(BaseModel):
    work_date: str
    category: str = "other"
    description: str
    amount: float = Field(gt=0)
    paid_via: str = "cash"
    note: str = ""


class ExpenseUpdate(BaseModel):
    work_date: str | None = None
    category: str | None = None
    description: str | None = None
    amount: float | None = Field(default=None, gt=0)
    paid_via: str | None = None
    note: str | None = None


class ExpenseOut(BaseModel):
    id: int
    work_date: str
    category: str
    description: str
    amount: float
    paid_via: str
    note: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SaleLine(BaseModel):
    bill_id: int
    order_id: int
    guest_name: str
    order_type: str
    payment_method: str
    total: float
    tax: float
    table_number: str | None = None


class DailyBooks(BaseModel):
    date: str
    sales: float
    tax: float
    bills: int
    outstanding: float
    expenses: float
    expense_count: int
    profit: float
    by_method: dict[str, float] = {}
    by_type: dict[str, float] = {}
    by_category: dict[str, float] = {}
    expenses_list: list[ExpenseOut] = []
    sales_list: list[SaleLine] = []


class BooksRange(BaseModel):
    from_date: str
    to_date: str
    sales: float
    tax: float
    bills: int
    outstanding: float
    expenses: float
    expense_count: int
    profit: float
    days: list[DailyBooks]
