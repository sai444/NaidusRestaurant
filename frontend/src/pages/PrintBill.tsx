import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, rupee } from "../api";
import type { Bill, Settings } from "../types";

export default function PrintBill() {
  const { orderId } = useParams();
  const nav = useNavigate();
  const [bill, setBill] = useState<Bill | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api.settings().then(setSettings);
    if (!orderId) return;
    api
      .getBill(Number(orderId))
      .then(setBill)
      .catch(() => setErr("Bill not generated yet. Open POS and tap Print bill first."));
  }, [orderId]);

  if (err) {
    return (
      <div className="p-8">
        <p>{err}</p>
        <button className="mt-4 underline" onClick={() => nav(-1)}>
          Back
        </button>
      </div>
    );
  }
  if (!bill || !settings) return <p className="p-8">Preparing receipt…</p>;

  return (
    <div className="min-h-screen bg-[#e8dfd0] p-6">
      <div className="no-print mb-4 flex gap-3">
        <button onClick={() => window.print()} className="rounded-full bg-[#8b2e1f] px-4 py-2 text-white">
          Print / Save PDF
        </button>
        <button onClick={() => nav("/staff")} className="rounded-full border px-4 py-2">
          Back to floor
        </button>
      </div>
      <article className="print-area ticket mx-auto w-[320px] p-6 font-mono text-sm">
        <h1 className="text-center font-sans text-xl font-bold">{settings.restaurant_name}</h1>
        <p className="text-center text-xs">
          {settings.address}
          <br />
          {settings.phone}
          <br />
          GSTIN {settings.gstin}
        </p>
        <hr className="my-3 border-dashed" />
        <p>Bill #{bill.id}</p>
        <p>Order #{bill.order_id}</p>
        <p>Table {bill.order?.table_number || (bill.order?.order_type === "delivery" ? "Delivery" : bill.order?.order_type === "party" ? "Party" : "-")}</p>
        {bill.order?.address && <p className="text-xs">{bill.order.address}</p>}
        {bill.order?.phone && <p>{bill.order.phone}</p>}
        <p>{new Date(bill.created_at).toLocaleString()}</p>
        <hr className="my-3 border-dashed" />
        {bill.order?.items.map((i) => (
          <div key={i.id} className="flex justify-between">
            <span>
              {i.quantity} {i.name}
            </span>
            <span>{rupee(i.unit_price * i.quantity)}</span>
          </div>
        ))}
        <hr className="my-3 border-dashed" />
        <Row label="Subtotal" value={bill.subtotal} />
        <Row label={`Tax ${settings.tax_percent}%`} value={bill.tax} />
        {bill.service > 0 && (
          <Row label={bill.order?.order_type === "delivery" ? "Delivery" : "Service"} value={bill.service} />
        )}
        {bill.discount > 0 && <Row label="Discount" value={-bill.discount} />}
        <p className="mt-2 flex justify-between text-base font-bold">
          <span>TOTAL</span>
          <span>{rupee(bill.total)}</span>
        </p>
        <p className="mt-2">Pay: {bill.payment_method.toUpperCase()}</p>
        <p className="mt-6 text-center text-xs">Scan your table QR for games &amp; the coded menu. Visit again.</p>
      </article>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <p className="flex justify-between">
      <span>{label}</span>
      <span>{rupee(value)}</span>
    </p>
  );
}
