import { useEffect, useState } from "react";
import { api, rupee } from "../api";
import type { Order, Settings } from "../types";
import { whatsappHref } from "../whatsapp";
import { brandName } from "../settings";

const deliverySteps = ["sent", "preparing", "out", "served"];
const partySteps = ["pending", "sent", "preparing", "served"];

export function orderStatusLabel(status: string, kind = "dine_in") {
  const map: Record<string, string> = {
    pending: "Waiting for confirmation",
    sent: "Kitchen has your order",
    preparing: "Cooking now",
    out: "Out for delivery",
    served: kind === "delivery" ? "Delivered" : kind === "party" ? "Ready" : "Served",
    billed: "Bill ready",
    paid: "Paid",
    cancelled: "Cancelled",
    open: "Open",
  };
  return map[status] || status;
}

export default function OrderTrack({
  orderId,
  initial,
  compact = false,
}: {
  orderId: number;
  initial?: Order | null;
  compact?: boolean;
}) {
  const [order, setOrder] = useState<Order | null>(initial || null);
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    api.settings().then(setSettings);
    const load = () => api.order(orderId).then(setOrder).catch(() => undefined);
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [orderId]);

  if (!order) return <p className="text-sm opacity-60">Looking up order #{orderId}…</p>;

  const steps = order.order_type === "party" ? partySteps : deliverySteps;
  const idx = Math.max(0, steps.indexOf(order.status));
  const done = ["served", "billed", "paid"].includes(order.status);
  const chat =
    settings &&
    whatsappHref(
      settings.whatsapp || settings.phone,
      `Hi ${brandName(settings)}, this is ${order.guest_name} about order #${order.id} (${orderStatusLabel(order.status, order.order_type)}).`,
    );

  return (
    <div className={compact ? "" : "rounded-3xl bg-white p-5"}>
      <p className="text-xs uppercase tracking-widest text-[#8b2e1f]">
        {order.order_type === "party" ? "Party" : "Delivery"} #{order.id}
      </p>
      <h2 className="font-display mt-1 text-3xl">{orderStatusLabel(order.status, order.order_type)}</h2>
      <p className="mt-2 text-sm opacity-70">
        {order.guest_name}
        {order.phone ? ` · ${order.phone}` : ""}
        {order.address ? ` · ${order.address}` : ""}
      </p>
      {order.status !== "cancelled" && order.order_type !== "dine_in" && (
        <ol className="mt-5 grid grid-cols-4 gap-2 text-center text-[11px] uppercase tracking-wide">
          {steps.map((step, i) => (
            <li
              key={step}
              className={`rounded-xl px-1 py-2 ${
                done || i <= idx ? "bg-[#2f5d3a] text-white" : "bg-black/5"
              }`}
            >
              {step === "out" ? "On the way" : step === "sent" ? "Kitchen" : step}
            </li>
          ))}
        </ol>
      )}
      <div className="mt-4 space-y-1 text-sm">
        {order.items.map((i) => (
          <div key={i.id} className="flex justify-between">
            <span>
              {i.quantity}× {i.name}
            </span>
            <span>{rupee(i.unit_price * i.quantity)}</span>
          </div>
        ))}
      </div>
      {order.delivery_fee > 0 && (
        <p className="mt-2 flex justify-between text-sm opacity-70">
          <span>Delivery</span>
          <span>{rupee(order.delivery_fee)}</span>
        </p>
      )}
      {order.delivery_fee === 0 && order.order_type === "delivery" && (
        <p className="mt-2 text-sm text-[#2f5d3a]">Delivery fee waived{order.offer_code ? ` · ${order.offer_code}` : ""}.</p>
      )}
      {order.discount > 0 && (
        <p className="mt-1 text-sm text-[#2f5d3a]">
          {order.offer_code} saved {rupee(order.discount)}
        </p>
      )}
      {chat && (
        <a href={chat} target="_blank" rel="noreferrer" className="mt-4 inline-block rounded-full bg-[#25D366] px-4 py-2 text-sm text-white">
          WhatsApp the kitchen
        </a>
      )}
    </div>
  );
}
