import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bell, Gamepad2, Receipt, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { api, coinOff, coinsFromBill, connectTableWs, rupee } from "../api";
import type { Booking, CartLine, Category, GameRoom, MenuItem, Offer, Order, Table, User } from "../types";
import GuestGames from "./GuestGames";
import { getUser, updateStoredUser, useAuthUser } from "../auth";
import { brandName, useSettings } from "../settings";

type Tab = "menu" | "orders" | "games" | "bill";

export default function GuestTable() {
  const { token = "" } = useParams();
  const user = useAuthUser();
  const { settings } = useSettings();
  const [table, setTable] = useState<Table | null>(null);
  const [menu, setMenu] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [tab, setTab] = useState<Tab>("menu");
  const [code, setCode] = useState("");
  const [name, setName] = useState(getUser()?.name || localStorage.getItem("naidus-name") || "");
  const [hit, setHit] = useState<MenuItem | null>(null);
  const [msg, setMsg] = useState("");
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [err, setErr] = useState("");
  const [offers, setOffers] = useState<Offer[]>([]);
  const [checkPhone, setCheckPhone] = useState(getUser()?.phone || "");
  const [reservations, setReservations] = useState<Booking[]>([]);
  const [seated, setSeated] = useState<Booking | null>(null);

  const load = () => {
    api.tableOrders(token).then(setOrders).catch(() => setOrders([]));
    api.game(token).then(setRoom).catch(() => {});
  };

  const lookupBookings = (phone = checkPhone) => {
    api.checkins(token, phone).then(setReservations).catch(() => setReservations([]));
  };

  useEffect(() => {
    api.tableByToken(token).then(setTable).catch(() => setErr("This QR is not on the floor."));
    api.menu().then(setMenu);
    api.offers(true).then(setOffers).catch(() => {});
    load();
    lookupBookings(getUser()?.phone || "");
    const ws = connectTableWs(token, (data: unknown) => {
      const msg = data as { type?: string; room?: GameRoom };
      if (msg?.type === "game" && msg.room) setRoom(msg.room);
      api.tableOrders(token).then(setOrders).catch(() => setOrders([]));
    });
    return () => ws.close();
  }, [token]);

  useEffect(() => {
    if (tab !== "games") return;
    const who = name.trim();
    if (!who) return;
    api.play(token, "join", { name: who }).then(setRoom).catch(() => {});
  }, [tab, token]);

  const openOrder = orders.find((o) => ["open", "sent", "preparing", "served", "billed"].includes(o.status));
  const cartTotal = cart.reduce((s, l) => s + l.price * l.quantity, 0);

  function add(item: MenuItem) {
    setCart((prev) => {
      const found = prev.find((l) => l.menu_item_id === item.id);
      if (found) return prev.map((l) => (l.menu_item_id === item.id ? { ...l, quantity: l.quantity + 1 } : l));
      return [...prev, { menu_item_id: item.id, name: item.name, price: item.price, quantity: 1, notes: "", code: item.code }];
    });
    setMsg(`${item.name} added`);
  }

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    try {
      const item = await api.itemByCode(code.trim());
      setHit(item);
      setMsg("");
    } catch {
      setHit(null);
      setMsg("No dish with that code");
    }
  }

  async function checkIn(bookingId?: number) {
    try {
      const booking = await api.checkin(token, { phone: checkPhone, booking_id: bookingId });
      setSeated(booking);
      setReservations([]);
      setMsg(`Welcome ${booking.guest_name} — you're checked in at this table.`);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Could not check in");
    }
  }

  async function sendOrder() {
    if (!cart.length) return;
    localStorage.setItem("naidus-name", name);
    await api.placeOrder(token, {
      guest_name: name || "Guest",
      items: cart.map((l) => ({ menu_item_id: l.menu_item_id, quantity: l.quantity, notes: l.notes })),
    });
    setCart([]);
    setTab("orders");
    load();
  }

  if (err) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#1c1410] text-[#f6efe4]">
        <p>{err}</p>
      </div>
    );
  }

  return (
    <div className={`min-h-dvh bg-[#f6efe4] ${tab === "games" ? "pb-safe" : "pb-32"}`}>
      <header className="sticky top-0 z-20 bg-[#1c1410] px-4 pt-3 text-[#f6efe4] safe-top sm:py-4">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] tracking-[0.3em] text-[#c9a227] sm:text-xs">TABLE {table?.number}</p>
            <h1 className="font-display truncate text-xl sm:text-2xl">{table?.name || brandName(settings)}</h1>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            {user ? (
              <Link to="/account" className="rounded-full border border-[#c9a227]/30 px-3 py-1.5 text-xs text-[#c9a227]">
                {user.coins ?? 0} coins
              </Link>
            ) : (
              <Link to="/login" className="rounded-full border border-[#c9a227]/30 px-3 py-1.5 text-xs text-[#c9a227]">
                Sign in
              </Link>
            )}
            <Link to="/book" className="text-[11px] text-[#c9a227]/80">
              Book
            </Link>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1 text-[11px] sm:mt-4 sm:text-xs">
          {(
            [
              ["menu", UtensilsCrossed, "Menu"],
              ["orders", Receipt, "Orders"],
              ["games", Gamepad2, "Games"],
              ["bill", ShoppingBag, "Bill"],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex min-h-12 flex-col items-center justify-center rounded-xl py-2 ${tab === id ? "bg-[#8b2e1f]" : "bg-white/5"}`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
        {tab === "menu" && menu.length > 0 && (
          <nav className="mt-3 flex gap-2 overflow-x-auto scroll-hide pb-3">
            {menu.map((cat) => (
              <a
                key={cat.id}
                href={`#guest-cat-${cat.id}`}
                className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs text-[#f6efe4]"
              >
                {cat.name}
              </a>
            ))}
          </nav>
        )}
      </header>

      {msg && tab === "games" && <p className="px-4 pt-3 text-sm text-[#8b2e1f]">{msg}</p>}

      {tab === "menu" && (
        <div className="px-4 py-4">
          {!seated && (
            <form
              className="mb-4 rounded-2xl bg-white p-4"
              onSubmit={(e) => {
                e.preventDefault();
                lookupBookings();
                checkIn();
              }}
            >
              <p className="text-xs uppercase tracking-widest text-[#8b2e1f]">Reservation check-in</p>
              <p className="mt-1 text-sm opacity-70">Enter the phone on your booking to sit at this table.</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  value={checkPhone}
                  onChange={(e) => setCheckPhone(e.target.value)}
                  placeholder="Phone on booking"
                  className="min-h-12 flex-1 rounded-xl border border-black/10 px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <button type="button" onClick={() => lookupBookings()} className="min-h-12 rounded-xl border px-3 text-sm">
                    Find
                  </button>
                  <button className="min-h-12 rounded-xl bg-[#8b2e1f] px-3 text-sm text-white">Check in</button>
                </div>
              </div>
              {reservations.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => checkIn(b.id)}
                  className="mt-2 block w-full rounded-xl bg-[#f6efe4] px-3 py-2 text-left text-sm"
                >
                  {b.guest_name} · {b.party_size} guests · {new Date(b.booked_for).toLocaleTimeString()} · {b.status}
                </button>
              ))}
            </form>
          )}
          {seated && (
            <p className="mb-4 rounded-2xl bg-[#2f5d3a] px-4 py-3 text-sm text-white">
              Checked in · {seated.guest_name} · {seated.party_size} guests
            </p>
          )}
          {offers[0] && (
            <Link to="/offers" className="mb-4 flex items-center justify-between rounded-2xl bg-[#1c1410] px-4 py-3 text-[#f6efe4]">
              <span>
                <span className="text-xs uppercase tracking-widest text-[#c9a227]">{offers[0].badge}</span>
                <span className="ml-2 text-sm">{offers[0].title}</span>
              </span>
              {offers[0].code && <span className="font-mono text-xs">{offers[0].code}</span>}
            </Link>
          )}
          <form onSubmit={lookup} className="flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Dish code · TD01"
              className="min-h-12 flex-1 rounded-xl border border-black/10 bg-white px-3 py-2"
            />
            <button className="min-h-12 rounded-xl bg-[#8b2e1f] px-4 text-white">Find</button>
          </form>
          {hit && (
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-white p-4">
              <div>
                <p className="text-xs text-[#8b2e1f]">{hit.code}</p>
                <p className="font-display text-xl">{hit.name}</p>
                <p className="text-sm opacity-70">{hit.description}</p>
              </div>
              <button onClick={() => add(hit)} className="rounded-full bg-[#c9a227] px-4 py-2 text-sm font-semibold">
                {rupee(hit.price)}
              </button>
            </div>
          )}
          {msg && <p className="mt-2 text-sm text-[#2f5d3a]">{msg}</p>}

          {menu.length > 0 && (
            <nav className="mb-2 hidden gap-2 overflow-x-auto pb-1 md:flex">
              {menu.map((cat) => (
                <a key={cat.id} href={`#guest-cat-${cat.id}`} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm text-[#8b2e1f] shadow-sm">
                  {cat.name}
                </a>
              ))}
            </nav>
          )}
          {menu.map((cat) => (
            <section id={`guest-cat-${cat.id}`} key={cat.id} className="mt-8 scroll-mt-36">
              <h2 className="font-display text-2xl text-[#8b2e1f]">{cat.name}</h2>
              {cat.subcategories.map((sub) => (
                <div key={sub.id} className="mt-4">
                  <h3 className="text-sm font-semibold uppercase tracking-widest opacity-60">{sub.name}</h3>
                  <div className="mt-3 grid gap-3">
                    {sub.items.map((item) => (
                      <article key={item.id} className="flex items-start justify-between gap-3 rounded-2xl bg-white p-3 sm:p-4">
                        {item.image_url && <img src={item.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${item.is_veg ? "bg-[#2f5d3a]" : "bg-[#8b2e1f]"}`} />
                            <p className="font-medium leading-snug">{item.name}</p>
                            <span className="rounded bg-black/5 px-1.5 text-[11px]">{item.code}</span>
                          </div>
                          <p className="mt-1 text-sm opacity-60">{item.description}</p>
                          <p className="mt-2 text-xs opacity-50">{"🌶".repeat(item.spice_level) || "Mild"}</p>
                        </div>
                        <button
                          disabled={!item.is_available}
                          onClick={() => add(item)}
                          className="min-h-11 shrink-0 rounded-full bg-[#1c1410] px-3 py-2 text-sm text-white disabled:opacity-40"
                        >
                          {rupee(item.price)}
                        </button>
                      </article>
                    ))}
                  </div>
                </div>
              ))}
              {cat.items.length > 0 && (
                <div className="mt-3 grid gap-3">
                  {cat.items.map((item) => (
                    <article key={item.id} className="flex items-start justify-between gap-3 rounded-2xl bg-white p-3 sm:p-4">
                      {item.image_url && <img src={item.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${item.is_veg ? "bg-[#2f5d3a]" : "bg-[#8b2e1f]"}`} />
                          <p className="font-medium leading-snug">{item.name}</p>
                          <span className="rounded bg-black/5 px-1.5 text-[11px]">{item.code}</span>
                        </div>
                        <p className="mt-1 text-sm opacity-60">{item.description}</p>
                        <p className="mt-2 text-xs opacity-50">{"🌶".repeat(item.spice_level) || "Mild"}</p>
                      </div>
                      <button
                        disabled={!item.is_available}
                        onClick={() => add(item)}
                        className="min-h-11 shrink-0 rounded-full bg-[#1c1410] px-3 py-2 text-sm text-white disabled:opacity-40"
                      >
                        {rupee(item.price)}
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {tab === "orders" && (
        <div className="space-y-4 px-4 py-4">
          {!orders.length && <p className="opacity-60">Nothing sent to the kitchen yet.</p>}
          {orders.map((order) => (
            <div key={order.id} className="rounded-2xl bg-white p-4">
              <div className="flex justify-between text-sm">
                <span>Order #{order.id}</span>
                <span className="uppercase text-[#8b2e1f]">{order.status}</span>
              </div>
              {order.items.map((i) => (
                <div key={i.id} className="mt-2 flex justify-between text-sm">
                  <span>
                    {i.quantity}× {i.name}
                  </span>
                  <span className="opacity-60">{i.status}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {tab === "games" && (
        <GuestGames
          token={token}
          room={room}
          name={name}
          setName={setName}
          tableLabel={table ? `${table.number} · ${table.name}` : undefined}
          onPlay={async (action, payload = {}) => {
            const who = name.trim() || "Guest";
            localStorage.setItem("naidus-name", who);
            if (who !== name) setName(who);
            try {
              setRoom(await api.play(token, action, { ...payload, name: who }));
            } catch (error) {
              setMsg(error instanceof Error ? error.message : "Could not play");
            }
          }}
        />
      )}

      {tab === "bill" && (
        <div className="px-4 py-4">
          {!openOrder && <p className="opacity-60">No running bill on this table.</p>}
          {openOrder && (
            <TableBill
              order={openOrder}
              user={user}
              onOrder={(order) => setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)])}
            />
          )}
        </div>
      )}

      {tab !== "games" && (
      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-black/10 bg-white/95 p-3 backdrop-blur safe-bottom">
        <div className="mx-auto grid max-w-lg grid-cols-[1fr_auto] gap-2 sm:flex sm:items-center">
          <input
            placeholder="Your name"
            className="min-h-12 rounded-xl border border-black/10 px-3 py-2 text-base sm:w-32 sm:text-sm"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            onClick={() => api.callWaiter(token, `${name || "Table"} needs a waiter`).then(() => setMsg("Waiter called"))}
            className="grid h-12 w-12 place-items-center rounded-xl border border-black/10"
            title="Call waiter"
          >
            <Bell size={18} />
          </button>
          <button
            disabled={!cart.length}
            onClick={sendOrder}
            className="col-span-2 min-h-12 rounded-xl bg-[#8b2e1f] py-3 text-sm font-semibold text-white disabled:opacity-40 sm:col-auto sm:flex-1"
          >
            Send {cart.length ? `· ${cart.reduce((s, l) => s + l.quantity, 0)} · ${rupee(cartTotal)}` : "kitchen"}
          </button>
        </div>
        {cart.length > 0 && (
          <div className="mx-auto mt-2 max-w-lg truncate text-xs opacity-70">
            {cart.map((l) => `${l.quantity}× ${l.name}`).join(" · ")}
          </div>
        )}
      </footer>
      )}
    </div>
  );
}

function TableBill({
  order,
  user,
  onOrder,
}: {
  order: Order;
  user: User | null;
  onOrder: (order: Order) => void;
}) {
  const { settings } = useSettings();
  const spend = settings?.coin_spend_rupees || 100;
  const value = settings?.coin_value_rupees || 1;
  const subtotal = order.items.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const used = order.coins_used || 0;
  const wallet = (user?.coins ?? 0) + used;
  const maxCoins = Math.min(wallet, Math.max(0, Math.floor((subtotal - (order.discount || 0)) / value)));
  const earn = user ? coinsFromBill(Math.max(0, subtotal - coinOff(used, value)), spend) : 0;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function apply(coins: number) {
    setBusy(true);
    setErr("");
    try {
      const next = await api.applyCoins(order.id, coins);
      onOrder(next);
      updateStoredUser(await api.me());
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not use coins");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-4">
      {order.items.map((i) => (
        <div key={i.id} className="flex justify-between py-1">
          <span>
            {i.quantity}× {i.name}
          </span>
          <span>{rupee(i.unit_price * i.quantity)}</span>
        </div>
      ))}
      {used > 0 && (
        <p className="mt-2 flex justify-between text-sm text-[#2f5d3a]">
          <span>Coins</span>
          <span>−{rupee(coinOff(used, value))}</span>
        </p>
      )}
      <p className="mt-4 text-right font-display text-2xl">{rupee(Math.max(0, subtotal - coinOff(used, value)))}</p>
      <p className="text-right text-xs opacity-50">Taxes added at the counter when the bill is printed.</p>
      {user ? (
        <div className="mt-4 rounded-xl bg-[#f6efe4] p-3 text-sm">
          <p>
            Wallet {wallet} coins. This bill earns about {earn} coin{earn === 1 ? "" : "s"} when paid (₹{spend} = 1 coin = ₹{value}).
          </p>
          <div className="mt-3 flex gap-2">
            <button
              disabled={busy || !maxCoins}
              onClick={() => apply(maxCoins)}
              className="rounded-full bg-[#8b2e1f] px-3 py-1.5 text-xs text-white disabled:opacity-40"
            >
              Use {maxCoins} coins
            </button>
            {used > 0 && (
              <button disabled={busy} onClick={() => apply(0)} className="rounded-full border px-3 py-1.5 text-xs">
                Don’t use coins
              </button>
            )}
          </div>
          {err && <p className="mt-2 text-[#8b2e1f]">{err}</p>}
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-[#f6efe4] p-3 text-sm">
          <Link to="/login" className="text-[#8b2e1f]">
            Sign in
          </Link>{" "}
          to earn 1 coin per ₹{spend} on this bill. Each coin is ₹{value} off next time.
        </p>
      )}
    </div>
  );
}
