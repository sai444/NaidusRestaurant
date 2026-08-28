import { FormEvent, useEffect, useState } from "react";
import { api, rupee } from "../api";
import type { Offer } from "../types";

const blank = {
  title: "",
  description: "",
  badge: "",
  code: "",
  discount_percent: 0,
  discount_amount: 0,
  min_order: 0,
  applies_to: "all",
  is_active: true,
  waives_delivery: false,
  valid_until: "",
};

function toDateInput(value: string | null) {
  if (!value) return "";
  return value.slice(0, 10);
}

export default function StaffOffers() {
  const [rows, setRows] = useState<Offer[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<Offer | null>(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const load = () => api.offers().then(setRows);
  useEffect(() => {
    load();
  }, []);

  function startNew() {
    setEditing(null);
    setForm(blank);
    setErr("");
    setOk("");
  }

  function startEdit(o: Offer) {
    setEditing(o);
    setForm({
      title: o.title,
      description: o.description,
      badge: o.badge,
      code: o.code,
      discount_percent: o.discount_percent,
      discount_amount: o.discount_amount,
      min_order: o.min_order,
      applies_to: o.applies_to,
      is_active: o.is_active,
      waives_delivery: o.waives_delivery,
      valid_until: toDateInput(o.valid_until),
    });
    setErr("");
    setOk("");
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setOk("");
    const body = {
      ...form,
      code: form.code.toUpperCase(),
      valid_until: form.valid_until ? new Date(`${form.valid_until}T23:59:59`).toISOString() : null,
    };
    try {
      if (editing) {
        await api.patchOffer(editing.id, body);
        setOk("Offer updated. Live on the guest Offers page.");
      } else {
        await api.addOffer({ ...body, title: form.title });
        setOk("Offer published.");
      }
      startNew();
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not save offer");
    }
  }

  const field = "mt-2 w-full rounded-xl border px-3 py-2";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div>
        <h1 className="font-display text-3xl">Offers</h1>
        <p className="text-sm opacity-60">Create and edit promos after admin login. Codes apply on delivery and party checkout.</p>
        <div className="mt-4 overflow-hidden rounded-3xl bg-white">
          {rows.map((o) => (
            <div key={o.id} className={`flex flex-wrap items-center justify-between gap-3 border-b border-black/5 p-4 ${editing?.id === o.id ? "bg-[#c9a227]/10" : ""}`}>
              <button className="min-w-0 text-left" onClick={() => startEdit(o)}>
                <p className="font-medium">
                  {o.badge && <span className="mr-2 text-xs uppercase text-[#c9a227]">{o.badge}</span>}
                  {o.title}
                </p>
                <p className="text-sm opacity-60">
                  {o.code || "no code"} · {o.applies_to} · min {rupee(o.min_order)}
                  {o.discount_percent ? ` · ${o.discount_percent}%` : ""}
                  {o.discount_amount ? ` · ${rupee(o.discount_amount)} off` : ""}
                  {o.waives_delivery ? " · free delivery" : ""}
                </p>
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => api.patchOffer(o.id, { is_active: !o.is_active }).then(load)}
                  className={`rounded-full px-3 py-1 text-xs ${o.is_active ? "bg-[#2f5d3a] text-white" : "bg-black/10"}`}
                >
                  {o.is_active ? "Live" : "Off"}
                </button>
                <button onClick={() => startEdit(o)} className="rounded-full bg-black/5 px-3 py-1 text-xs">
                  Edit
                </button>
                <button onClick={() => api.deleteOffer(o.id).then(() => { if (editing?.id === o.id) startNew(); load(); })} className="rounded-full bg-black/5 px-3 py-1 text-xs">
                  Delete
                </button>
              </div>
            </div>
          ))}
          {!rows.length && <p className="p-4 opacity-50">No offers yet. Add one from the panel.</p>}
        </div>
      </div>
      <form onSubmit={save} className="h-fit rounded-3xl bg-white p-4 lg:sticky lg:top-6">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg">{editing ? "Edit offer" : "New offer"}</h3>
          {editing && (
            <button type="button" onClick={startNew} className="text-xs opacity-60">
              New instead
            </button>
          )}
        </div>
        <input className={field} placeholder="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input className={field} placeholder="Badge 20% OFF" value={form.badge} onChange={(e) => setForm({ ...form, badge: e.target.value })} />
        <input className={`${field} uppercase`} placeholder="Code TIFFIN20" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
        <textarea className={field} placeholder="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <select className={field} value={form.applies_to} onChange={(e) => setForm({ ...form, applies_to: e.target.value })}>
          <option value="all">All channels</option>
          <option value="dine_in">Dine-in</option>
          <option value="delivery">Delivery</option>
          <option value="party">Party</option>
        </select>
        <input type="number" className={field} placeholder="% off" value={form.discount_percent} onChange={(e) => setForm({ ...form, discount_percent: Number(e.target.value) })} />
        <input type="number" className={field} placeholder="₹ off" value={form.discount_amount} onChange={(e) => setForm({ ...form, discount_amount: Number(e.target.value) })} />
        <input type="number" className={field} placeholder="Min order" value={form.min_order} onChange={(e) => setForm({ ...form, min_order: Number(e.target.value) })} />
        <label className="mt-2 grid gap-1 text-sm">
          Valid until
          <input type="date" className="rounded-xl border px-3 py-2" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} />
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.waives_delivery} onChange={(e) => setForm({ ...form, waives_delivery: e.target.checked })} />
          Waive delivery fee when min order is met (auto-applies)
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
          Live on the guest site
        </label>
        {err && <p className="mt-2 text-sm text-[#8b2e1f]">{err}</p>}
        {ok && <p className="mt-2 text-sm text-[#2f5d3a]">{ok}</p>}
        <button className="mt-3 w-full rounded-xl bg-[#8b2e1f] py-2 text-white">{editing ? "Save changes" : "Publish offer"}</button>
      </form>
    </div>
  );
}
