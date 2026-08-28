import { FormEvent, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { api, rupee } from "../api";
import type { Category, MenuItem, Subcategory } from "../types";

const blankItem = {
  category_id: 0,
  subcategory_id: 0,
  name: "",
  description: "",
  price: 180,
  is_veg: true,
  spice_level: 1,
  is_available: true,
  image_url: "",
  code: "",
};

type CatForm = { id?: number; name: string };
type SubForm = { id?: number; category_id: number; name: string };

function firstSubId(cat?: Category) {
  return cat?.subcategories?.[0]?.id || 0;
}

export default function StaffMenu() {
  const [menu, setMenu] = useState<Category[]>([]);
  const [catForm, setCatForm] = useState<CatForm>({ name: "" });
  const [subForm, setSubForm] = useState<SubForm>({ category_id: 0, name: "" });
  const [form, setForm] = useState(blankItem);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const load = () => api.menu().then(setMenu);
  useEffect(() => {
    load();
  }, []);

  const defaultCat = menu[0];
  const subsForForm = useMemo(
    () => menu.find((c) => c.id === form.category_id)?.subcategories || [],
    [menu, form.category_id],
  );

  useEffect(() => {
    if (!editing && !form.category_id && defaultCat) {
      setForm((f) => ({ ...f, category_id: defaultCat.id, subcategory_id: firstSubId(defaultCat) }));
    }
    if (!subForm.category_id && defaultCat) {
      setSubForm((s) => ({ ...s, category_id: defaultCat.id }));
    }
  }, [menu, editing, form.category_id, subForm.category_id, defaultCat]);

  function flash(message: string) {
    setOk(message);
    setErr("");
  }

  function fail(error: unknown) {
    setErr(error instanceof Error ? error.message : "Could not save");
    setOk("");
  }

  function startNew() {
    setEditing(null);
    setForm({ ...blankItem, category_id: defaultCat?.id || 0, subcategory_id: firstSubId(defaultCat) });
    setPhoto(null);
    setErr("");
    setOk("");
  }

  function startEdit(item: MenuItem) {
    setEditing(item);
    setForm({
      category_id: item.category_id,
      subcategory_id: item.subcategory_id || 0,
      name: item.name,
      description: item.description,
      price: item.price,
      is_veg: item.is_veg,
      spice_level: item.spice_level,
      is_available: item.is_available,
      image_url: item.image_url,
      code: item.code,
    });
    setPhoto(null);
    setErr("");
    setOk("");
  }

  async function saveCategory(e: FormEvent) {
    e.preventDefault();
    try {
      if (catForm.id) {
        await api.patchCategory(catForm.id, { name: catForm.name });
        flash("Category updated. Live on guest and POS menus.");
      } else {
        await api.addCategory(catForm.name);
        flash("Category added.");
      }
      setCatForm({ name: "" });
      load();
    } catch (error) {
      fail(error);
    }
  }

  async function saveSubcategory(e: FormEvent) {
    e.preventDefault();
    try {
      if (subForm.id) {
        await api.patchSubcategory(subForm.id, { name: subForm.name, category_id: subForm.category_id });
        flash("Subcategory updated.");
      } else {
        await api.addSubcategory({ category_id: subForm.category_id, name: subForm.name });
        flash("Subcategory added.");
      }
      setSubForm({ category_id: subForm.category_id, name: "" });
      load();
    } catch (error) {
      fail(error);
    }
  }

  async function saveItem(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setOk("");
    const body = {
      ...form,
      category_id: form.category_id || defaultCat?.id || 0,
      subcategory_id: form.subcategory_id || null,
      code: form.code.trim() || undefined,
    };
    try {
      let saved: MenuItem;
      if (editing) {
        saved = await api.patchItem(editing.id, body);
      } else {
        saved = await api.addItem(body as typeof body & { name: string; price: number; category_id: number });
      }
      if (photo) {
        await api.uploadItemImage(saved.id, photo);
      }
      flash(editing ? "Dish updated. Guests see this on the menu, delivery and party pages." : "Dish added to the live menu.");
      startNew();
      load();
    } catch (error) {
      fail(error);
    }
  }

  async function removeItem(item: MenuItem) {
    if (!confirm(`Remove ${item.name} from the menu?`)) return;
    try {
      await api.deleteItem(item.id);
      if (editing?.id === item.id) startNew();
      load();
    } catch (error) {
      fail(error);
    }
  }

  async function removeCategory(cat: Category) {
    if (!confirm(`Remove category “${cat.name}”? Delete its dishes first.`)) return;
    try {
      await api.deleteCategory(cat.id);
      if (catForm.id === cat.id) setCatForm({ name: "" });
      load();
    } catch (error) {
      fail(error);
    }
  }

  async function removeSubcategory(sub: Subcategory) {
    if (!confirm(`Remove subcategory “${sub.name}”? Dishes move up to the category.`)) return;
    try {
      await api.deleteSubcategory(sub.id);
      if (subForm.id === sub.id) setSubForm({ category_id: sub.category_id, name: "" });
      load();
    } catch (error) {
      fail(error);
    }
  }

  async function moveCategory(index: number, dir: -1 | 1) {
    const a = menu[index];
    const b = menu[index + dir];
    if (!a || !b) return;
    try {
      await Promise.all([api.patchCategory(a.id, { sort_order: b.sort_order }), api.patchCategory(b.id, { sort_order: a.sort_order })]);
      load();
    } catch (error) {
      fail(error);
    }
  }

  const field = "mt-2 w-full rounded-xl border px-3 py-2";

  function dishRow(i: MenuItem) {
    return (
      <div key={i.id} className={`flex items-center justify-between gap-3 border-b border-black/5 px-4 py-3 ${editing?.id === i.id ? "bg-[#c9a227]/10" : ""}`}>
        <button className="min-w-0 text-left" onClick={() => startEdit(i)}>
          <p>
            <span className="mr-2 font-mono text-xs text-[#8b2e1f]">{i.code}</span>
            {i.name}
            {i.image_url ? <span className="ml-2 text-[10px] uppercase tracking-widest opacity-40">photo</span> : null}
          </p>
          <p className="truncate text-sm opacity-50">{i.description || "No description"}</p>
        </button>
        <div className="flex shrink-0 items-center gap-2">
          <span>{rupee(i.price)}</span>
          <button
            onClick={() => api.patchItem(i.id, { is_available: !i.is_available }).then(load)}
            className={`rounded-full px-3 py-1 text-xs ${i.is_available ? "bg-[#2f5d3a] text-white" : "bg-black/10"}`}
          >
            {i.is_available ? "On" : "86"}
          </button>
          <button onClick={() => startEdit(i)} className="rounded-full bg-black/5 px-3 py-1 text-xs">
            Edit
          </button>
          <button onClick={() => removeItem(i)} className="rounded-full bg-black/5 px-3 py-1 text-xs text-[#8b2e1f]">
            Delete
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div>
        <h1 className="font-display text-3xl">Menu & codes</h1>
        <p className="text-sm opacity-60">
          Tiffins, snacks, meals, then mains — in that order. Jump, reorder, or edit anything; it stays in the database.
        </p>
        <nav className="sticky top-0 z-10 mt-4 flex gap-2 overflow-x-auto bg-[#f3ebe0] py-2">
          {menu.map((c) => (
            <a
              key={c.id}
              href={`#menu-cat-${c.id}`}
              className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm text-[#8b2e1f] shadow-sm"
            >
              {c.name}
            </a>
          ))}
        </nav>
        {menu.map((c, index) => (
          <section id={`menu-cat-${c.id}`} key={c.id} className="mt-5 scroll-mt-16 rounded-3xl bg-white/70 p-4 ring-1 ring-black/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl text-[#8b2e1f]">{c.name}</h2>
              <div className="flex gap-1">
                <button type="button" disabled={index === 0} onClick={() => moveCategory(index, -1)} className="rounded-full bg-black/5 p-1.5 disabled:opacity-30" aria-label={`Move ${c.name} up`}>
                  <ChevronUp size={16} />
                </button>
                <button type="button" disabled={index === menu.length - 1} onClick={() => moveCategory(index, 1)} className="rounded-full bg-black/5 p-1.5 disabled:opacity-30" aria-label={`Move ${c.name} down`}>
                  <ChevronDown size={16} />
                </button>
                <button className="rounded-full bg-black/5 px-3 py-1 text-xs" onClick={() => setCatForm({ id: c.id, name: c.name })}>
                  Edit
                </button>
                <button className="rounded-full bg-black/5 px-3 py-1 text-xs text-[#8b2e1f]" onClick={() => removeCategory(c)}>
                  Delete
                </button>
              </div>
            </div>
            <div className="mt-3 space-y-3">
              {c.subcategories.map((s) => (
                <div key={s.id} className="rounded-2xl bg-white ring-1 ring-black/5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 px-4 py-2">
                    <h3 className="text-xs font-semibold uppercase tracking-widest text-[#8b2e1f]/70">{s.name}</h3>
                    <div className="flex gap-2">
                      <button className="rounded-full bg-black/5 px-3 py-1 text-xs" onClick={() => setSubForm({ id: s.id, category_id: s.category_id, name: s.name })}>
                        Edit
                      </button>
                      <button className="rounded-full bg-black/5 px-3 py-1 text-xs text-[#8b2e1f]" onClick={() => removeSubcategory(s)}>
                        Delete
                      </button>
                    </div>
                  </div>
                  {s.items.map(dishRow)}
                  {!s.items.length && <p className="px-4 py-3 text-sm opacity-50">No dishes in this subcategory yet.</p>}
                </div>
              ))}
              {c.items.length > 0 && (
                <div className="rounded-2xl bg-white ring-1 ring-black/5">
                  {c.subcategories.length > 0 && (
                    <h3 className="border-b border-black/5 px-4 py-2 text-xs font-semibold uppercase tracking-widest opacity-50">Uncategorised</h3>
                  )}
                  {c.items.map(dishRow)}
                </div>
              )}
              {!c.subcategories.length && !c.items.length && <p className="text-sm opacity-50">No subcategories or dishes yet.</p>}
            </div>
          </section>
        ))}
      </div>
      <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <form onSubmit={saveCategory} className="rounded-3xl bg-white p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg">{catForm.id ? "Edit category" : "New category"}</h3>
            {catForm.id && (
              <button type="button" onClick={() => setCatForm({ name: "" })} className="text-xs opacity-60">
                New instead
              </button>
            )}
          </div>
          <input className={field} value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} required placeholder="Snacks, Andhra Meals…" />
          <button className="mt-3 w-full rounded-xl bg-[#1c1410] py-2 text-white">{catForm.id ? "Save category" : "Add category"}</button>
        </form>
        <form onSubmit={saveSubcategory} className="rounded-3xl bg-white p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg">{subForm.id ? "Edit subcategory" : "New subcategory"}</h3>
            {subForm.id && (
              <button type="button" onClick={() => setSubForm({ category_id: subForm.category_id, name: "" })} className="text-xs opacity-60">
                New instead
              </button>
            )}
          </div>
          <select className={field} value={subForm.category_id} onChange={(e) => setSubForm({ ...subForm, category_id: Number(e.target.value) })}>
            {menu.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input className={field} value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} required placeholder="Veg snacks, Non-veg meals…" />
          <button className="mt-3 w-full rounded-xl bg-[#1c1410] py-2 text-white">{subForm.id ? "Save subcategory" : "Add subcategory"}</button>
        </form>
        <form onSubmit={saveItem} className="rounded-3xl bg-white p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg">{editing ? "Edit dish" : "New dish"}</h3>
            {editing && (
              <button type="button" onClick={startNew} className="text-xs opacity-60">
                New instead
              </button>
            )}
          </div>
          <select
            className={field}
            value={form.category_id}
            onChange={(e) => {
              const category_id = Number(e.target.value);
              const cat = menu.find((c) => c.id === category_id);
              setForm({ ...form, category_id, subcategory_id: firstSubId(cat) });
            }}
          >
            {!form.category_id && <option value={0}>Choose category</option>}
            {menu.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select className={field} value={form.subcategory_id} onChange={(e) => setForm({ ...form, subcategory_id: Number(e.target.value) })}>
            <option value={0}>No subcategory</option>
            {subsForForm.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input className={field} placeholder="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className={`${field} uppercase`} placeholder="Code AM05" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          <textarea className={field} placeholder="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input type="number" min={0} className={field} placeholder="Price ₹" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
          <input className={field} placeholder="Image URL (optional)" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
          <label className="mt-2 grid gap-1 text-sm">
            Or upload a photo
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
          </label>
          {(photo || form.image_url) && (
            <img src={photo ? URL.createObjectURL(photo) : form.image_url} alt="" className="mt-2 h-28 w-full rounded-xl object-cover" />
          )}
          <label className="mt-3 grid gap-1 text-sm">
            Spice 0–5
            <input type="range" min={0} max={5} value={form.spice_level} onChange={(e) => setForm({ ...form, spice_level: Number(e.target.value) })} />
            <span className="opacity-60">{form.spice_level ? "🌶".repeat(form.spice_level) : "Mild"}</span>
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_veg} onChange={(e) => setForm({ ...form, is_veg: e.target.checked })} />
            Vegetarian
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_available} onChange={(e) => setForm({ ...form, is_available: e.target.checked })} />
            Available on the guest menu
          </label>
          {err && <p className="mt-2 text-sm text-[#8b2e1f]">{err}</p>}
          {ok && <p className="mt-2 text-sm text-[#2f5d3a]">{ok}</p>}
          <button className="mt-3 w-full rounded-xl bg-[#8b2e1f] py-2 text-white">{editing ? "Save changes" : "Add dish"}</button>
        </form>
      </aside>
    </div>
  );
}
