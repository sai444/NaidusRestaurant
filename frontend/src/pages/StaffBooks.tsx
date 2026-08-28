import { FormEvent, useEffect, useMemo, useState } from "react";
import { Banknote, ChevronLeft, ChevronRight, Receipt, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { api, rupee } from "../api";
import type { BooksRange, DailyBooks, Expense } from "../types";

type View = "daily" | "weekly";

const CATEGORIES: [string, string][] = [
  ["produce", "Produce"],
  ["grocery", "Grocery"],
  ["meat", "Meat & seafood"],
  ["dairy", "Dairy"],
  ["gas", "Gas / fuel"],
  ["utilities", "Utilities"],
  ["rent", "Rent"],
  ["wages", "Daily wages"],
  ["packaging", "Packaging"],
  ["maintenance", "Maintenance"],
  ["transport", "Transport"],
  ["other", "Other"],
];

const METHODS = ["cash", "upi", "card", "bank"] as const;
const TYPE_LABEL: Record<string, string> = { dine_in: "Dine-in", delivery: "Delivery", party: "Party" };

function catLabel(key: string) {
  return CATEGORIES.find(([k]) => k === key)?.[1] || key;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function localISO(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(iso: string, n: number) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return localISO(d);
}

function startOfWeek(iso: string) {
  const d = parseISO(iso);
  const offset = d.getDay() === 0 ? -6 : 1 - d.getDay();
  d.setDate(d.getDate() + offset);
  return localISO(d);
}

function fmtDay(iso: string, mode: "short" | "long" | "chip" = "short") {
  const d = parseISO(iso);
  if (mode === "long") {
    return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short", year: "numeric" });
  }
  if (mode === "chip") {
    return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
  }
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

const blankExpense = (work_date: string): Omit<Expense, "id" | "created_at"> => ({
  work_date,
  category: "produce",
  description: "",
  amount: 0,
  paid_via: "cash",
  note: "",
});

export default function StaffBooks() {
  const [day, setDay] = useState(localISO());
  const [view, setView] = useState<View>("daily");
  const [books, setBooks] = useState<DailyBooks | null>(null);
  const [range, setRange] = useState<BooksRange | null>(null);
  const [form, setForm] = useState(blankExpense(localISO()));
  const [editing, setEditing] = useState<number | null>(null);
  const [err, setErr] = useState("");

  const weekDays = useMemo(() => {
    const start = startOfWeek(day);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [day]);

  const load = async () => {
    setErr("");
    try {
      if (view === "daily") {
        setBooks(await api.dailyBooks(day));
      } else {
        setRange(await api.booksRange(weekDays[0], weekDays[6]));
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not load books");
    }
  };

  useEffect(() => {
    setForm((f) => (editing ? f : { ...f, work_date: day }));
    load();
  }, [day, view, weekDays[0], weekDays[6]]);

  async function saveExpense(e: FormEvent) {
    e.preventDefault();
    setErr("");
    if (!form.description.trim() || form.amount <= 0) {
      setErr("Add a description and an amount.");
      return;
    }
    try {
      if (editing) await api.patchExpense(editing, form);
      else await api.addExpense({ ...form, work_date: form.work_date || day });
      setForm(blankExpense(day));
      setEditing(null);
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not save expense");
    }
  }

  async function removeExpense(id: number) {
    await api.deleteExpense(id);
    if (editing === id) {
      setEditing(null);
      setForm(blankExpense(day));
    }
    load();
  }

  const totals = (view === "weekly" ? range : books) || {
    sales: 0,
    tax: 0,
    bills: 0,
    outstanding: 0,
    expenses: 0,
    expense_count: 0,
    profit: 0,
    by_method: {},
    by_type: {},
    by_category: {},
    expenses_list: [],
    sales_list: [],
  };
  const week = range?.days || [];

  const kpis = [
    { label: "Sales", value: rupee(totals.sales), hint: `${totals.bills} paid bill${totals.bills === 1 ? "" : "s"}`, icon: Banknote, tone: "bg-[#1c1410] text-[#f6efe4]" },
    { label: "Expenses", value: rupee(totals.expenses), hint: `${totals.expense_count} logged`, icon: Receipt, tone: "bg-white" },
    {
      label: "Profit",
      value: rupee(totals.profit),
      hint: totals.profit >= 0 ? "sales − expenses" : "loss for this period",
      icon: totals.profit >= 0 ? TrendingUp : TrendingDown,
      tone: totals.profit >= 0 ? "bg-[#2f5d3a] text-white" : "bg-[#8b2e1f] text-white",
    },
    { label: "Outstanding", value: rupee(totals.outstanding), hint: "billed, not paid", icon: Wallet, tone: "bg-white" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Daily books</h1>
          <p className="text-sm opacity-60">
            {view === "daily" ? fmtDay(day, "long") : `${fmtDay(weekDays[0])} – ${fmtDay(weekDays[6])}`} · sales from paid bills, expenses you log, profit is the difference.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-white p-1">
            {(["daily", "weekly"] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`rounded-full px-4 py-1.5 text-sm capitalize ${view === v ? "bg-[#8b2e1f] text-white" : ""}`}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-full bg-white px-1 py-1">
            <button
              className="rounded-full p-1.5 hover:bg-black/5"
              onClick={() => setDay(addDays(day, view === "weekly" ? -7 : -1))}
              aria-label="Previous"
            >
              <ChevronLeft size={16} />
            </button>
            {view === "daily" ? (
              <input type="date" className="bg-transparent px-1 text-sm" value={day} onChange={(e) => setDay(e.target.value)} />
            ) : (
              <span className="min-w-[9.5rem] text-center text-sm">
                {fmtDay(weekDays[0], "chip")} – {fmtDay(weekDays[6], "chip")}
              </span>
            )}
            <button
              className="rounded-full p-1.5 hover:bg-black/5"
              onClick={() => setDay(addDays(day, view === "weekly" ? 7 : 1))}
              aria-label="Next"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <button onClick={() => setDay(localISO())} className="rounded-full bg-white px-3 py-1.5 text-sm">
            Today
          </button>
        </div>
      </div>

      {err && <p className="rounded-2xl bg-[#8b2e1f]/10 px-4 py-2 text-sm text-[#8b2e1f]">{err}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className={`rounded-3xl p-4 ${k.tone}`}>
            <div className="flex items-center justify-between text-xs tracking-wide opacity-60">
              <span className="uppercase">{k.label}</span>
              <k.icon size={16} />
            </div>
            <p className="font-display mt-2 text-3xl">{k.value}</p>
            <p className="mt-1 text-xs opacity-60">{k.hint}</p>
          </div>
        ))}
      </div>

      {view === "daily" && totals.tax > 0 && (
        <p className="text-sm opacity-55">GST collected in sales: {rupee(totals.tax)}. Profit is collections minus recorded expenses.</p>
      )}

      {view === "weekly" && (
        <section className="overflow-x-auto rounded-3xl bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-black/5 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Day</th>
                <th>Sales</th>
                <th>Bills</th>
                <th>Expenses</th>
                <th>Profit</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {week.map((d) => (
                <tr key={d.date} className={`border-t border-black/5 ${d.date === day ? "bg-[#c9a227]/10" : ""}`}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{fmtDay(d.date)}</p>
                    {d.outstanding > 0 && <p className="text-xs opacity-50">{rupee(d.outstanding)} outstanding</p>}
                  </td>
                  <td>{rupee(d.sales)}</td>
                  <td>{d.bills}</td>
                  <td>{rupee(d.expenses)}</td>
                  <td className={d.profit >= 0 ? "text-[#2f5d3a]" : "text-[#8b2e1f]"}>{rupee(d.profit)}</td>
                  <td>
                    <button
                      className="text-xs underline"
                      onClick={() => {
                        setDay(d.date);
                        setView("daily");
                      }}
                    >
                      Open day
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {view === "daily" && (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              ["By service", totals.by_type, TYPE_LABEL],
              ["By payment", totals.by_method, undefined],
              ["Expenses by category", totals.by_category, Object.fromEntries(CATEGORIES)],
            ].map(([title, bag, labels]) => {
              const entries = Object.entries(bag as Record<string, number>);
              return (
                <section key={String(title)} className="rounded-3xl bg-white p-4">
                  <p className="text-xs uppercase tracking-widest opacity-50">{String(title)}</p>
                  {entries.length === 0 && <p className="mt-3 text-sm opacity-50">Nothing yet.</p>}
                  <ul className="mt-2 space-y-1.5">
                    {entries.map(([key, amount]) => (
                      <li key={key} className="flex justify-between text-sm">
                        <span className="capitalize">{(labels as Record<string, string> | undefined)?.[key] || key}</span>
                        <span className="font-medium">{rupee(amount)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <div className="space-y-6">
              <section className="overflow-hidden rounded-3xl bg-white">
                <div className="px-4 py-3 text-sm uppercase tracking-widest opacity-50">Expenses {fmtDay(day)}</div>
                {totals.expenses_list.map((x) => (
                  <div key={x.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 px-4 py-3">
                    <div>
                      <p className="font-medium">{x.description}</p>
                      <p className="text-xs opacity-50">
                        {catLabel(x.category)} · {x.paid_via}
                        {x.note ? ` · ${x.note}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-display text-xl">{rupee(x.amount)}</span>
                      <button
                        className="text-xs underline"
                        onClick={() => {
                          setEditing(x.id);
                          setForm({
                            work_date: x.work_date,
                            category: x.category,
                            description: x.description,
                            amount: x.amount,
                            paid_via: x.paid_via,
                            note: x.note,
                          });
                        }}
                      >
                        Edit
                      </button>
                      <button className="text-xs text-[#8b2e1f] underline" onClick={() => removeExpense(x.id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
                {!totals.expenses_list.length && (
                  <p className="px-4 py-6 text-sm opacity-50">No expenses logged. Add vegetables, gas, wages, or anything spent today.</p>
                )}
              </section>

              <section className="overflow-hidden rounded-3xl bg-white">
                <div className="px-4 py-3 text-sm uppercase tracking-widest opacity-50">Paid bills</div>
                {totals.sales_list.map((s) => (
                  <div key={s.bill_id} className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 px-4 py-3">
                    <div>
                      <p className="font-medium">
                        #{s.order_id} · {s.guest_name}
                        {s.table_number ? ` · T ${s.table_number}` : ""}
                      </p>
                      <p className="text-xs opacity-50">
                        {TYPE_LABEL[s.order_type] || s.order_type} · {s.payment_method}
                        {s.tax ? ` · GST ${rupee(s.tax)}` : ""}
                      </p>
                    </div>
                    <span className="font-display text-xl">{rupee(s.total)}</span>
                  </div>
                ))}
                {!totals.sales_list.length && <p className="px-4 py-6 text-sm opacity-50">No paid bills on this day yet. Mark a POS or delivery ticket paid to count it here.</p>}
              </section>
            </div>

            <form onSubmit={saveExpense} className="h-fit rounded-3xl bg-white p-5">
              <h2 className="font-display text-xl">{editing ? "Edit expense" : "Add expense"}</h2>
              <label className="mt-3 grid text-xs">
                Date
                <input
                  type="date"
                  className="rounded-xl border px-3 py-2 text-sm"
                  value={form.work_date}
                  onChange={(e) => setForm({ ...form, work_date: e.target.value })}
                />
              </label>
              <label className="mt-2 grid text-xs">
                Category
                <select
                  className="rounded-xl border px-3 py-2 text-sm"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {CATEGORIES.map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <input
                required
                placeholder="What was spent · tomatoes, gas cylinder…"
                className="mt-2 w-full rounded-xl border px-3 py-2"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
              <label className="mt-2 grid text-xs">
                Amount ₹
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="rounded-xl border px-3 py-2 text-sm"
                  value={form.amount || ""}
                  onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                />
              </label>
              <label className="mt-2 grid text-xs">
                Paid via
                <select
                  className="rounded-xl border px-3 py-2 text-sm"
                  value={form.paid_via}
                  onChange={(e) => setForm({ ...form, paid_via: e.target.value })}
                >
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              <input
                placeholder="Note (optional)"
                className="mt-2 w-full rounded-xl border px-3 py-2"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
              <button className="mt-3 w-full rounded-xl bg-[#1c1410] py-2 text-white">{editing ? "Save expense" : "Add to this day"}</button>
              {editing && (
                <button
                  type="button"
                  className="mt-2 w-full text-sm underline"
                  onClick={() => {
                    setEditing(null);
                    setForm(blankExpense(day));
                  }}
                >
                  Cancel edit
                </button>
              )}
            </form>
          </div>
        </>
      )}
    </div>
  );
}
