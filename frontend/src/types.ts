export type Settings = {
  restaurant_name: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  tax_percent: number;
  service_percent: number;
  frontend_url: string;
  hours: string;
  whatsapp: string;
  email: string;
  delivery_enabled: boolean;
  delivery_min_order: number;
  delivery_fee: number;
  delivery_areas: string;
  party_enabled: boolean;
  party_min_guests: number;
  party_lead_hours: number;
  logo_url: string;
  short_name: string;
  brand_line: string;
  coin_spend_rupees: number;
  coin_value_rupees: number;
};

export type Offer = {
  id: number;
  title: string;
  description: string;
  badge: string;
  code: string;
  discount_percent: number;
  discount_amount: number;
  min_order: number;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean;
  applies_to: string;
  waives_delivery: boolean;
};

export type Table = {
  id: number;
  number: string;
  name: string;
  seats: number;
  zone: string;
  qr_token: string;
  status: string;
  qr_url: string;
};

export type MenuItem = {
  id: number;
  category_id: number;
  subcategory_id: number | null;
  name: string;
  description: string;
  price: number;
  is_veg: boolean;
  spice_level: number;
  is_available: boolean;
  image_url: string;
  code: string;
};

export type Subcategory = {
  id: number;
  category_id: number;
  name: string;
  sort_order: number;
  items: MenuItem[];
};

export type Category = {
  id: number;
  name: string;
  sort_order: number;
  subcategories: Subcategory[];
  items: MenuItem[];
};

export type OrderItem = {
  id: number;
  menu_item_id: number | null;
  name: string;
  quantity: number;
  unit_price: number;
  notes: string;
  status: string;
};

export type Order = {
  id: number;
  table_id: number | null;
  status: string;
  guest_name: string;
  notes: string;
  created_at: string;
  items: OrderItem[];
  table_number: string | null;
  order_type: string;
  phone: string;
  address: string;
  guest_count: number;
  scheduled_for: string | null;
  offer_code: string;
  discount: number;
  delivery_fee: number;
  user_id?: number | null;
  coins_used?: number;
  guest_coins?: number | null;
};

export type Bill = {
  id: number;
  order_id: number;
  subtotal: number;
  tax: number;
  service: number;
  discount: number;
  total: number;
  payment_method: string;
  printed_at: string | null;
  created_at: string;
  order?: Order;
  coins_used?: number;
  coins_earned?: number;
};

export type Booking = {
  id: number;
  table_id: number | null;
  guest_name: string;
  phone: string;
  party_size: number;
  booked_for: string;
  notes: string;
  status: string;
  created_at: string;
  table_number: string | null;
};

export type WaiterCall = {
  id: number;
  table_id: number;
  message: string;
  status: string;
  created_at: string;
  table_number: string | null;
};

export type CartLine = {
  menu_item_id: number;
  name: string;
  price: number;
  quantity: number;
  notes: string;
  code: string;
};

export type LudoColor = "red" | "green" | "yellow" | "blue";

export type LudoState = {
  status: "lobby" | "playing" | "finished";
  seats: Record<LudoColor, string | null>;
  tokens: Record<LudoColor, number[]>;
  turn: LudoColor;
  dice: number | null;
  last: number | null;
  sixes: number;
  can_move: number[];
  winner: string | null;
  log: string[];
};

export type SnakesState = {
  status: "lobby" | "playing" | "finished";
  pawns: { name: string; pos: number; color: string }[];
  turn: number;
  dice: number | null;
  winner: string | null;
  landed?: number | null;
  log: string[];
};

export type TttState = {
  board: string[];
  x: string | null;
  o: string | null;
  turn: "x" | "o";
  winner: string | null;
};

export type CricketState = {
  status: "lobby" | "playing" | "finished";
  a: string | null;
  b: string | null;
  batsman: "a" | "b";
  innings: number;
  scores: { a: number; b: number };
  picks: { a: number | null; b: number | null };
  ready?: { a: boolean; b: boolean };
  target: number | null;
  winner: string | null;
  last: { a: number; b: number } | null;
  log: string[];
};

export type GameRoom = {
  players: string[];
  spin: { names: string[]; result: string | null; angle: number };
  trivia: {
    question: string;
    options: string[];
    answer: number;
    revealed: boolean;
    scores: Record<string, number>;
    answered: Record<string, number>;
  };
  rather: { left: string; right: string; votes: { left: string[]; right: string[] } };
  wheel: {
    result: { label: string; kind: string; value: number | string; by: string; index: number } | null;
    angle: number;
    history: { label: string; by: string }[];
  };
  ludo: LudoState;
  snakes: SnakesState;
  ttt: TttState;
  cricket: CricketState;
  table?: string;
  table_name?: string;
};

export type SalaryGrade = {
  id: number;
  title: string;
  department: string;
  basic: number;
  hra_percent: number;
  da_percent: number;
  special_allowance: number;
  meal_allowance: number;
  pf_percent: number;
  esi_percent: number;
  pt_amount: number;
  ot_rate_per_hour: number;
  notes: string;
};

export type Employee = {
  id: number;
  code: string;
  name: string;
  phone: string;
  email: string;
  grade_id: number;
  join_date: string;
  status: string;
  shift: string;
  basic_override: number | null;
  bank_name: string;
  account_no: string;
  ifsc: string;
  notes: string;
  grade_title: string;
  department: string;
  monthly_ctc: number;
};

export type Attendance = {
  id: number;
  employee_id: number;
  work_date: string;
  status: string;
  in_time: string;
  out_time: string;
  ot_hours: number;
  note: string;
  employee_name: string;
  employee_code: string;
};

export type Payslip = {
  id: number;
  employee_id: number;
  period: string;
  grade_title: string;
  employee_name: string;
  employee_code: string;
  working_days: number;
  payable_days: number;
  present_days: number;
  ot_hours: number;
  basic: number;
  hra: number;
  da: number;
  special: number;
  meal: number;
  ot_pay: number;
  gross: number;
  pf: number;
  esi: number;
  pt: number;
  other_deduction: number;
  net: number;
  status: string;
  paid_via: string;
  paid_on: string | null;
  created_at: string;
};

export type PayrollSummary = {
  period: string;
  headcount: number;
  gross: number;
  deductions: number;
  net: number;
  slips: Payslip[];
};

export type Expense = {
  id: number;
  work_date: string;
  category: string;
  description: string;
  amount: number;
  paid_via: string;
  note: string;
  created_at: string;
};

export type SaleLine = {
  bill_id: number;
  order_id: number;
  guest_name: string;
  order_type: string;
  payment_method: string;
  total: number;
  tax: number;
  table_number: string | null;
};

export type DailyBooks = {
  date: string;
  sales: number;
  tax: number;
  bills: number;
  outstanding: number;
  expenses: number;
  expense_count: number;
  profit: number;
  by_method: Record<string, number>;
  by_type: Record<string, number>;
  by_category: Record<string, number>;
  expenses_list: Expense[];
  sales_list: SaleLine[];
};

export type BooksRange = {
  from_date: string;
  to_date: string;
  sales: number;
  tax: number;
  bills: number;
  outstanding: number;
  expenses: number;
  expense_count: number;
  profit: number;
  days: DailyBooks[];
};

export type User = {
  id: number;
  name: string;
  email: string;
  phone: string;
  address: string;
  role: "guest" | "admin" | string;
  coins: number;
};

export type CoinTxn = {
  id: number;
  order_id: number | null;
  bill_id: number | null;
  kind: string;
  coins: number;
  rupees: number;
  note: string;
  created_at: string;
};

export type AuthSession = {
  token: string;
  user: User;
};
