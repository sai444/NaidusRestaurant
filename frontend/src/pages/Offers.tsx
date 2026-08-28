import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, rupee } from "../api";
import type { Offer, Settings } from "../types";
import PublicHeader from "./PublicHeader";
import { brandName } from "../settings";

export default function Offers() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    api.offers(true).then(setOffers);
    api.settings().then(setSettings);
  }, []);

  return (
    <div className="min-h-screen bg-[#f6efe4]">
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <p className="text-xs uppercase tracking-[0.3em] text-[#8b2e1f]">This week at {brandName(settings)}</p>
        <h1 className="font-display mt-2 text-5xl">Offers</h1>
        <p className="mt-3 max-w-xl text-[#3a241c]/70">
          Use the code on home delivery or party orders. Free delivery over ₹799 applies by itself — no code needed.
          Signed-in guests also earn 1 coin per ₹100 on a paid bill; each coin is ₹1 off.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {offers.map((o) => (
            <article key={o.id} className="rounded-3xl bg-white p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#c9a227]">{o.badge || o.applies_to}</p>
              <h2 className="font-display mt-2 text-3xl">{o.title}</h2>
              <p className="mt-3 text-sm text-[#3a241c]/70">{o.description}</p>
              <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
                {o.code && !o.waives_delivery && (
                  <span className="rounded-full bg-[#1c1410] px-3 py-1 font-mono text-white">
                    {o.code}
                  </span>
                )}
                {o.waives_delivery && (
                  <span className="rounded-full bg-[#2f5d3a] px-3 py-1 text-white">Auto over {rupee(o.min_order)}</span>
                )}
                {o.min_order > 0 && <span className="opacity-60">Min {rupee(o.min_order)}</span>}
                {o.valid_until && (
                  <span className="opacity-60">Till {new Date(o.valid_until).toLocaleDateString()}</span>
                )}
              </div>
              <div className="mt-5 flex gap-2">
                {(o.applies_to === "all" || o.applies_to === "delivery") && (
                  <Link to="/delivery" className="rounded-full bg-[#8b2e1f] px-4 py-2 text-sm text-white">
                    Order delivery
                  </Link>
                )}
                {(o.applies_to === "all" || o.applies_to === "party") && (
                  <Link to="/party" className="rounded-full border border-black/10 px-4 py-2 text-sm">
                    Party order
                  </Link>
                )}
              </div>
            </article>
          ))}
          {!offers.length && <p className="opacity-60">No live offers right now. Check back this weekend.</p>}
        </div>
        {settings && (
          <p className="mt-10 text-sm opacity-60">
            {settings.hours} · {settings.phone}
          </p>
        )}
      </main>
    </div>
  );
}
