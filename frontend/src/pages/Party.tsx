import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, coinOff, coinsFromBill, rupee } from "../api";
import type { CartLine, Category, Order, Settings } from "../types";
import PublicHeader from "./PublicHeader";
import MenuPicker from "./MenuPicker";
import OrderTrack from "./OrderTrack";
import { updateStoredUser, useAuthUser } from "../auth";
import { rememberOrder } from "../whatsapp";

export default function Party() {
  const user = useAuthUser();
  const [menu, setMenu] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [ok, setOk] = useState<Order | null>(null);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    guest_name: "",
    phone: "",
    address: "",
    notes: "",
    offer_code: "",
    guest_count: 25,
    scheduled_for: "",
  });
  const [useCoins, setUseCoins] = useState(true);

  useEffect(() => {
    api.menu().then(setMenu);
    api.settings().then(setSettings);
  }, []);

  useEffect(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      guest_name: f.guest_name || user.name,
      phone: f.phone || user.phone,
      address: f.address || user.address,
    }));
  }, [user]);

  const subtotal = cart.reduce((s, l) => s + l.price * l.quantity, 0);
  const spend = settings?.coin_spend_rupees || 100;
  const value = settings?.coin_value_rupees || 1;
  const wallet = user?.coins ?? 0;
  const maxCoins = Math.min(wallet, Math.max(0, Math.floor(subtotal / value)));
  const coins = user && useCoins ? maxCoins : 0;
  const payable = Math.max(0, subtotal - coinOff(coins, value));
  const earn = user ? coinsFromBill(payable, spend) : 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const order = await api.placeParty({
        ...form,
        coins,
        guest_count: Number(form.guest_count),
        scheduled_for: new Date(form.scheduled_for).toISOString(),
        items: cart.map((l) => ({ menu_item_id: l.menu_item_id, quantity: l.quantity, notes: l.notes })),
      });
      rememberOrder(order.id);
      setOk(order);
      setCart([]);
      try {
        updateStoredUser(await api.me());
      } catch {
        /* keep local wallet */
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not place party order");
    }
  }

  if (settings && !settings.party_enabled) {
    return (
      <div className="min-h-screen bg-[#f6efe4]">
        <PublicHeader />
        <p className="px-6">Party orders are paused. Call {settings.phone} for banquet enquiries.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6efe4]">
      <PublicHeader />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-20 sm:px-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[#8b2e1f]">Party & banquet</p>
          <h1 className="font-display mt-2 text-4xl">Courtyard parties, office lunch, dum for the whole floor.</h1>
          <p className="mt-2 text-sm text-[#3a241c]/70">
            Minimum {settings?.party_min_guests || 15} guests · Book {settings?.party_lead_hours || 24} hours ahead ·
            Use PARTY15 if the cart is over ₹3,000.
          </p>
          <div className="mt-8">
            <MenuPicker menu={menu} cart={cart} setCart={setCart} step={5} />
          </div>
        </div>
        <aside className="h-fit rounded-3xl bg-white p-5 lg:sticky lg:top-6">
          {ok ? (
            <div>
              <OrderTrack orderId={ok.id} initial={ok} compact />
              <Link to={`/track/${ok.id}`} className="mt-4 inline-block text-sm text-[#8b2e1f]">
                Open live tracking →
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="grid gap-3">
              <h2 className="font-display text-2xl">Party details</h2>
              {cart.map((l) => (
                <div key={l.menu_item_id} className="flex justify-between text-sm">
                  <span>
                    {l.quantity}× {l.name}
                  </span>
                  <span>{rupee(l.price * l.quantity)}</span>
                </div>
              ))}
              <p className="text-right font-display text-2xl">{rupee(payable)}</p>
              {user ? (
                <label className="flex items-start gap-2 rounded-xl bg-[#f6efe4] p-3 text-sm">
                  <input type="checkbox" className="mt-1" checked={useCoins} onChange={(e) => setUseCoins(e.target.checked)} disabled={!maxCoins} />
                  <span>
                    Use {maxCoins} coins (−{rupee(coinOff(maxCoins, value))}). Wallet {wallet}. About {earn} coin{earn === 1 ? "" : "s"} back after the bill is paid.
                  </span>
                </label>
              ) : (
                <p className="rounded-xl bg-[#f6efe4] p-3 text-sm">
                  <Link to="/login" className="text-[#8b2e1f]">
                    Sign in
                  </Link>{" "}
                  to earn 1 coin per ₹{spend} on this bill. Each coin is ₹{value} off.
                </p>
              )}
              <input
                required
                placeholder="Organiser name"
                className="rounded-xl border border-black/10 px-3 py-2"
                value={form.guest_name}
                onChange={(e) => setForm({ ...form, guest_name: e.target.value })}
              />
              <input
                required
                placeholder="Phone"
                className="rounded-xl border border-black/10 px-3 py-2"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <label className="grid gap-1 text-sm">
                Guests
                <input
                  type="number"
                  min={settings?.party_min_guests || 15}
                  className="rounded-xl border border-black/10 px-3 py-2"
                  value={form.guest_count}
                  onChange={(e) => setForm({ ...form, guest_count: Number(e.target.value) })}
                />
              </label>
              <label className="grid gap-1 text-sm">
                Event date & time
                <input
                  required
                  type="datetime-local"
                  className="rounded-xl border border-black/10 px-3 py-2"
                  value={form.scheduled_for}
                  onChange={(e) => setForm({ ...form, scheduled_for: e.target.value })}
                />
              </label>
              <textarea
                required
                placeholder="Venue / delivery address"
                className="rounded-xl border border-black/10 px-3 py-2"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
              <input
                placeholder="Offer code PARTY15"
                className="rounded-xl border border-black/10 px-3 py-2 uppercase"
                value={form.offer_code}
                onChange={(e) => setForm({ ...form, offer_code: e.target.value.toUpperCase() })}
              />
              <textarea
                placeholder="Veg count, spice, disposable setup…"
                className="rounded-xl border border-black/10 px-3 py-2"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
              {err && <p className="text-sm text-[#8b2e1f]">{err}</p>}
              <button disabled={!cart.length} className="rounded-xl bg-[#8b2e1f] py-3 text-white disabled:opacity-40">
                Request party order
              </button>
            </form>
          )}
        </aside>
      </main>
    </div>
  );
}
