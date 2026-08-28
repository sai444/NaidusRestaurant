import { FormEvent, useEffect, useState } from "react";
import { api } from "../api";
import { brandName, useSettings } from "../settings";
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
  logo_url: "",
  short_name: "",
  brand_line: "",
  coin_spend_rupees: 100,
  coin_value_rupees: 1,
};

export default function StaffSettings() {
  const { settings: live, setSettings: setLive } = useSettings();
  const [form, setForm] = useState<Settings>(empty);
  const [pin, setPin] = useState("");
  const [ok, setOk] = useState("");
  const [err, setErr] = useState("");
  const [logoBusy, setLogoBusy] = useState(false);

  useEffect(() => {
    if (live) setForm(live);
    else api.settings().then(setForm);
  }, [live]);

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
      setLive(saved);
      setPin("");
      setOk("Settings saved. Logo, name, bills, delivery and the public pages will use these values.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not save");
    }
  }

  async function onLogo(file?: File) {
    if (!file) return;
    setErr("");
    setLogoBusy(true);
    try {
      const saved = await api.uploadLogo(file);
      setForm(saved);
      setLive(saved);
      setOk("Logo updated. It now appears on the guest site, staff desk and printed bills.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not upload logo");
    } finally {
      setLogoBusy(false);
    }
  }

  const field = "w-full rounded-xl border border-black/10 px-3 py-2";

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl">Application settings</h1>
        <p className="text-sm opacity-60">
          Logo, restaurant identity, tax, loyalty coins, delivery and party rules. Used on receipts and the guest site.
        </p>
      </div>

      <section className="rounded-3xl bg-white p-5">
        <h2 className="font-display text-xl">Logo & name</h2>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {form.logo_url ? (
            <img src={form.logo_url} alt="" className="h-20 w-20 rounded-2xl object-cover shadow-sm" />
          ) : (
            <div className="grid h-20 w-20 place-items-center rounded-2xl bg-[#c9a227] font-display text-3xl text-[#1c1410]">
              {brandName(form).slice(0, 1) || "N"}
            </div>
          )}
          <label className="grid gap-1 text-sm">
            Upload logo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              disabled={logoBusy}
              onChange={(e) => void onLogo(e.target.files?.[0])}
            />
            <span className="text-xs opacity-50">JPG, PNG, WebP or GIF · under 8 MB. Applies immediately.</span>
          </label>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Name
            <input className={field} value={form.restaurant_name} onChange={(e) => set("restaurant_name", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            Short name (headers)
            <input className={field} value={form.short_name} onChange={(e) => set("short_name", e.target.value)} placeholder="Naidu's" />
          </label>
          <label className="grid gap-1 text-sm">
            Tagline
            <input className={field} value={form.tagline} onChange={(e) => set("tagline", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            Brand line
            <input className={field} value={form.brand_line} onChange={(e) => set("brand_line", e.target.value)} placeholder="EST. NAGARI" />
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
        <h2 className="font-display text-xl">Loyalty coins</h2>
        <p className="mt-1 text-sm opacity-60">Signed-in guests earn coins on paid bills and can spend them on a later order.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            ₹ spent to earn 1 coin
            <input type="number" min={1} className={field} value={form.coin_spend_rupees} onChange={(e) => set("coin_spend_rupees", Number(e.target.value))} />
          </label>
          <label className="grid gap-1 text-sm">
            ₹ value of 1 coin
            <input type="number" min={1} className={field} value={form.coin_value_rupees} onChange={(e) => set("coin_value_rupees", Number(e.target.value))} />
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
