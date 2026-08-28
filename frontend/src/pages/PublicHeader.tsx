import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { clearSession, useAuthUser } from "../auth";
import type { Settings } from "../types";
import { whatsappHref } from "../whatsapp";

const links = [
  ["/offers", "Offers"],
  ["/delivery", "Delivery"],
  ["/party", "Party orders"],
  ["/book", "Book a table"],
];

export default function PublicHeader({ dark = false }: { dark?: boolean }) {
  const user = useAuthUser();
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    api.settings().then(setSettings).catch(() => undefined);
  }, []);

  async function signOut() {
    try {
      await api.logoutAccount();
    } catch {
      /* token already gone */
    }
    clearSession();
    sessionStorage.removeItem("naidus-staff");
  }

  const pill = dark ? "border-[#c9a227]/40 hover:bg-[#c9a227]/10" : "border-black/10 bg-white hover:bg-[#c9a227]/10";

  return (
    <header className={`mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-6 ${dark ? "text-[#f6efe4]" : ""}`}>
      <Link to="/">
        <p className={`text-xs tracking-[0.35em] ${dark ? "text-[#c9a227]" : "text-[#8b2e1f]"}`}>EST. NAGARI</p>
        <h1 className="font-display text-3xl">Naidu's</h1>
      </Link>
      <nav className="flex flex-wrap gap-2 text-sm">
        {links.map(([to, label]) => (
          <Link key={to} to={to} className={`rounded-full border px-4 py-2 ${pill}`}>
            {label}
          </Link>
        ))}
        {settings && whatsappHref(settings.whatsapp || settings.phone) && (
          <a
            href={whatsappHref(settings.whatsapp || settings.phone, "Hi Naidu's")}
            target="_blank"
            rel="noreferrer"
            className={`rounded-full border px-4 py-2 ${pill}`}
          >
            WhatsApp
          </a>
        )}
        {user ? (
          <>
            <Link to="/account" className={`rounded-full border px-4 py-2 ${pill}`}>
              {user.name.split(" ")[0]}
            </Link>
            {user.role === "admin" && (
              <Link to="/staff/menu" className="rounded-full bg-[#8b2e1f] px-4 py-2 text-white">
                Admin
              </Link>
            )}
            <button onClick={signOut} className={`rounded-full border px-4 py-2 ${pill}`}>
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className={`rounded-full border px-4 py-2 ${pill}`}>
              Sign in
            </Link>
            <Link to="/signup" className="rounded-full bg-[#8b2e1f] px-4 py-2 text-white">
              Sign up
            </Link>
            <Link to="/staff/login" className={`rounded-full border px-4 py-2 ${pill}`}>
              Staff
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
