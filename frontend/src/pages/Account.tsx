import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, rupee } from "../api";
import { clearSession, getUser, updateStoredUser } from "../auth";
import type { Booking, Order, Settings, User } from "../types";
import PublicHeader from "./PublicHeader";
import { orderStatusLabel } from "./OrderTrack";
import { whatsappHref } from "../whatsapp";

export default function Account() {
  const nav = useNavigate();
  const [form, setForm] = useState<User | null>(getUser());
  const [password, setPassword] = useState("");
  const [ok, setOk] = useState("");
  const [err, setErr] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    if (!getUser()) {
      nav("/login", { state: { from: "/account" } });
      return;
    }
    api.settings().then(setSettings);
    api
      .me()
      .then((user) => {
        setForm(user);
        updateStoredUser(user);
      })
      .catch(() => {
        clearSession();
        nav("/login");
      });
    api.myOrders().then(setOrders).catch(() => setOrders([]));
    api.myBookings().then(setBookings).catch(() => setBookings([]));
  }, [nav]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setErr("");
    setOk("");
    try {
      const body: Partial<User> & { password?: string } = {
        name: form.name,
        phone: form.phone,
        address: form.address,
      };
      if (password.trim()) body.password = password.trim();
      const saved = await api.updateMe(body);
      setForm(saved);
      updateStoredUser(saved);
      setPassword("");
      setOk("Account saved. Delivery and bookings will use these details.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not save");
    }
  }

  if (!form) return null;
  const field = "w-full rounded-xl border border-black/10 bg-white px-3 py-2";
  const chat = settings && whatsappHref(settings.whatsapp || settings.phone, `Hi Naidu's, this is ${form.name}.`);

  return (
    <div className="min-h-screen bg-[#f6efe4]">
      <PublicHeader />
      <div className="mx-auto grid max-w-5xl gap-8 px-6 pb-20 lg:grid-cols-[0.9fr_1.1fr]">
        <form onSubmit={save}>
          <p className="text-xs uppercase tracking-[0.3em] text-[#8b2e1f]">{form.role}</p>
          <h1 className="font-display mt-2 text-4xl">Your account</h1>
          <p className="mt-2 text-sm opacity-70">{form.email}</p>
          <div className="mt-8 grid gap-3">
            <input className={field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className={field} placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <textarea className={field} placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <input type="password" className={field} placeholder="New password (leave blank to keep)" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {err && <p className="mt-4 text-[#8b2e1f]">{err}</p>}
          {ok && <p className="mt-4 text-[#2f5d3a]">{ok}</p>}
          <button className="mt-6 rounded-full bg-[#8b2e1f] px-6 py-3 text-white">Save account</button>
          {chat && (
            <a href={chat} target="_blank" rel="noreferrer" className="ml-3 inline-block rounded-full bg-[#25D366] px-6 py-3 text-white">
              WhatsApp
            </a>
          )}
          {form.role === "admin" && (
            <p className="mt-4">
              <Link to="/staff/menu" className="text-sm text-[#8b2e1f]">
                Open admin desk →
              </Link>
            </p>
          )}
        </form>
        <div className="space-y-6">
          <section className="rounded-3xl bg-white p-5">
            <h2 className="font-display text-2xl">Orders</h2>
            <div className="mt-3 space-y-3">
              {orders.map((o) => (
                <Link key={o.id} to={o.order_type === "dine_in" ? "/account" : `/track/${o.id}`} className="block rounded-2xl bg-[#f6efe4] p-4">
                  <div className="flex justify-between gap-3">
                    <p className="font-medium">
                      #{o.id} · {o.order_type.replace("_", " ")}
                    </p>
                    <span className="text-xs uppercase text-[#8b2e1f]">{orderStatusLabel(o.status, o.order_type)}</span>
                  </div>
                  <p className="mt-1 text-sm opacity-60">
                    {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ") || "No lines"}
                    {o.table_number ? ` · Table ${o.table_number}` : ""}
                  </p>
                  <p className="mt-1 text-sm">{rupee(o.items.reduce((s, i) => s + i.unit_price * i.quantity, 0) - (o.discount || 0) + (o.delivery_fee || 0))}</p>
                </Link>
              ))}
              {!orders.length && <p className="text-sm opacity-50">No orders on this account yet. Sign in before checkout to keep history.</p>}
            </div>
          </section>
          <section className="rounded-3xl bg-white p-5">
            <h2 className="font-display text-2xl">Reservations</h2>
            <div className="mt-3 space-y-3">
              {bookings.map((b) => (
                <div key={b.id} className="rounded-2xl bg-[#f6efe4] p-4">
                  <div className="flex justify-between gap-3">
                    <p className="font-medium">
                      {new Date(b.booked_for).toLocaleString()} · {b.party_size} guests
                    </p>
                    <span className="text-xs uppercase text-[#8b2e1f]">{b.status}</span>
                  </div>
                  <p className="text-sm opacity-60">
                    {b.table_number ? `Table ${b.table_number}` : "Table unassigned"} · scan the table QR to check in
                  </p>
                </div>
              ))}
              {!bookings.length && (
                <p className="text-sm opacity-50">
                  No bookings yet.{" "}
                  <Link to="/book" className="text-[#8b2e1f]">
                    Reserve a table
                  </Link>
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
