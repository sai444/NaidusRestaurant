import { FormEvent, useEffect, useState } from "react";
import { api } from "../api";
import type { Settings } from "../types";

const empty: Settings = {
  restaurant_name: "",
  tagline: "",
  address: "",
  phone: "",
  gstin: "",
  tax_percent: 5,
  service_percent: 0,
  frontend_url: "",
  hours: "",
  whatsapp: "",
  email: "",
  delivery_enabled: true,
  delivery_min_order: 299,
  delivery_fee: 40,
  delivery_areas: "",
  party_enabled: true,
  party_min_guests: 15,
  party_lead_hours: 24,
};

export default function StaffSettings() {
  const [form, setForm] = useState<Settings>(empty);
  const [pin, setPin] = useState("");
  const [ok, setOk] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    api.settings().then(setForm);
  }, []);

  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setOk("");
    try {
      const body: Partial<Settings> & { staff_pin?: string } = { ...form };
      if (pin.trim()) body.staff_pin = pin.trim();
      const saved = await api.updateSettings(body);
      setForm(saved);
      setPin("");
      setOk("Settings saved. Bills, delivery and the public pages will use these values.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not save");
    }
  }

  const field = "w-full rounded-xl border border-black/10 px-3 py-2";

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl">Application settings</h1>
        <p className="text-sm opacity-60">Restaurant identity, tax, delivery and party rules. Used on receipts and the guest site.</p>
      </div>

      <section className="rounded-3xl bg-white p-5">
        <h2 className="font-display text-xl">Restaurant</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Name
            <input className={field} value={form.restaurant_name} onChange={(e) => set("restaurant_name", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            Tagline
            <input className={field} value={form.tagline} onChange={(e) => set("tagline", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm md:col-span-2">
            Address
            <input className={field} value={form.address} onChange={(e) => set("address", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            Phone
            <input className={field} value={form.phone} onChange={(e) => set("phone", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            WhatsApp
            <input className={field} value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            Email
            <input className={field} value={form.email} onChange={(e) => set("email", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            Hours
            <input className={field} value={form.hours} onChange={(e) => set("hours", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            GSTIN
            <input className={field} value={form.gstin} onChange={(e) => set("gstin", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            Guest site URL (QR)
            <input className={field} value={form.frontend_url} onChange={(e) => set("frontend_url", e.target.value)} />
          </label>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-5">
        <h2 className="font-display text-xl">Billing</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Tax %
            <input type="number" step="0.1" className={field} value={form.tax_percent} onChange={(e) => set("tax_percent", Number(e.target.value))} />
          </label>
          <label className="grid gap-1 text-sm">
            Service %
            <input type="number" step="0.1" className={field} value={form.service_percent} onChange={(e) => set("service_percent", Number(e.target.value))} />
          </label>
          <label className="grid gap-1 text-sm md:col-span-2">
            New staff PIN (leave blank to keep)
            <input type="password" className={field} value={pin} onChange={(e) => setPin(e.target.value)} placeholder="••••" />
          </label>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-5">
        <h2 className="font-display text-xl">Home delivery</h2>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.delivery_enabled} onChange={(e) => set("delivery_enabled", e.target.checked)} />
          Accept delivery orders
        </label>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Minimum order ₹
            <input type="number" className={field} value={form.delivery_min_order} onChange={(e) => set("delivery_min_order", Number(e.target.value))} />
          </label>
          <label className="grid gap-1 text-sm">
            Delivery fee ₹
            <input type="number" className={field} value={form.delivery_fee} onChange={(e) => set("delivery_fee", Number(e.target.value))} />
          </label>
          <label className="grid gap-1 text-sm md:col-span-2">
            Areas
            <input className={field} value={form.delivery_areas} onChange={(e) => set("delivery_areas", e.target.value)} />
          </label>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-5">
        <h2 className="font-display text-xl">Party orders</h2>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.party_enabled} onChange={(e) => set("party_enabled", e.target.checked)} />
          Accept party / banquet orders
        </label>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Minimum guests
            <input type="number" className={field} value={form.party_min_guests} onChange={(e) => set("party_min_guests", Number(e.target.value))} />
          </label>
          <label className="grid gap-1 text-sm">
            Lead time (hours)
            <input type="number" className={field} value={form.party_lead_hours} onChange={(e) => set("party_lead_hours", Number(e.target.value))} />
          </label>
        </div>
      </section>

      {err && <p className="text-[#8b2e1f]">{err}</p>}
      {ok && <p className="text-[#2f5d3a]">{ok}</p>}
      <button className="rounded-full bg-[#8b2e1f] px-6 py-3 text-white">Save settings</button>
    </form>
  );
}
