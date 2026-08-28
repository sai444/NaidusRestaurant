import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { api } from "../api";
import { clearSession, useAuthUser } from "../auth";
import { BrandLockup, brandName, useSettings } from "../settings";
import { whatsappHref } from "../whatsapp";

const links = [
  ["/offers", "Offers"],
  ["/delivery", "Delivery"],
  ["/party", "Party orders"],
  ["/book", "Book a table"],
];

export default function PublicHeader({ dark = false }: { dark?: boolean }) {
  const user = useAuthUser();
  const loc = useLocation();
  const { settings } = useSettings();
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

  async function signOut() {
    try {
      await api.logoutAccount();
    } catch {
      /* token already gone */
    }
    clearSession();
    sessionStorage.removeItem("naidus-staff");
    setOpen(false);
  }

  const pill = dark ? "border-[#c9a227]/40 hover:bg-[#c9a227]/10" : "border-black/10 bg-white hover:bg-[#c9a227]/10";
  const wa = settings ? whatsappHref(settings.whatsapp || settings.phone, `Hi ${brandName(settings)}`) : "";

  const navItems = (
    <>
      {links.map(([to, label]) => (
        <Link key={to} to={to} className={`rounded-full border px-4 py-2.5 text-center ${pill}`}>
          {label}
        </Link>
      ))}
      {wa && (
        <a href={wa} target="_blank" rel="noreferrer" className={`rounded-full border px-4 py-2.5 text-center ${pill}`}>
          WhatsApp
        </a>
      )}
      {user ? (
        <>
          <Link to="/account" className={`rounded-full border px-4 py-2.5 text-center ${pill}`}>
            {user.name.split(" ")[0]}
            <span className="ml-2 text-[11px] text-[#c9a227]">{user.coins ?? 0} coins</span>
          </Link>
          {user.role === "admin" && (
            <Link to="/staff/menu" className="rounded-full bg-[#8b2e1f] px-4 py-2.5 text-center text-white">
              Admin
            </Link>
          )}
          <button onClick={signOut} className={`rounded-full border px-4 py-2.5 ${pill}`}>
            Sign out
          </button>
        </>
      ) : (
        <>
          <Link to="/login" className={`rounded-full border px-4 py-2.5 text-center ${pill}`}>
            Sign in
          </Link>
          <Link to="/signup" className="rounded-full bg-[#8b2e1f] px-4 py-2.5 text-center text-white">
            Sign up
          </Link>
          <Link to="/staff/login" className={`rounded-full border px-4 py-2.5 text-center ${pill}`}>
            Staff
          </Link>
        </>
      )}
    </>
  );

  return (
    <header
      className={`sticky top-0 z-40 ${dark ? "bg-[#1c1410]/90 text-[#f6efe4]" : "bg-[#f6efe4]/90 text-[#1c1410]"} safe-top backdrop-blur-md`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <Link to="/" className="min-w-0">
          <BrandLockup variant="public" dark={dark} />
        </Link>
        <nav className="hidden flex-wrap items-center justify-end gap-2 text-sm lg:flex">{navItems}</nav>
        <button
          type="button"
          className={`grid h-11 w-11 place-items-center rounded-full border lg:hidden ${pill}`}
          onClick={() => setOpen(true)}
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-black/50" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div
            className={`absolute inset-y-0 right-0 flex w-[min(20rem,88vw)] flex-col ${dark ? "bg-[#1c1410] text-[#f6efe4]" : "bg-[#f6efe4]"} safe-top shadow-2xl`}
          >
            <div className="flex items-center justify-between px-5 py-4">
              <p className="font-display text-xl">Menu</p>
              <button
                type="button"
                className="grid h-11 w-11 place-items-center rounded-full border border-current/15"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>
            <nav className="flex flex-1 flex-col gap-2 overflow-y-auto px-5 pb-8 text-sm">{navItems}</nav>
          </div>
        </div>
      )}
    </header>
  );
}
