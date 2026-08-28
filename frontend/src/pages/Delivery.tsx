import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, coinOff, coinsFromBill, rupee } from "../api";
import type { CartLine, Category, Offer, Order, Settings } from "../types";
import PublicHeader from "./PublicHeader";
import MenuPicker from "./MenuPicker";
import OrderTrack from "./OrderTrack";
import { updateStoredUser, useAuthUser } from "../auth";
import { rememberOrder, whatsappHref } from "../whatsapp";

function quote(settings: Settings | null, offers: Offer[], subtotal: number, code: string) {
  const waiver = offers.find(
    (o) =>
      o.waives_delivery &&
      o.is_active &&
      (o.applies_to === "all" || o.applies_to === "delivery") &&
      subtotal >= o.min_order,
  );
  const typed = offers.find((o) => o.code && o.code === code && !o.waives_delivery);
  let discount = 0;
  if (typed && subtotal >= typed.min_order) {
    discount = typed.discount_amount || Math.round((subtotal * typed.discount_percent) / 100);
  }
  const fee = waiver ? 0 : settings?.delivery_fee ?? 0;
  return { fee, discount, waiver };
}

export default function Delivery() {
  const user = useAuthUser();
  const [menu, setMenu] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [ok, setOk] = useState<Order | null>(null);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    guest_name: "",
    phone: "",
    address: "",
    notes: "",
    offer_code: "",
  });
  const [useCoins, setUseCoins] = useState(true);

  useEffect(() => {
    api.menu().then(setMenu);
    api.settings().then(setSettings);
    api.offers(true).then(setOffers);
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
  const pricing = useMemo(
    () => quote(settings, offers, subtotal, form.offer_code),
    [settings, offers, subtotal, form.offer_code],
  );
  const spend = settings?.coin_spend_rupees || 100;
  const value = settings?.coin_value_rupees || 1;
  const wallet = user?.coins ?? 0;
  const maxCoins = Math.min(wallet, Math.max(0, Math.floor((subtotal - pricing.discount) / value)));
  const coins = user && useCoins ? maxCoins : 0;
  const payable = Math.max(0, subtotal - pricing.discount - coinOff(coins, value)) + pricing.fee;
  const earn = user ? coinsFromBill(payable, spend) : 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const order = await api.placeDelivery({
        ...form,
        coins,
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
      setErr(error instanceof Error ? error.message : "Could not place delivery");
    }
  }

  if (settings && !settings.delivery_enabled) {
    const chat = whatsappHref(settings.whatsapp || settings.phone, "Hi, is home delivery available tonight?");
    return (
      <div className="min-h-screen bg-[#f6efe4]">
        <PublicHeader />
        <p className="px-6">
          Home delivery is paused. Please book a table or{" "}
          {chat ? (
            <a className="text-[#8b2e1f]" href={chat} target="_blank" rel="noreferrer">
              WhatsApp us
            </a>
          ) : (
            `call ${settings.phone}`
          )}
          .
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6efe4]">
      <PublicHeader />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-20 sm:px-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[#8b2e1f]">Home delivery</p>
          <h1 className="font-display mt-2 text-4xl">Andhra kitchen, to your door.</h1>
          <p className="mt-2 text-sm text-[#3a241c]/70">
            Min {rupee(settings?.delivery_min_order || 0)} · Delivery {rupee(settings?.delivery_fee || 0)} ·{" "}
            {settings?.delivery_areas}
          </p>
          {pricing.waiver && subtotal > 0 && (
            <p className="mt-2 text-sm text-[#2f5d3a]">Free delivery auto-applied over {rupee(pricing.waiver.min_order)}.</p>
          )}
          <div className="mt-8">
            <MenuPicker menu={menu} cart={cart} setCart={setCart} />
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
              <h2 className="font-display text-2xl">Checkout</h2>
              {cart.map((l) => (
                <div key={l.menu_item_id} className="flex justify-between text-sm">
                  <span>
                    {l.quantity}× {l.name}
                  </span>
                  <span>{rupee(l.price * l.quantity)}</span>
                </div>
              ))}
              {!cart.length && <p className="text-sm opacity-50">Add dishes from the coded menu.</p>}
              <p className="flex justify-between text-sm">
                <span>Subtotal</span>
                <span>{rupee(subtotal)}</span>
              </p>
              {pricing.discount > 0 && (
                <p className="flex justify-between text-sm text-[#2f5d3a]">
                  <span>Offer {form.offer_code}</span>
                  <span>-{rupee(pricing.discount)}</span>
                </p>
              )}
              <p className="flex justify-between text-sm opacity-70">
                <span>Delivery</span>
                <span>{pricing.fee === 0 && subtotal > 0 ? "Free" : rupee(pricing.fee)}</span>
              </p>
              {user ? (
                <label className="flex items-start gap-2 rounded-xl bg-[#f6efe4] p-3 text-sm">
                  <input type="checkbox" className="mt-1" checked={useCoins} onChange={(e) => setUseCoins(e.target.checked)} disabled={!maxCoins} />
                  <span>
                    Use {maxCoins} coins (−{rupee(coinOff(maxCoins, value))}). Wallet {wallet}. This bill will earn about {earn} coin
                    {earn === 1 ? "" : "s"}.
                  </span>
                </label>
              ) : (
                <p className="rounded-xl bg-[#f6efe4] p-3 text-sm">
                  <Link to="/login" className="text-[#8b2e1f]">
                    Sign in
                  </Link>{" "}
                   to earn 1 coin per ₹{spend} on this bill. Each coin is ₹{value} off next time.
                </p>
              )}
              {coins > 0 && (
                <p className="flex justify-between text-sm text-[#2f5d3a]">
                  <span>Coins</span>
                  <span>−{rupee(coinOff(coins, value))}</span>
                </p>
              )}
              <input
                required
                placeholder="Name"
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
              <textarea
                required
                placeholder="Delivery address"
                className="rounded-xl border border-black/10 px-3 py-2"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
              <input
                placeholder="Food offer code (optional)"
                className="rounded-xl border border-black/10 px-3 py-2 uppercase"
                value={form.offer_code}
                onChange={(e) => setForm({ ...form, offer_code: e.target.value.toUpperCase() })}
              />
              <textarea
                placeholder="Notes for the kitchen"
                className="rounded-xl border border-black/10 px-3 py-2"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
              {offers
                .filter((o) => o.applies_to === "all" || o.applies_to === "delivery")
                .slice(0, 3)
                .map((o) => (
                  <p key={o.id} className="text-xs opacity-60">
                    {o.badge}: {o.waives_delivery ? `auto over ${rupee(o.min_order)}` : o.code}
                  </p>
                ))}
              {err && <p className="text-sm text-[#8b2e1f]">{err}</p>}
              <button disabled={!cart.length} className="rounded-xl bg-[#8b2e1f] py-3 text-white disabled:opacity-40">
                Place delivery · {rupee(payable)}
              </button>
            </form>
          )}
        </aside>
      </main>
    </div>
  );
}
