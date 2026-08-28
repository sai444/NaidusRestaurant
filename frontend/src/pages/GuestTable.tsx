import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bell, Gamepad2, Receipt, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { api, connectTableWs, rupee } from "../api";
import type { Booking, CartLine, Category, GameRoom, MenuItem, Offer, Order, Table } from "../types";
import GuestGames from "./GuestGames";
import { getUser } from "../auth";

type Tab = "menu" | "orders" | "games" | "bill";

export default function GuestTable() {
  const { token = "" } = useParams();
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
    <div className={`min-h-screen bg-[#f6efe4] ${tab === "games" ? "pb-8" : "pb-28"}`}>
      <header className="sticky top-0 z-20 bg-[#1c1410] px-4 py-4 text-[#f6efe4]">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs tracking-[0.3em] text-[#c9a227]">TABLE {table?.number}</p>
            <h1 className="font-display text-2xl">{table?.name || "Naidu's"}</h1>
          </div>
          <Link to="/book" className="text-xs text-[#c9a227]">
            Book another
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-1 text-xs">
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
              className={`flex flex-col items-center rounded-xl py-2 ${tab === id ? "bg-[#8b2e1f]" : "bg-white/5"}`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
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
              <div className="mt-3 flex gap-2">
                <input
                  value={checkPhone}
                  onChange={(e) => setCheckPhone(e.target.value)}
                  placeholder="Phone on booking"
                  className="flex-1 rounded-xl border border-black/10 px-3 py-2"
                />
                <button type="button" onClick={() => lookupBookings()} className="rounded-xl border px-3 text-sm">
                  Find
                </button>
                <button className="rounded-xl bg-[#8b2e1f] px-3 text-sm text-white">Check in</button>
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
              className="flex-1 rounded-xl border border-black/10 bg-white px-3 py-2"
            />
            <button className="rounded-xl bg-[#8b2e1f] px-4 text-white">Find</button>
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
            <nav className="mb-2 flex gap-2 overflow-x-auto pb-1">
              {menu.map((cat) => (
                <a key={cat.id} href={`#guest-cat-${cat.id}`} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm text-[#8b2e1f] shadow-sm">
                  {cat.name}
                </a>
              ))}
            </nav>
          )}
          {menu.map((cat) => (
            <section id={`guest-cat-${cat.id}`} key={cat.id} className="mt-8 scroll-mt-4">
              <h2 className="font-display text-2xl text-[#8b2e1f]">{cat.name}</h2>
              {cat.subcategories.map((sub) => (
                <div key={sub.id} className="mt-4">
                  <h3 className="text-sm font-semibold uppercase tracking-widest opacity-60">{sub.name}</h3>
                  <div className="mt-3 grid gap-3">
                    {sub.items.map((item) => (
                      <article key={item.id} className="flex items-start justify-between gap-3 rounded-2xl bg-white p-4">
                        {item.image_url && <img src={item.image_url} alt="" className="h-16 w-16 rounded-xl object-cover" />}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className={`h-2.5 w-2.5 rounded-sm ${item.is_veg ? "bg-[#2f5d3a]" : "bg-[#8b2e1f]"}`} />
                            <p className="font-medium">{item.name}</p>
                            <span className="rounded bg-black/5 px-1.5 text-[11px]">{item.code}</span>
                          </div>
                          <p className="mt-1 text-sm opacity-60">{item.description}</p>
                          <p className="mt-2 text-xs opacity-50">{"🌶".repeat(item.spice_level) || "Mild"}</p>
                        </div>
                        <button
                          disabled={!item.is_available}
                          onClick={() => add(item)}
                          className="shrink-0 rounded-full bg-[#1c1410] px-3 py-1.5 text-sm text-white disabled:opacity-40"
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
                    <article key={item.id} className="flex items-start justify-between gap-3 rounded-2xl bg-white p-4">
                      {item.image_url && <img src={item.image_url} alt="" className="h-16 w-16 rounded-xl object-cover" />}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 rounded-sm ${item.is_veg ? "bg-[#2f5d3a]" : "bg-[#8b2e1f]"}`} />
                          <p className="font-medium">{item.name}</p>
                          <span className="rounded bg-black/5 px-1.5 text-[11px]">{item.code}</span>
                        </div>
                        <p className="mt-1 text-sm opacity-60">{item.description}</p>
                        <p className="mt-2 text-xs opacity-50">{"🌶".repeat(item.spice_level) || "Mild"}</p>
                      </div>
                      <button
                        disabled={!item.is_available}
                        onClick={() => add(item)}
                        className="shrink-0 rounded-full bg-[#1c1410] px-3 py-1.5 text-sm text-white disabled:opacity-40"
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
            <div className="rounded-2xl bg-white p-4">
              {openOrder.items.map((i) => (
                <div key={i.id} className="flex justify-between py-1">
                  <span>
                    {i.quantity}× {i.name}
                  </span>
                  <span>{rupee(i.unit_price * i.quantity)}</span>
                </div>
              ))}
              <p className="mt-4 text-right font-display text-2xl">
                {rupee(openOrder.items.reduce((s, i) => s + i.unit_price * i.quantity, 0))}
              </p>
              <p className="text-right text-xs opacity-50">Taxes added at the counter when the bill is printed.</p>
            </div>
          )}
        </div>
      )}

      {tab !== "games" && (
      <footer className="fixed inset-x-0 bottom-0 border-t border-black/10 bg-white/95 p-3 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <input
            placeholder="Your name"
            className="w-28 rounded-xl border border-black/10 px-2 py-2 text-sm"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            onClick={() => api.callWaiter(token, `${name || "Table"} needs a waiter`).then(() => setMsg("Waiter called"))}
            className="rounded-xl border border-black/10 p-2"
            title="Call waiter"
          >
            <Bell size={18} />
          </button>
          <button
            disabled={!cart.length}
            onClick={sendOrder}
            className="flex-1 rounded-xl bg-[#8b2e1f] py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            Send {cart.length ? `· ${cart.reduce((s, l) => s + l.quantity, 0)} · ${rupee(cartTotal)}` : "kitchen"}
          </button>
        </div>
        {cart.length > 0 && (
          <div className="mx-auto mt-2 max-w-lg text-xs opacity-70">
            {cart.map((l) => `${l.quantity}× ${l.name}`).join(" · ")}
          </div>
        )}
      </footer>
      )}
    </div>
  );
}
