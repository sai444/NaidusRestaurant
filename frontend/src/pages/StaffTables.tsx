import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Table } from "../types";

const STATUSES = ["available", "occupied", "reserved", "billing"] as const;
const ZONES = ["Hall", "Window", "Courtyard", "Private", "Bar", "Terrace"];
const colors: Record<string, string> = {
  available: "bg-[#2f5d3a] text-white",
  occupied: "bg-[#8b2e1f] text-white",
  reserved: "bg-[#c9a227] text-[#1c1410]",
  billing: "bg-[#1c1410] text-[#c9a227]",
};

const blank = {
  number: "",
  name: "",
  seats: 4,
  zone: "Hall",
  qr_token: "",
  status: "available",
};

export default function StaffTables() {
  const [tables, setTables] = useState<Table[]>([]);
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<Table | null>(null);
  const [bulk, setBulk] = useState({ count: 2, zone: "Hall", seats: 4, prefix: "T" });
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const load = () =>
    api.tables().then((rows) => {
      setTables(rows);
      setReady(true);
    });
  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(() => {
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s, tables.filter((t) => t.status === s).length]));
    return {
      total: tables.length,
      seats: tables.reduce((n, t) => n + t.seats, 0),
      zones: new Set(tables.map((t) => t.zone)).size,
      ...byStatus,
    };
  }, [tables]);

  function startNew() {
    setEditing(null);
    setForm(blank);
    setErr("");
    setOk("");
  }

  function startEdit(table: Table) {
    setEditing(table);
    setForm({
      number: table.number,
      name: table.name,
      seats: table.seats,
      zone: table.zone,
      qr_token: table.qr_token,
      status: table.status,
    });
    setErr("");
    setOk("");
  }

  function set<K extends keyof typeof blank>(key: K, value: (typeof blank)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setOk("");
    const body = {
      number: form.number.trim(),
      name: form.name.trim(),
      seats: Number(form.seats) || 1,
      zone: form.zone.trim() || "Hall",
      status: form.status,
      qr_token: form.qr_token.trim() || undefined,
    };
    try {
      const saved = editing ? await api.patchTable(editing.id, body) : await api.createTable({ ...body, number: body.number });
      startEdit(saved);
      setOk(editing ? `${saved.number} updated. Floor, bookings and QR cards use this now.` : `${saved.number} added to the floor.`);
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not save table");
    }
  }

  async function remove(table: Table) {
    if (!confirm(`Remove table ${table.number}? QR stickers for this table will stop working.`)) return;
    setErr("");
    setOk("");
    try {
      await api.deleteTable(table.id);
      if (editing?.id === table.id) startNew();
      setOk(`${table.number} removed.`);
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not remove table");
    }
  }

  async function regen(table: Table) {
    if (!confirm(`Issue a new barcode for ${table.number}? The old QR card will no longer open the menu.`)) return;
    setErr("");
    setOk("");
    try {
      const saved = await api.regenerateTableQr(table.id);
      setOk(`New barcode for ${saved.number}. Print a fresh QR card.`);
      if (editing?.id === table.id) startEdit(saved);
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not refresh barcode");
    }
  }

  async function addMany(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setOk("");
    try {
      const created = await api.bulkTables({
        count: Math.max(1, Number(bulk.count) || 1),
        zone: bulk.zone,
        seats: Number(bulk.seats) || 4,
        prefix: bulk.prefix.trim() || "T",
      });
      setOk(`Added ${created.length} table${created.length === 1 ? "" : "s"} in ${bulk.zone}.`);
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not add tables");
    }
  }

  const field = "w-full rounded-xl border border-black/10 px-3 py-2";
  const preview = editing;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Tables dashboard</h1>
          <p className="text-sm opacity-60">Set how many tables you have, edit names, seats, zones, status and barcodes. Changes go live on the floor and guest QR.</p>
        </div>
        <Link to="/staff/qr" className="rounded-full bg-[#1c1410] px-4 py-2 text-sm text-white">
          Print QR cards
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-6">
        {[
          ["Tables", stats.total],
          ["Seats", stats.seats],
          ["Available", stats.available],
          ["Occupied", stats.occupied],
          ["Reserved", stats.reserved],
          ["Billing", stats.billing],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl bg-white px-4 py-3">
            <p className="text-xs uppercase tracking-widest opacity-50">{label}</p>
            <p className="font-display text-3xl">{value}</p>
          </div>
        ))}
      </div>

      {(err || ok) && (
        <p className={`mb-4 text-sm ${err ? "text-[#8b2e1f]" : "text-[#2f5d3a]"}`}>{err || ok}</p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="overflow-hidden rounded-3xl bg-white">
          <div className="hidden grid-cols-[72px_1fr_72px_100px_100px_1fr_auto] gap-2 border-b border-black/5 px-4 py-2 text-[11px] uppercase tracking-widest opacity-40 md:grid">
            <span>No.</span>
            <span>Name</span>
            <span>Seats</span>
            <span>Zone</span>
            <span>Status</span>
            <span>Barcode</span>
            <span />
          </div>
          {tables.map((t) => (
            <div
              key={t.id}
              className={`grid items-center gap-2 border-b border-black/5 px-4 py-3 md:grid-cols-[72px_1fr_72px_100px_100px_1fr_auto] ${editing?.id === t.id ? "bg-[#c9a227]/10" : ""}`}
            >
              <button className="text-left" onClick={() => startEdit(t)}>
                <p className="font-display text-xl">{t.number}</p>
                <p className="md:hidden text-sm opacity-50">
                  {t.name} · {t.seats} seats · {t.zone}
                </p>
              </button>
              <p className="hidden md:block">{t.name}</p>
              <p className="hidden md:block">{t.seats}</p>
              <p className="hidden md:block text-sm opacity-70">{t.zone}</p>
              <span className={`hidden w-fit rounded-full px-2 py-0.5 text-[11px] capitalize md:inline ${colors[t.status] || colors.available}`}>
                {t.status}
              </span>
              <p className="hidden truncate font-mono text-[11px] opacity-50 md:block" title={t.qr_token}>
                {t.qr_token}
              </p>
              <div className="flex flex-wrap justify-end gap-1">
                <Link to={`/staff/pos/${t.id}`} className="rounded-full bg-black/5 px-3 py-1 text-xs">
                  POS
                </Link>
                <button onClick={() => startEdit(t)} className="rounded-full bg-black/5 px-3 py-1 text-xs">
                  Edit
                </button>
                <button onClick={() => regen(t)} className="rounded-full bg-black/5 px-3 py-1 text-xs">
                  New QR
                </button>
                <button onClick={() => remove(t)} className="rounded-full bg-black/5 px-3 py-1 text-xs text-[#8b2e1f]">
                  Delete
                </button>
              </div>
            </div>
          ))}
          {!ready && <p className="px-4 py-8 text-sm opacity-50">Loading tables…</p>}
          {ready && !tables.length && <p className="px-4 py-8 text-sm opacity-50">No tables yet. Add one or create a batch on the right.</p>}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <form onSubmit={save} className="rounded-3xl bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl">{editing ? `Edit ${editing.number}` : "Add a table"}</h2>
              {editing && (
                <button type="button" onClick={startNew} className="text-xs opacity-60">
                  New table
                </button>
              )}
            </div>
            <div className="mt-4 grid gap-3">
              <label className="grid gap-1 text-sm">
                Table number
                <input className={field} value={form.number} onChange={(e) => set("number", e.target.value)} required placeholder="T9" />
              </label>
              <label className="grid gap-1 text-sm">
                Display name
                <input className={field} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Family 4" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-sm">
                  Seats
                  <input type="number" min={1} className={field} value={form.seats} onChange={(e) => set("seats", Number(e.target.value))} />
                </label>
                <label className="grid gap-1 text-sm">
                  Zone
                  <input className={field} list="zones" value={form.zone} onChange={(e) => set("zone", e.target.value)} />
                  <datalist id="zones">
                    {ZONES.map((z) => (
                      <option key={z} value={z} />
                    ))}
                  </datalist>
                </label>
              </div>
              <label className="grid gap-1 text-sm">
                Status
                <select className={field} value={form.status} onChange={(e) => set("status", e.target.value)}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                Barcode / QR token
                <input
                  className={`${field} font-mono text-sm`}
                  value={form.qr_token}
                  onChange={(e) => set("qr_token", e.target.value)}
                  placeholder={editing ? editing.qr_token : "Leave blank to auto-create"}
                />
                <span className="text-xs opacity-50">Printed on the table QR. Guests open /t/this-code. Paste a token or a full table URL.</span>
              </label>
            </div>
            {preview && (
              <div className="mt-4 rounded-2xl bg-[#f6efe4] p-4 text-center">
                <img src={`/api/tables/${preview.id}/qr?v=${preview.qr_token}`} alt={`QR ${preview.number}`} className="mx-auto h-36 w-36 bg-white p-2" />
                <p className="mt-2 break-all font-mono text-[10px] opacity-50">{preview.qr_url}</p>
              </div>
            )}
            <button className="mt-4 w-full rounded-xl bg-[#8b2e1f] py-2.5 text-white">{editing ? "Save table" : "Add table"}</button>
          </form>

          <form onSubmit={addMany} className="rounded-3xl bg-white p-5">
            <h2 className="font-display text-xl">Add several tables</h2>
            <p className="mt-1 text-sm opacity-50">Grow the floor by count. Numbers fill the next free T1, T2, … slot.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-sm">
                How many
                <input type="number" min={1} max={80} className={field} value={bulk.count} onChange={(e) => setBulk({ ...bulk, count: Number(e.target.value) })} />
              </label>
              <label className="grid gap-1 text-sm">
                Seats each
                <input type="number" min={1} className={field} value={bulk.seats} onChange={(e) => setBulk({ ...bulk, seats: Number(e.target.value) })} />
              </label>
              <label className="grid gap-1 text-sm">
                Zone
                <input className={field} list="zones" value={bulk.zone} onChange={(e) => setBulk({ ...bulk, zone: e.target.value })} />
              </label>
              <label className="grid gap-1 text-sm">
                Number prefix
                <input className={field} value={bulk.prefix} onChange={(e) => setBulk({ ...bulk, prefix: e.target.value })} />
              </label>
            </div>
            <button className="mt-4 w-full rounded-xl bg-[#1c1410] py-2.5 text-white">Add {bulk.count} tables</button>
          </form>
        </aside>
      </div>
    </div>
  );
}
