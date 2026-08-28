import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QrCode, CalendarHeart, UtensilsCrossed, Gamepad2, Truck, PartyPopper, Tag } from "lucide-react";
import { api } from "../api";
import type { Offer, Settings } from "../types";
import PublicHeader from "./PublicHeader";
import { brandName } from "../settings";
import { whatsappHref } from "../whatsapp";

export default function Landing() {
  const [demo, setDemo] = useState("/book");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  useEffect(() => {
    api.tables().then((tables) => {
      if (tables[0]) setDemo(`/t/${tables[0].qr_token}`);
    });
    api.settings().then(setSettings);
    api.offers(true).then(setOffers);
  }, []);
  return (
    <div className="min-h-screen bg-[#1c1410] text-[#f6efe4]">
      <PublicHeader dark />

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 sm:px-6 sm:py-16 md:grid-cols-2">
        <div>
          <p className="mb-3 text-sm text-[#c9a227] sm:text-base">{settings?.tagline || "Andhra kitchen · courtyard tables"}</p>
          <h2 className="font-display text-[2.4rem] leading-[1.05] sm:text-5xl md:text-6xl">
            Gongura on the table.
            <span className="block text-[#c9a227]">Games in the courtyard.</span>
          </h2>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-[#f6efe4]/70 sm:mt-6 sm:text-base">
            Scan the QR on your table for the coded menu, order without waiting, or send dum home. Party trays for 15+ with
            a day’s notice.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-2 sm:mt-8 sm:flex sm:flex-wrap sm:gap-3">
            <Link to="/book" className="rounded-full bg-[#c9a227] px-6 py-3.5 text-center font-semibold text-[#1c1410]">
              Reserve tonight
            </Link>
            <Link to="/delivery" className="rounded-full border border-white/20 px-6 py-3.5 text-center">
              Home delivery
            </Link>
            {settings && whatsappHref(settings.whatsapp || settings.phone) && (
              <a
                href={whatsappHref(settings.whatsapp || settings.phone, `Hi ${brandName(settings)}, I'd like to order / book a table.`)}
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-[#25D366] px-6 py-3.5 text-center text-[#1c1410]"
              >
                WhatsApp
              </a>
            )}
            <Link to={demo} className="rounded-full border border-white/20 px-6 py-3.5 text-center">
              Open a table (demo QR)
            </Link>
          </div>
          {settings && <p className="mt-4 text-sm text-white/50">{settings.hours} · {settings.phone}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          {[
            ["Karampodi Dosa", "Tiffins"],
            ["Gongura Chicken", "Andhra"],
            ["Dum Biryani", "Slow cook"],
            ["Qubani ka Meetha", "Dessert"],
          ].map(([title, tag]) => (
            <div key={title} className="rounded-3xl bg-[#3a241c] p-4 sm:p-5">
              <p className="text-[10px] uppercase tracking-widest text-[#c9a227] sm:text-xs">{tag}</p>
              <p className="mt-6 font-display text-xl sm:mt-8 sm:text-2xl">{title}</p>
            </div>
          ))}
        </div>
      </section>

      {offers.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
          <div className="flex items-end justify-between">
            <h3 className="font-display text-2xl text-[#c9a227]">Live offers</h3>
            <Link to="/offers" className="text-sm text-white/60">
              All offers →
            </Link>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {offers.slice(0, 3).map((o) => (
              <Link key={o.id} to="/offers" className="rounded-2xl border border-white/10 p-5">
                <p className="text-xs uppercase tracking-widest text-[#c9a227]">{o.badge}</p>
                <p className="mt-2 font-display text-xl">{o.title}</p>
                {o.code && <p className="mt-2 font-mono text-sm">{o.code}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto grid max-w-6xl gap-3 px-4 pb-10 sm:px-6 md:grid-cols-3">
        {[
          [Tag, "Offers", "Weekday tiffins, free delivery over ₹799, party platters.", "/offers"],
          [Truck, "Home delivery", "Coded menu to Banjara, Jubilee, Gachibowli and Madhapur.", "/delivery"],
          [PartyPopper, "Party orders", "Banquet trays from 15 guests. Book a day ahead.", "/party"],
        ].map(([Icon, title, copy, to]) => (
          <Link key={String(title)} to={to as string} className="rounded-2xl bg-[#3a241c] p-5">
            <Icon className="mb-4 text-[#c9a227]" />
            <h3 className="font-display text-xl">{title as string}</h3>
            <p className="mt-2 text-sm text-white/60">{copy as string}</p>
          </Link>
        ))}
      </section>

      <section id="how" className="mx-auto grid max-w-6xl gap-3 px-4 pb-24 sm:gap-6 sm:px-6 md:grid-cols-4">
        {[
          [QrCode, "Scan table QR", "Each table has a unique code. We know who you are the moment you sit."],
          [UtensilsCrossed, "Coded menu", "Order by dish code (TD01, AM01) or browse the full digital menu."],
          [CalendarHeart, "Book by QR", "Reserve a table, then scan the same QR at the table to check in."],
          [Gamepad2, "Play while you wait", "Ludo, snakes & ladders, hand cricket, trivia, and a who-pays spinner — live on the table QR."],
        ].map(([Icon, title, copy]) => (
          <div key={String(title)} className="rounded-2xl border border-white/10 p-5">
            <Icon className="mb-4 text-[#c9a227]" />
            <h3 className="font-display text-xl">{title as string}</h3>
            <p className="mt-2 text-sm text-white/60">{copy as string}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
