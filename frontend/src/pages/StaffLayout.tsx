import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, Menu, X } from "lucide-react";
import { api, connectStaffWs } from "../api";
import type { WaiterCall } from "../types";
import { getUser, clearSession } from "../auth";
import { BrandLockup, brandName, useSettings } from "../settings";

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
  const loc = useLocation();
  const { settings } = useSettings();
  const [calls, setCalls] = useState<WaiterCall[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [loc.pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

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

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-full px-3 py-2 text-sm ${isActive ? "bg-[#8b2e1f] text-white" : "hover:bg-white/10"}`;

  return (
    <div className="min-h-dvh bg-[#f3ebe0]">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#1c1410] text-[#f6efe4] safe-top">
        <div className="flex items-center gap-3 px-3 py-2.5 sm:px-5">
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-full bg-white/10 xl:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open staff menu"
          >
            <Menu size={18} />
          </button>
          <BrandLockup variant="staff" dark />
          <nav className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto scroll-hide xl:flex">
            {links.map(([to, label]) => (
              <NavLink key={label} to={to} end={to === "/staff"} className={itemClass}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {calls.length > 0 && (
              <div className="flex items-center gap-1.5 rounded-full bg-[#8b2e1f] px-2.5 py-1 text-xs sm:text-sm">
                <Bell size={14} /> {calls.length}
              </div>
            )}
            <button
              className="hidden text-sm opacity-70 sm:block"
              onClick={() => {
                sessionStorage.removeItem("naidus-staff");
                clearSession();
                nav("/");
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <button className="absolute inset-0 bg-black/50" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(18rem,86vw)] flex-col bg-[#1c1410] text-[#f6efe4] safe-top shadow-2xl">
            <div className="flex items-center justify-between px-4 py-4">
              <p className="font-display text-xl text-[#c9a227]">{brandName(settings)}</p>
              <button
                type="button"
                className="grid h-11 w-11 place-items-center rounded-full bg-white/10"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>
            <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-6">
              {links.map(([to, label]) => (
                <NavLink key={label} to={to} end={to === "/staff"} className={itemClass}>
                  {label}
                </NavLink>
              ))}
              <button
                className="mt-4 rounded-full px-3 py-2 text-left text-sm opacity-70"
                onClick={() => {
                  sessionStorage.removeItem("naidus-staff");
                  clearSession();
                  nav("/");
                }}
              >
                Sign out
              </button>
            </nav>
          </div>
        </div>
      )}

      {calls.length > 0 && (
        <div className="flex gap-2 overflow-x-auto scroll-hide bg-[#8b2e1f] px-3 py-2 text-sm text-white sm:flex-wrap sm:px-5">
          {calls.map((c) => (
            <button
              key={c.id}
              className="shrink-0 rounded-full bg-white/15 px-3 py-2"
              onClick={() => api.ackCall(c.id).then(() => api.calls().then(setCalls))}
            >
              Table {c.table_number}: {c.message} · Ack
            </button>
          ))}
        </div>
      )}
      <main className="p-3 pb-safe sm:p-5">
        <Outlet />
      </main>
    </div>
  );
}
