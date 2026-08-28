import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { api, allMenuItems, rupee } from "../api";
import type { Category, Order, OrderItem, Table } from "../types";

export default function StaffPOS() {
  const { tableId } = useParams();
  const nav = useNavigate();
  const [tables, setTables] = useState<Table[]>([]);
  const [menu, setMenu] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [discount, setDiscount] = useState(0);
  const [pay, setPay] = useState("upi");
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const table = tables.find((t) => String(t.id) === tableId);

  async function load() {
    const [ts, ms] = await Promise.all([api.tables(), api.menu()]);
    setTables(ts);
    setMenu(ms);
    const t = ts.find((x) => String(x.id) === tableId);
    if (t) setOrders(await api.tableOrders(t.qr_token));
  }

  useEffect(() => {
    load();
  }, [tableId]);

  const active = orders.find((o) => ["open", "sent", "preparing", "served", "billed"].includes(o.status));
  const locked = active?.status === "paid" || busy;

  function qtyOnTicket(menuItemId: number) {
    return active?.items.filter((i) => i.menu_item_id === menuItemId).reduce((s, i) => s + i.quantity, 0) || 0;
  }

  function putOrder(order: Order) {
    setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
  }

  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setErr("");
    setBusy(true);
    try {
      await fn();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not update the ticket");
      await load().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function add(itemId: number) {
    if (!table || locked) return;
    await run(async () => {
      putOrder(
        await api.placeOrder(table.qr_token, { guest_name: "Staff", items: [{ menu_item_id: itemId, quantity: 1, notes: "" }] }),
      );
    });
  }

  async function setQty(line: OrderItem, quantity: number) {
    if (!active || locked) return;
    await run(async () => {
      if (quantity <= 0) {
        putOrder(await api.deleteOrderItem(line.id));
        return;
      }
      await api.patchOrderItem(line.id, { quantity });
      setOrders((prev) =>
        prev.map((o) =>
          o.id !== active.id ? o : { ...o, items: o.items.map((i) => (i.id === line.id ? { ...i, quantity } : i)) },
        ),
      );
    });
  }

  async function remove(line: OrderItem) {
    if (!active || locked) return;
    await run(async () => {
      putOrder(await api.deleteOrderItem(line.id));
    });
  }

  async function billAndPrint() {
    if (!active) return;
    await run(async () => {
      const bill = await api.createBill(active.id, discount, pay);
      await api.printBill(bill.id);
      nav(`/print/${active.id}`);
    });
  }

  async function takePayment() {
    if (!active) return;
    await run(async () => {
      let bill;
      try {
        bill = await api.getBill(active.id);
      } catch {
        bill = await api.createBill(active.id, discount, pay);
      }
      await api.payBill(bill.id, pay);
      await load();
    });
  }

  if (!table) return <p>Loading table…</p>;

  const subtotal = active ? active.items.reduce((s, i) => s + i.unit_price * i.quantity, 0) : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <div>
        <button onClick={() => nav("/staff")} className="text-sm opacity-60">
          ← Floor
        </button>
        <h1 className="font-display mt-2 text-3xl">
          {table.number} · {table.name}
        </h1>
        <input
          placeholder="Search name or code AM01"
          className="mt-4 w-full rounded-xl border border-black/10 bg-white px-3 py-2"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {err && <p className="mt-2 text-sm text-[#8b2e1f]">{err}</p>}
        <div className="mt-4 max-h-[70vh] space-y-4 overflow-auto">
          {menu.map((cat) => {
            const rows = allMenuItems([cat]).filter(
              (i) => !q || i.name.toLowerCase().includes(q.toLowerCase()) || i.code.toLowerCase().includes(q.toLowerCase()),
            );
            if (!rows.length) return null;
            return (
              <section key={cat.id}>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#8b2e1f]">{cat.name}</h2>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                  {rows.map((i) => {
                    const onTicket = qtyOnTicket(i.id);
                    return (
                      <button
                        key={i.id}
                        onClick={() => add(i.id)}
                        className="relative rounded-2xl bg-white p-3 text-left disabled:opacity-40"
                        disabled={!i.is_available || locked}
                      >
                        {onTicket > 0 && (
                          <span className="absolute right-2 top-2 rounded-full bg-[#8b2e1f] px-2 py-0.5 text-[11px] text-white">{onTicket}</span>
                        )}
                        <p className="text-[11px] text-[#8b2e1f]">{i.code}</p>
                        <p className="font-medium">{i.name}</p>
                        <p className="text-sm opacity-60">{rupee(i.price)}</p>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      <aside className="rounded-3xl bg-white p-5">
        <p className="text-xs uppercase tracking-widest opacity-50">Running bill</p>
        {!active && <p className="mt-4 opacity-50">Tap dishes to start an order.</p>}
        {active?.items.map((i) => (
          <div key={i.id} className="mt-3 flex items-center gap-2 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{i.name}</p>
              <p className="text-[11px] uppercase opacity-50">{i.status}</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setQty(i, i.quantity - 1)}
                disabled={locked}
                className="h-7 w-7 rounded-full bg-black/5 text-lg leading-none disabled:opacity-40"
                aria-label={`Remove one ${i.name}`}
              >
                −
              </button>
              <span className="w-6 text-center tabular-nums">{i.quantity}</span>
              <button
                type="button"
                onClick={() => setQty(i, i.quantity + 1)}
                disabled={locked}
                className="h-7 w-7 rounded-full bg-[#1c1410] text-white disabled:opacity-40"
                aria-label={`Add one ${i.name}`}
              >
                +
              </button>
            </div>
            <span className="w-16 text-right tabular-nums">{rupee(i.unit_price * i.quantity)}</span>
            <button
              type="button"
              onClick={() => remove(i)}
              disabled={locked}
              className="rounded-full p-1 text-[#8b2e1f] disabled:opacity-40"
              aria-label={`Delete ${i.name}`}
              title="Delete item"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        <p className="mt-6 text-right font-display text-3xl">{rupee(subtotal)}</p>
        <label className="mt-4 grid text-sm">
          Discount ₹
          <input
            type="number"
            className="rounded-xl border border-black/10 px-3 py-2"
            value={discount}
            onChange={(e) => setDiscount(Number(e.target.value))}
          />
        </label>
        <div className="mt-3 flex gap-2">
          {["upi", "cash", "card"].map((m) => (
            <button
              key={m}
              onClick={() => setPay(m)}
              className={`rounded-full px-3 py-1 text-sm capitalize ${pay === m ? "bg-[#1c1410] text-white" : "bg-black/5"}`}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="mt-5 grid gap-2">
          <button onClick={billAndPrint} disabled={!active || busy} className="rounded-xl bg-[#8b2e1f] py-3 text-white disabled:opacity-40">
            Print bill
          </button>
          <button onClick={takePayment} disabled={!active || busy} className="rounded-xl bg-[#2f5d3a] py-3 text-white disabled:opacity-40">
            Mark paid
          </button>
          {active && (
            <Link to={`/print/${active.id}`} className="text-center text-sm underline opacity-70">
              Open receipt
            </Link>
          )}
        </div>
      </aside>
    </div>
  );
}
