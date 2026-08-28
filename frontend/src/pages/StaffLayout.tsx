import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { api, connectStaffWs } from "../api";
import type { WaiterCall } from "../types";
import { getUser, clearSession } from "../auth";

const links = [
  ["/staff", "Floor"],
  ["/staff/tables", "Tables"],
  ["/staff/kitchen", "Kitchen"],
  ["/staff/menu", "Menu"],
  ["/staff/offers", "Offers"],
  ["/staff/bookings", "Bookings"],
  ["/staff/orders", "Delivery"],
  ["/staff/team", "Team"],
  ["/staff/payroll", "Payroll"],
  ["/staff/books", "Books"],
  ["/staff/qr", "QR cards"],
  ["/staff/settings", "Settings"],
];

export default function StaffLayout() {
  const nav = useNavigate();
  const [calls, setCalls] = useState<WaiterCall[]>([]);

  useEffect(() => {
    const admin = getUser()?.role === "admin";
    if (!sessionStorage.getItem("naidus-staff") && !admin) {
      nav("/staff/login");
      return;
    }
    if (admin) sessionStorage.setItem("naidus-staff", "1");
    const load = () => api.calls().then(setCalls);
    load();
    const ws = connectStaffWs(() => load());
    const t = setInterval(load, 8000);
    return () => {
      ws.close();
      clearInterval(t);
    };
  }, [nav]);

  return (
    <div className="min-h-screen bg-[#f3ebe0]">
      <header className="flex flex-wrap items-center gap-4 border-b border-black/10 bg-[#1c1410] px-5 py-3 text-[#f6efe4]">
        <p className="font-display text-xl text-[#c9a227]">Naidu's</p>
        <nav className="flex flex-wrap gap-1 text-sm">
          {links.map(([to, label]) => (
            <NavLink
              key={label}
              to={to}
              end={to === "/staff"}
              className={({ isActive }) =>
                `rounded-full px-3 py-1.5 ${isActive ? "bg-[#8b2e1f]" : "hover:bg-white/10"}`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {calls.length > 0 && (
            <div className="flex items-center gap-2 rounded-full bg-[#8b2e1f] px-3 py-1 text-sm">
              <Bell size={14} /> {calls.length} call{calls.length > 1 ? "s" : ""}
            </div>
          )}
          <button
            className="text-sm opacity-70"
            onClick={() => {
              sessionStorage.removeItem("naidus-staff");
              clearSession();
              nav("/");
            }}
          >
            Sign out
          </button>
        </div>
      </header>
      {calls.length > 0 && (
        <div className="flex flex-wrap gap-2 bg-[#8b2e1f] px-5 py-2 text-sm text-white">
          {calls.map((c) => (
            <button
              key={c.id}
              className="rounded-full bg-white/15 px-3 py-1"
              onClick={() => api.ackCall(c.id).then(() => api.calls().then(setCalls))}
            >
              Table {c.table_number}: {c.message} · Ack
            </button>
          ))}
        </div>
      )}
      <main className="p-5">
        <Outlet />
      </main>
    </div>
  );
}
