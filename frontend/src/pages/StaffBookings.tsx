import { useEffect, useState } from "react";
import { api, connectStaffWs } from "../api";
import type { Booking, Table } from "../types";

export default function StaffBookings() {
  const [rows, setRows] = useState<Booking[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const load = () => Promise.all([api.bookings(), api.tables()]).then(([b, t]) => {
    setRows(b);
    setTables(t);
  });
  useEffect(() => {
    load();
    const ws = connectStaffWs(load);
    return () => ws.close();
  }, []);

  return (
    <div>
      <h1 className="font-display text-3xl">Bookings</h1>
      <div className="mt-4 overflow-hidden rounded-3xl bg-white">
        {rows.map((b) => (
          <div key={b.id} className="grid gap-2 border-b border-black/5 p-4 md:grid-cols-[1fr_auto]">
            <div>
              <p className="font-medium">
                {b.guest_name} · {b.party_size} guests
              </p>
              <p className="text-sm opacity-60">
                {new Date(b.booked_for).toLocaleString()} · {b.phone} · {b.table_number || "unassigned"}
              </p>
              {b.notes && <p className="text-sm">{b.notes}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="rounded-xl border px-2 py-1 text-sm"
                value={b.table_id || ""}
                onChange={(e) => api.patchBooking(b.id, { status: b.status, table_id: Number(e.target.value) }).then(load)}
              >
                <option value="">Table</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.number}
                  </option>
                ))}
              </select>
              {["confirmed", "seated", "completed", "cancelled"].map((s) => (
                <button
                  key={s}
                  onClick={() => api.patchBooking(b.id, { status: s, table_id: b.table_id }).then(load)}
                  className={`rounded-full px-3 py-1 text-xs capitalize ${b.status === s ? "bg-[#8b2e1f] text-white" : "bg-black/5"}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
