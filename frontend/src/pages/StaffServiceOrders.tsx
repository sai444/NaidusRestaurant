import { useEffect, useState } from "react";
import { api, connectStaffWs, rupee } from "../api";
import type { Order } from "../types";
import { Link, useNavigate } from "react-router-dom";
import { whatsappHref } from "../whatsapp";
import { brandName, useSettings } from "../settings";

const deliveryFlow = ["sent", "preparing", "out", "served", "cancelled"];
const partyFlow = ["pending", "sent", "preparing", "served", "cancelled"];

export default function StaffServiceOrders() {
  const nav = useNavigate();
  const { settings } = useSettings();
  const [kind, setKind] = useState<"delivery" | "party">("delivery");
  const [rows, setRows] = useState<Order[]>([]);
  const [all, setAll] = useState(false);

  const load = () => api.orders({ active: !all, kind }).then(setRows);
  useEffect(() => {
    load();
    const ws = connectStaffWs(load);
    return () => ws.close();
  }, [kind, all]);

  const flow = kind === "delivery" ? deliveryFlow : partyFlow;

  async function bill(order: Order) {
    const created = await api.createBill(order.id, order.discount || 0, "upi");
    await api.printBill(created.id);
    nav(`/print/${order.id}`);
  }

  async function markPaid(order: Order) {
    let created;
    try {
      created = await api.getBill(order.id);
    } catch {
      created = await api.createBill(order.id, order.discount || 0, "upi");
    }
    await api.payBill(created.id, "upi");
    load();
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Delivery & party</h1>
          <p className="text-sm opacity-60">Confirm party trays, dispatch riders, print bills.</p>
        </div>
        <div className="flex gap-2">
          {(["delivery", "party"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`rounded-full px-4 py-1.5 text-sm capitalize ${kind === k ? "bg-[#8b2e1f] text-white" : "bg-white"}`}
            >
              {k}
            </button>
          ))}
          <button onClick={() => setAll((v) => !v)} className="rounded-full bg-white px-4 py-1.5 text-sm">
            {all ? "Active only" : "Show all"}
          </button>
        </div>
      </div>
      <div className="space-y-3">
        {rows.map((o) => {
          const sub = o.items.reduce((s, i) => s + i.unit_price * i.quantity, 0);
          return (
            <article key={o.id} className="rounded-3xl bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-2xl">
                    #{o.id} · {o.guest_name}
                  </p>
                  <p className="text-sm opacity-60">
                    {o.phone} · {o.address}
                    {o.guest_count ? ` · ${o.guest_count} guests` : ""}
                    {o.scheduled_for ? ` · ${new Date(o.scheduled_for).toLocaleString()}` : ""}
                  </p>
                  {o.offer_code && (
                    <p className="text-sm text-[#2f5d3a]">
                      {o.offer_code} · {rupee(o.discount)} off
                    </p>
                  )}
                  {o.notes && <p className="mt-1 text-sm">{o.notes}</p>}
                </div>
                <span className="rounded-full bg-black/5 px-3 py-1 text-xs uppercase">{o.status}</span>
              </div>
              <div className="mt-3 space-y-1 text-sm">
                {o.items.map((i) => (
                  <div key={i.id} className="flex justify-between">
                    <span>
                      {i.quantity}× {i.name}
                    </span>
                    <span>{rupee(i.unit_price * i.quantity)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-right font-display text-2xl">
                {rupee(sub - (o.discount || 0) - (o.coins_used || 0))}
              </p>
              {!!o.coins_used && (
                <p className="text-right text-xs text-[#2f5d3a]">{o.coins_used} coins applied (−{rupee(o.coins_used)})</p>
              )}
              {o.user_id && (
                <p className="text-right text-xs opacity-60">
                  Signed-in guest · wallet {o.guest_coins ?? 0} · earns coins on paid bill (₹100 = 1)
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {flow.map((s) => (
                  <button
                    key={s}
                    onClick={() => api.updateOrder(o.id, s).then(load)}
                    className={`rounded-full px-3 py-1 text-xs capitalize ${o.status === s ? "bg-[#8b2e1f] text-white" : "bg-black/5"}`}
                  >
                    {s === "sent" && kind === "party" ? "confirm" : s === "out" ? "out for delivery" : s}
                  </button>
                ))}
                <button onClick={() => bill(o)} className="rounded-full bg-[#1c1410] px-3 py-1 text-xs text-white">
                  Print bill
                </button>
                {o.status !== "paid" && (
                  <button onClick={() => markPaid(o)} className="rounded-full bg-[#2f5d3a] px-3 py-1 text-xs text-white">
                    Mark paid
                  </button>
                )}
                {o.phone && whatsappHref(o.phone) && (
                  <a
                    href={whatsappHref(
                      o.phone,
                      `${brandName(settings)}: order #${o.id} is ${o.status === "out" ? "out for delivery" : o.status}.`,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full bg-[#25D366] px-3 py-1 text-xs text-white"
                  >
                    WhatsApp guest
                  </a>
                )}
                <Link to={`/print/${o.id}`} className="rounded-full bg-black/5 px-3 py-1 text-xs">
                  Receipt
                </Link>
              </div>
            </article>
          );
        })}
        {!rows.length && <p className="opacity-50">No {kind} orders.</p>}
      </div>
    </div>
  );
}
