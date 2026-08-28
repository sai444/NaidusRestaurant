import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Table } from "../types";

export default function StaffQR() {
  const [tables, setTables] = useState<Table[]>([]);
  useEffect(() => {
    api.tables().then(setTables);
  }, []);

  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Table QR cards</h1>
          <p className="text-sm opacity-60">Print and stand these on each table. Scanning opens the coded menu and games. Edit barcodes from the tables dashboard.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/staff/tables" className="rounded-full bg-black/10 px-4 py-2">
            Edit tables
          </Link>
          <button onClick={() => window.print()} className="rounded-full bg-[#1c1410] px-4 py-2 text-white">
            Print cards
          </button>
        </div>
      </div>
      <div className="print-area grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {tables.map((t) => (
          <article key={t.id} className="rounded-3xl border border-black/10 bg-white p-6 text-center">
            <p className="text-xs tracking-[0.35em] text-[#c9a227]">NAIDU'S</p>
            <h2 className="font-display mt-1 text-4xl">{t.number}</h2>
            <p className="text-sm opacity-60">
              {t.name} · {t.seats} seats · {t.zone}
            </p>
            <img src={`/api/tables/${t.id}/qr?v=${t.qr_token}`} alt={`QR ${t.number}`} className="mx-auto my-4 h-48 w-48" />
            <p className="text-xs">Scan for menu · order · Ludo &amp; games</p>
            <p className="mt-2 font-mono text-xs tracking-widest">{t.qr_token}</p>
            <p className="mt-1 break-all font-mono text-[10px] opacity-50">{t.qr_url}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
