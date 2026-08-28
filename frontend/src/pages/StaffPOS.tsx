import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { api, allMenuItems, coinOff, coinsFromBill, rupee } from "../api";
import type { Category, Order, OrderItem, Settings, Table } from "../types";

export default function StaffPOS() {
  const { tableId } = useParams();
  const nav = useNavigate();
  const [tables, setTables] = useState<Table[]>([]);
  const [menu, setMenu] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [discount, setDiscount] = useState(0);
  const [coins, setCoins] = useState(0);
  const [pay, setPay] = useState("upi");
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);

  const table = tables.find((t) => String(t.id) === tableId);

  async function load() {
    const [ts, ms, st] = await Promise.all([api.tables(), api.menu(), api.settings()]);
    setTables(ts);
    setMenu(ms);
    setSettings(st);
    const t = ts.find((x) => String(x.id) === tableId);
    if (t) setOrders(await api.tableOrders(t.qr_token));
  }

  useEffect(() => {
    load();
  }, [tableId]);

  const active = orders.find((o) => ["open", "sent", "preparing", "served", "billed"].includes(o.status));
  const locked = active?.status === "paid" || busy;

  useEffect(() => {
    setCoins(active?.coins_used || 0);
  }, [active?.id, active?.coins_used]);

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
      const bill = await api.createBill(active.id, discount, pay, active.user_id ? coins : undefined);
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
        bill = await api.createBill(active.id, discount, pay, active.user_id ? coins : undefined);
      }
      await api.payBill(bill.id, pay);
      await load();
    });
  }

  if (!table) return <p>Loading table…</p>;

  const coinValue = settings?.coin_value_rupees || 1;
  const subtotal = active ? active.items.reduce((s, i) => s + i.unit_price * i.quantity, 0) : 0;

  return (
    <div className="flex flex-col-reverse gap-6 lg:grid lg:grid-cols-[1.2fr_0.8fr]">
      <div>
        <button onClick={() => nav("/staff")} className="text-sm opacity-60">
          ← Floor
        </button>
        <h1 className="font-display mt-2 text-2xl sm:text-3xl">
          {table.number} · {table.name}
        </h1>
        <input
          placeholder="Search name or code AM01"
          className="mt-4 min-h-12 w-full rounded-xl border border-black/10 bg-white px-3 py-2"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {err && <p className="mt-2 text-sm text-[#8b2e1f]">{err}</p>}
        <div className="mt-4 max-h-[46vh] space-y-4 overflow-auto lg:max-h-[70vh]">
          {menu.map((cat) => {
            const rows = allMenuItems([cat]).filter(
              (i) => !q || i.name.toLowerCase().includes(q.toLowerCase()) || i.code.toLowerCase().includes(q.toLowerCase()),
            );
            if (!rows.length) return null;
            return (
              <section key={cat.id}>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#8b2e1f]">{cat.name}</h2>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
      <aside className="rounded-3xl bg-white p-4 sm:p-5 lg:sticky lg:top-4">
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
                className="grid h-11 w-11 place-items-center rounded-full bg-black/5 text-lg leading-none disabled:opacity-40"
                aria-label={`Remove one ${i.name}`}
              >
                −
              </button>
              <span className="w-6 text-center tabular-nums">{i.quantity}</span>
              <button
                type="button"
                onClick={() => setQty(i, i.quantity + 1)}
                disabled={locked}
                className="grid h-11 w-11 place-items-center rounded-full bg-[#1c1410] text-white disabled:opacity-40"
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
        <p className="mt-6 text-right font-display text-3xl">{rupee(Math.max(0, subtotal - discount - coinOff(coins, coinValue)))}</p>
        {active?.user_id ? (
          <p className="mt-2 text-right text-xs text-[#2f5d3a]">
            Guest wallet {(active.guest_coins ?? 0) + (active.coins_used || 0)} coins · this bill earns about{" "}
            {coinsFromBill(Math.max(0, subtotal - discount - coinOff(coins, coinValue)), settings?.coin_spend_rupees || 100)} when paid
          </p>
        ) : (
          <p className="mt-2 text-right text-xs opacity-50">
            Guest must be signed in on the table QR to earn coins (₹{settings?.coin_spend_rupees || 100} = 1 coin = ₹{coinValue}).
          </p>
        )}
        <label className="mt-4 grid text-sm">
          Discount ₹
          <input
            type="number"
            className="rounded-xl border border-black/10 px-3 py-2"
            value={discount}
            onChange={(e) => setDiscount(Number(e.target.value))}
          />
        </label>
        {active?.user_id ? (
          <label className="mt-3 grid text-sm">
            Coins to use (1 coin = ₹{coinValue})
            <input
              type="number"
              min={0}
              className="rounded-xl border border-black/10 px-3 py-2"
              value={coins}
              onChange={(e) => setCoins(Math.max(0, Number(e.target.value)))}
            />
          </label>
        ) : null}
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
