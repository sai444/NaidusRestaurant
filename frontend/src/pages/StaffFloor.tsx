import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, connectStaffWs } from "../api";
import type { Table } from "../types";

const colors: Record<string, string> = {
  available: "bg-[#2f5d3a] text-white",
  occupied: "bg-[#8b2e1f] text-white",
  reserved: "bg-[#c9a227] text-[#1c1410]",
  billing: "bg-[#1c1410] text-[#c9a227]",
};

export default function StaffFloor() {
  const [tables, setTables] = useState<Table[]>([]);
  const nav = useNavigate();

  const load = () => api.tables().then(setTables);
  useEffect(() => {
    load();
    const ws = connectStaffWs(load);
    return () => ws.close();
  }, []);

  const zones = [...new Set(tables.map((t) => t.zone))];
  const stats = useMemo(
    () => ({
      total: tables.length,
      available: tables.filter((t) => t.status === "available").length,
      occupied: tables.filter((t) => t.status === "occupied").length,
      reserved: tables.filter((t) => t.status === "reserved").length,
      billing: tables.filter((t) => t.status === "billing").length,
      seats: tables.reduce((n, t) => n + t.seats, 0),
    }),
    [tables],
  );

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl">Floor</h1>
          <p className="text-sm opacity-60">Tap a table to open billing. QR on each table opens the guest menu.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-2 text-xs">
            {Object.entries(colors).map(([k, c]) => (
              <span key={k} className={`rounded-full px-3 py-1 capitalize ${c}`}>
                {k}
              </span>
            ))}
          </div>
          <Link to="/staff/tables" className="rounded-full bg-[#1c1410] px-4 py-2 text-sm text-white">
            Manage tables
          </Link>
        </div>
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
      {zones.map((zone) => (
        <section key={zone} className="mb-8">
          <h2 className="mb-3 text-sm uppercase tracking-widest opacity-50">{zone}</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {tables
              .filter((t) => t.zone === zone)
              .map((t) => (
                <button
                  key={t.id}
                  onClick={() => nav(`/staff/pos/${t.id}`)}
                  className={`rounded-3xl p-5 text-left shadow-sm ${colors[t.status] || colors.available}`}
                >
                  <p className="text-xs opacity-80">{t.name}</p>
                  <p className="font-display text-4xl">{t.number}</p>
                  <p className="mt-4 text-sm">{t.seats} seats</p>
                </button>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
