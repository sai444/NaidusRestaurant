import { useEffect, useState } from "react";
import { api, connectStaffWs } from "../api";
import type { Order } from "../types";

const next: Record<string, string> = {
  queued: "cooking",
  cooking: "ready",
  ready: "served",
};

export default function StaffKitchen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const load = () => api.orders().then(setOrders);
  useEffect(() => {
    load();
    const ws = connectStaffWs(load);
    return () => ws.close();
  }, []);

  const tickets = orders.filter((o) => ["sent", "preparing", "served"].includes(o.status));

  return (
    <div>
      <h1 className="font-display text-3xl">Kitchen</h1>
      <p className="mb-5 text-sm opacity-60">Tap a line to move queued → cooking → ready → served.</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {tickets.map((o) => (
          <article key={o.id} className="rounded-3xl bg-white p-4">
            <div className="flex justify-between">
              <p className="font-display text-2xl">
                {o.table_number ? `T ${o.table_number}` : o.order_type === "delivery" ? "Delivery" : o.order_type === "party" ? "Party" : "Walk-in"}
              </p>
              <p className="text-xs uppercase text-[#8b2e1f]">{o.status}</p>
            </div>
            <p className="text-sm opacity-50">
              #{o.id} · {o.guest_name}
              {o.phone ? ` · ${o.phone}` : ""}
            </p>
            <div className="mt-3 space-y-2">
              {o.items.map((i) => (
                <button
                  key={i.id}
                  onClick={() => next[i.status] && api.updateItem(i.id, next[i.status]).then(load)}
                  className="flex w-full items-center justify-between rounded-xl bg-[#f6efe4] px-3 py-2 text-left"
                >
                  <span>
                    {i.quantity}× {i.name}
                    {i.notes ? <em className="block text-xs opacity-60">{i.notes}</em> : null}
                  </span>
                  <span className="text-xs uppercase">{i.status}</span>
                </button>
              ))}
            </div>
          </article>
        ))}
        {!tickets.length && <p className="opacity-50">Kitchen is clear.</p>}
      </div>
    </div>
  );
}
