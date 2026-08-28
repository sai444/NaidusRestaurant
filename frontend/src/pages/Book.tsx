import { FormEvent, useEffect, useState } from "react";
import { api } from "../api";
import type { Settings, Table } from "../types";
import PublicHeader from "./PublicHeader";
import { useAuthUser } from "../auth";
import { brandName } from "../settings";
import { whatsappHref } from "../whatsapp";

export default function Book() {
  const user = useAuthUser();
  const [tables, setTables] = useState<Table[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [ok, setOk] = useState("");
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    guest_name: "",
    phone: "",
    party_size: 4,
    booked_for: "",
    notes: "",
    table_id: "",
  });

  useEffect(() => {
    api.tables().then(setTables);
    api.settings().then(setSettings);
  }, []);

  useEffect(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      guest_name: f.guest_name || user.name,
      phone: f.phone || user.phone,
    }));
  }, [user]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setOk("");
    try {
      const booking = await api.createBooking({
        ...form,
        party_size: Number(form.party_size),
        table_id: form.table_id ? Number(form.table_id) : null,
        booked_for: new Date(form.booked_for).toISOString(),
      });
      setOk(
        `Reserved #${booking.id} for ${booking.guest_name}. We'll confirm on ${booking.phone}. Scan your table QR tonight to check in.`,
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not book");
    }
  }

  return (
    <div className="min-h-screen bg-[#f6efe4]">
      <PublicHeader />
      <form onSubmit={submit} className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
        <h1 className="font-display text-3xl sm:text-4xl">Book a table</h1>
        <p className="mt-2 text-[#3a241c]/70">Walk-ins welcome. Groups of 6+ should reserve the courtyard.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Name
            <input
              required
              className="min-h-12 rounded-xl border border-black/10 bg-white px-3 py-2"
              value={form.guest_name}
              onChange={(e) => setForm({ ...form, guest_name: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Phone
            <input
              required
              className="min-h-12 rounded-xl border border-black/10 bg-white px-3 py-2"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Party size
            <input
              type="number"
              min={1}
              max={12}
              className="min-h-12 rounded-xl border border-black/10 bg-white px-3 py-2"
              value={form.party_size}
              onChange={(e) => setForm({ ...form, party_size: Number(e.target.value) })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Date & time
            <input
              required
              type="datetime-local"
              className="min-h-12 rounded-xl border border-black/10 bg-white px-3 py-2"
              value={form.booked_for}
              onChange={(e) => setForm({ ...form, booked_for: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm md:col-span-2">
            Preferred table
            <select
              className="min-h-12 rounded-xl border border-black/10 bg-white px-3 py-2"
              value={form.table_id}
              onChange={(e) => setForm({ ...form, table_id: e.target.value })}
            >
              <option value="">Any available</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id} disabled={t.status !== "available"}>
                  {t.number} · {t.name} · {t.seats} seats ({t.status})
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm md:col-span-2">
            Notes
            <textarea
              className="min-h-12 rounded-xl border border-black/10 bg-white px-3 py-2"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </label>
        </div>
        {err && <p className="mt-4 text-[#8b2e1f]">{err}</p>}
        {ok && <p className="mt-4 text-[#2f5d3a]">{ok}</p>}
        {ok && settings && whatsappHref(settings.whatsapp || settings.phone) && (
          <a
            href={whatsappHref(
              settings.whatsapp || settings.phone,
              `Hi ${brandName(settings)}, I just reserved a table. ${ok}`,
            )}
            target="_blank"
            rel="noreferrer"
            className="mt-4 ml-3 inline-block rounded-full bg-[#25D366] px-6 py-3 text-white"
          >
            WhatsApp us
          </a>
        )}
        <button className="mt-6 w-full rounded-full bg-[#8b2e1f] px-6 py-3.5 text-white sm:w-auto">Confirm booking</button>
      </form>
    </div>
  );
}
