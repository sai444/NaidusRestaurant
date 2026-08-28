import type { CartLine, Category, MenuItem } from "../types";
import { rupee } from "../api";

type Props = {
  menu: Category[];
  cart: CartLine[];
  setCart: (next: CartLine[] | ((prev: CartLine[]) => CartLine[])) => void;
  step?: number;
};

function DishCard({
  item,
  cart,
  add,
  setQty,
  step,
}: {
  item: MenuItem;
  cart: CartLine[];
  add: (item: MenuItem, qty?: number) => void;
  setQty: (id: number, quantity: number) => void;
  step: number;
}) {
  const line = cart.find((l) => l.menu_item_id === item.id);
  return (
    <article className="flex items-start justify-between gap-3 rounded-2xl bg-white p-4">
      {item.image_url && <img src={item.image_url} alt="" className="h-16 w-16 rounded-xl object-cover" />}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-sm ${item.is_veg ? "bg-[#2f5d3a]" : "bg-[#8b2e1f]"}`} />
          <p className="font-medium">{item.name}</p>
          <span className="rounded bg-black/5 px-1.5 text-[11px]">{item.code}</span>
        </div>
        <p className="mt-1 text-sm opacity-60">{item.description}</p>
        <p className="mt-2 text-sm">{rupee(item.price)}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {line ? (
          <>
            <button className="h-8 w-8 rounded-full bg-black/5" onClick={() => setQty(item.id, line.quantity - step)}>
              −
            </button>
            <span className="w-8 text-center text-sm">{line.quantity}</span>
            <button className="h-8 w-8 rounded-full bg-[#1c1410] text-white" onClick={() => add(item)} disabled={!item.is_available}>
              +
            </button>
          </>
        ) : (
          <button
            disabled={!item.is_available}
            onClick={() => add(item)}
            className="rounded-full bg-[#1c1410] px-3 py-1.5 text-sm text-white disabled:opacity-40"
          >
            Add
          </button>
        )}
      </div>
    </article>
  );
}

export default function MenuPicker({ menu, cart, setCart, step = 1 }: Props) {
  function add(item: MenuItem, qty = step) {
    setCart((prev) => {
      const found = prev.find((l) => l.menu_item_id === item.id);
      if (found) return prev.map((l) => (l.menu_item_id === item.id ? { ...l, quantity: l.quantity + qty } : l));
      return [...prev, { menu_item_id: item.id, name: item.name, price: item.price, quantity: qty, notes: "", code: item.code }];
    });
  }

  function setQty(id: number, quantity: number) {
    setCart((prev) =>
      quantity <= 0 ? prev.filter((l) => l.menu_item_id !== id) : prev.map((l) => (l.menu_item_id === id ? { ...l, quantity } : l)),
    );
  }

  return (
    <div className="space-y-8">
      <nav className="sticky top-0 z-10 flex gap-2 overflow-x-auto bg-[#f6efe4] py-2">
        {menu.map((cat) => (
          <a key={cat.id} href={`#pick-cat-${cat.id}`} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm text-[#8b2e1f] shadow-sm">
            {cat.name}
          </a>
        ))}
      </nav>
      {menu.map((cat) => (
        <section id={`pick-cat-${cat.id}`} key={cat.id} className="scroll-mt-14">
          <h2 className="font-display text-2xl text-[#8b2e1f]">{cat.name}</h2>
          {cat.subcategories.map((sub) => (
            <div key={sub.id} className="mt-4">
              <h3 className="text-sm font-semibold uppercase tracking-widest opacity-60">{sub.name}</h3>
              <div className="mt-3 grid gap-3">
                {sub.items.map((item) => (
                  <DishCard key={item.id} item={item} cart={cart} add={add} setQty={setQty} step={step} />
                ))}
              </div>
            </div>
          ))}
          {cat.items.length > 0 && (
            <div className="mt-3 grid gap-3">
              {cat.items.map((item) => (
                <DishCard key={item.id} item={item} cart={cart} add={add} setQty={setQty} step={step} />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
