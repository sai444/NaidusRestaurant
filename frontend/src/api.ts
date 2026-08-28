import type {
  Attendance,
  AuthSession,
  Bill,
  Booking,
  BooksRange,
  Category,
  CoinTxn,
  DailyBooks,
  Employee,
  Expense,
  GameRoom,
  MenuItem,
  Subcategory,
  Offer,
  Order,
  OrderItem,
  PayrollSummary,
  Payslip,
  SalaryGrade,
  Settings,
  Table,
  User,
  WaiterCall,
} from "./types";

const json = async <T>(res: Response): Promise<T> => {
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    const detail = body.detail;
    throw new Error(typeof detail === "string" ? detail : Array.isArray(detail) ? detail[0]?.msg || "Request failed" : "Request failed");
  }
  return res.json();
};

function authHeaders(jsonBody = true): HeadersInit {
  const headers: Record<string, string> = {};
  if (jsonBody) headers["Content-Type"] = "application/json";
  const token = localStorage.getItem("naidus-token");
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export const api = {
  settings: () => fetch("/api/settings").then((r) => json<Settings>(r)),
  updateSettings: (body: Partial<Settings> & { staff_pin?: string }) =>
    fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Settings>(r)),
  uploadLogo: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return fetch("/api/settings/logo", { method: "POST", body }).then((r) => json<Settings>(r));
  },
  offers: (active?: boolean) =>
    fetch(active ? "/api/offers?active=true" : "/api/offers").then((r) => json<Offer[]>(r)),
  addOffer: (body: Partial<Offer> & { title: string }) =>
    fetch("/api/offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Offer>(r)),
  patchOffer: (id: number, body: Partial<Offer>) =>
    fetch(`/api/offers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Offer>(r)),
  deleteOffer: (id: number) => fetch(`/api/offers/${id}`, { method: "DELETE" }).then((r) => json(r)),
  signup: (body: { name: string; email: string; password: string; phone?: string; address?: string }) =>
    fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<AuthSession>(r)),
  authLogin: (email: string, password: string) =>
    fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }).then((r) => json<AuthSession>(r)),
  me: () => fetch("/api/auth/me", { headers: authHeaders(false) }).then((r) => json<User>(r)),
  updateMe: (body: Partial<User> & { password?: string }) =>
    fetch("/api/auth/me", {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify(body),
    }).then((r) => json<User>(r)),
  logoutAccount: () => fetch("/api/auth/logout", { method: "POST", headers: authHeaders(false) }).then((r) => json(r)),
  login: (pin: string) =>
    fetch("/api/staff/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    }).then((r) => json<{ ok: boolean }>(r)),
  tables: () => fetch("/api/tables").then((r) => json<Table[]>(r)),
  tableByToken: (token: string) => fetch(`/api/tables/token/${token}`).then((r) => json<Table>(r)),
  createTable: (body: Partial<Table> & { number: string }) =>
    fetch("/api/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Table>(r)),
  patchTable: (id: number, body: Partial<Table>) =>
    fetch(`/api/tables/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Table>(r)),
  deleteTable: (id: number) => fetch(`/api/tables/${id}`, { method: "DELETE" }).then((r) => json(r)),
  bulkTables: (body: { count: number; zone?: string; seats?: number; prefix?: string; start_number?: number }) =>
    fetch("/api/tables/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Table[]>(r)),
  regenerateTableQr: (id: number) =>
    fetch(`/api/tables/${id}/qr/regenerate`, { method: "POST" }).then((r) => json<Table>(r)),
  menu: () => fetch("/api/menu").then((r) => json<Category[]>(r)),
  itemByCode: (code: string) => fetch(`/api/menu/code/${code}`).then((r) => json<MenuItem>(r)),
  patchItem: (id: number, body: Partial<MenuItem>) =>
    fetch(`/api/menu/items/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<MenuItem>(r)),
  addItem: (body: Partial<MenuItem> & { category_id: number; name: string; price: number }) =>
    fetch("/api/menu/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<MenuItem>(r)),
  deleteItem: (id: number) => fetch(`/api/menu/items/${id}`, { method: "DELETE" }).then((r) => json(r)),
  uploadItemImage: (id: number, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return fetch(`/api/menu/items/${id}/image`, { method: "POST", body }).then((r) => json<MenuItem>(r));
  },
  addCategory: (name: string) =>
    fetch("/api/menu/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).then((r) => json<Category>(r)),
  patchCategory: (id: number, body: Partial<Category>) =>
    fetch(`/api/menu/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Category>(r)),
  deleteCategory: (id: number) => fetch(`/api/menu/categories/${id}`, { method: "DELETE" }).then((r) => json(r)),
  addSubcategory: (body: { category_id: number; name: string }) =>
    fetch("/api/menu/subcategories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Subcategory>(r)),
  patchSubcategory: (id: number, body: Partial<Subcategory>) =>
    fetch(`/api/menu/subcategories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Subcategory>(r)),
  deleteSubcategory: (id: number) => fetch(`/api/menu/subcategories/${id}`, { method: "DELETE" }).then((r) => json(r)),
  placeOrder: (token: string, body: object) =>
    fetch(`/api/tables/${token}/orders`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
    }).then((r) => json<Order>(r)),
  tableOrders: (token: string) => fetch(`/api/tables/${token}/orders`).then((r) => json<Order[]>(r)),
  orders: (opts?: { active?: boolean; kind?: string }) => {
    const q = new URLSearchParams();
    if (opts?.active === false) q.set("active", "false");
    if (opts?.kind) q.set("kind", opts.kind);
    const qs = q.toString();
    return fetch(`/api/orders${qs ? `?${qs}` : ""}`).then((r) => json<Order[]>(r));
  },
  placeDelivery: (body: object) =>
    fetch("/api/orders/delivery", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
    }).then((r) => json<Order>(r)),
  placeParty: (body: object) =>
    fetch("/api/orders/party", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
    }).then((r) => json<Order>(r)),
  order: (id: number) => fetch(`/api/orders/${id}`).then((r) => json<Order>(r)),
  myOrders: () => fetch("/api/auth/me/orders", { headers: authHeaders(false) }).then((r) => json<Order[]>(r)),
  myCoins: () => fetch("/api/auth/me/coins", { headers: authHeaders(false) }).then((r) => json<CoinTxn[]>(r)),
  applyCoins: (orderId: number, coins: number) =>
    fetch(`/api/orders/${orderId}/coins`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ coins }),
    }).then((r) => json<Order>(r)),
  myBookings: () => fetch("/api/auth/me/bookings", { headers: authHeaders(false) }).then((r) => json<Booking[]>(r)),
  updateOrder: (id: number, status: string) =>
    fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).then((r) => json<Order>(r)),
  updateItem: (id: number, status: string) =>
    fetch(`/api/order-items/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).then((r) => json<OrderItem>(r)),
  patchOrderItem: (id: number, body: { status?: string; quantity?: number }) =>
    fetch(`/api/order-items/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<OrderItem>(r)),
  deleteOrderItem: (id: number) => fetch(`/api/order-items/${id}`, { method: "DELETE" }).then((r) => json<Order>(r)),
  createBill: (orderId: number, discount = 0, payment_method = "cash", coins?: number) =>
    fetch(`/api/orders/${orderId}/bill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ discount, payment_method, ...(coins !== undefined ? { coins } : {}) }),
    }).then((r) => json<Bill>(r)),
  getBill: (orderId: number) => fetch(`/api/bills/${orderId}`).then((r) => json<Bill>(r)),
  printBill: (billId: number) =>
    fetch(`/api/bills/${billId}/print`, { method: "POST" }).then((r) => json<Bill>(r)),
  payBill: (billId: number, payment_method: string) =>
    fetch(`/api/bills/${billId}/pay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payment_method, discount: 0 }),
    }).then((r) => json<Bill>(r)),
  bookings: () => fetch("/api/bookings").then((r) => json<Booking[]>(r)),
  createBooking: (body: object) =>
    fetch("/api/bookings", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
    }).then((r) => json<Booking>(r)),
  checkins: (token: string, phone = "") =>
    fetch(`/api/tables/${token}/checkin?phone=${encodeURIComponent(phone)}`, { headers: authHeaders(false) }).then((r) =>
      json<Booking[]>(r),
    ),
  checkin: (token: string, body: { phone?: string; booking_id?: number }) =>
    fetch(`/api/tables/${token}/checkin`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
    }).then((r) => json<Booking>(r)),
  patchBooking: (id: number, body: object) =>
    fetch(`/api/bookings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Booking>(r)),
  callWaiter: (token: string, message: string) =>
    fetch(`/api/tables/${token}/call`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    }).then((r) => json<WaiterCall>(r)),
  calls: () => fetch("/api/calls").then((r) => json<WaiterCall[]>(r)),
  ackCall: (id: number) => fetch(`/api/calls/${id}/ack`, { method: "POST" }).then((r) => json(r)),
  game: (token: string) => fetch(`/api/games/${token}`).then((r) => json<GameRoom>(r)),
  play: (token: string, action: string, payload: object = {}) =>
    fetch(`/api/games/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    }).then((r) => json<GameRoom>(r)),
  grades: () => fetch("/api/hr/grades").then((r) => json<SalaryGrade[]>(r)),
  saveGrade: (body: Partial<SalaryGrade> & { title: string; basic: number }, id?: number) =>
    fetch(id ? `/api/hr/grades/${id}` : "/api/hr/grades", {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<SalaryGrade>(r)),
  employees: () => fetch("/api/hr/employees").then((r) => json<Employee[]>(r)),
  addEmployee: (body: object) =>
    fetch("/api/hr/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Employee>(r)),
  patchEmployee: (id: number, body: object) =>
    fetch(`/api/hr/employees/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Employee>(r)),
  attendance: (opts?: string | { work_date?: string; period?: string; from?: string; to?: string }) => {
    const q = new URLSearchParams();
    if (typeof opts === "string") q.set("work_date", opts);
    else if (opts) {
      if (opts.work_date) q.set("work_date", opts.work_date);
      if (opts.period) q.set("period", opts.period);
      if (opts.from) q.set("from_date", opts.from);
      if (opts.to) q.set("to_date", opts.to);
    }
    const qs = q.toString();
    return fetch(`/api/hr/attendance${qs ? `?${qs}` : ""}`).then((r) => json<Attendance[]>(r));
  },
  markAttendance: (body: object) =>
    fetch("/api/hr/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Attendance>(r)),
  generatePayroll: (period: string) =>
    fetch("/api/hr/payroll/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ period }),
    }).then((r) => json<PayrollSummary>(r)),
  payslips: (period?: string) =>
    fetch(`/api/hr/payslips${period ? `?period=${period}` : ""}`).then((r) => json<Payslip[]>(r)),
  payslip: (id: number) => fetch(`/api/hr/payslips/${id}`).then((r) => json<Payslip>(r)),
  paySlip: (id: number, paid_via = "bank") =>
    fetch(`/api/hr/payslips/${id}/pay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "paid", paid_via }),
    }).then((r) => json<Payslip>(r)),
  payAll: (period: string) =>
    fetch(`/api/hr/payslips/pay-all?period=${period}`, { method: "POST" }).then((r) => json(r)),
  expenses: (opts?: { work_date?: string; from?: string; to?: string }) => {
    const q = new URLSearchParams();
    if (opts?.work_date) q.set("work_date", opts.work_date);
    if (opts?.from) q.set("from_date", opts.from);
    if (opts?.to) q.set("to_date", opts.to);
    const qs = q.toString();
    return fetch(`/api/finance/expenses${qs ? `?${qs}` : ""}`).then((r) => json<Expense[]>(r));
  },
  addExpense: (body: Omit<Expense, "id" | "created_at">) =>
    fetch("/api/finance/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Expense>(r)),
  patchExpense: (id: number, body: Partial<Omit<Expense, "id" | "created_at">>) =>
    fetch(`/api/finance/expenses/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => json<Expense>(r)),
  deleteExpense: (id: number) => fetch(`/api/finance/expenses/${id}`, { method: "DELETE" }).then((r) => json(r)),
  dailyBooks: (work_date: string) =>
    fetch(`/api/finance/daily?work_date=${work_date}`).then((r) => json<DailyBooks>(r)),
  booksRange: (from: string, to: string) =>
    fetch(`/api/finance/range?from_date=${from}&to_date=${to}`).then((r) => json<BooksRange>(r)),
};

export function allMenuItems(menu: Category[]): MenuItem[] {
  return menu.flatMap((c) => [...(c.items || []), ...(c.subcategories || []).flatMap((s) => s.items || [])]);
}

export function rupee(n: number) {
  return `₹${n.toFixed(0)}`;
}

export function coinsFromBill(total: number, spendRupees = 100) {
  return Math.floor(Math.max(0, total) / Math.max(1, spendRupees));
}

export function coinOff(coins: number, valueRupees = 1) {
  return Math.max(0, coins) * Math.max(1, valueRupees);
}

export function connectStaffWs(onMessage: (data: unknown) => void) {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const ws = new WebSocket(`${proto}://${location.host}/ws/staff`);
  ws.onmessage = (e) => onMessage(JSON.parse(e.data));
  return ws;
}

export function connectTableWs(token: string, onMessage: (data: unknown) => void) {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const ws = new WebSocket(`${proto}://${location.host}/ws/table/${token}`);
  ws.onmessage = (e) => onMessage(JSON.parse(e.data));
  return ws;
}
