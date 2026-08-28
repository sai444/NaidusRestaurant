import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api";
import { saveSession } from "../auth";
import PublicHeader from "./PublicHeader";

export default function Auth({ mode }: { mode: "login" | "signup" }) {
  const nav = useNavigate();
  const loc = useLocation();
  const next = (loc.state as { from?: string } | null)?.from || "/";
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    address: "",
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const session =
        mode === "signup"
          ? await api.signup(form)
          : await api.authLogin(form.email, form.password);
      saveSession(session);
      if (session.user.role === "admin") {
        sessionStorage.setItem("naidus-staff", "1");
        nav("/staff/menu");
        return;
      }
      nav(next);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not continue");
    }
  }

  const field = "w-full min-h-12 rounded-xl border border-black/10 bg-white px-3 py-3";

  return (
    <div className="min-h-screen bg-[#f6efe4]">
      <PublicHeader />
      <form onSubmit={submit} className="mx-auto max-w-md px-4 pb-20 sm:px-6">
        <p className="text-xs uppercase tracking-[0.3em] text-[#8b2e1f]">{mode === "signup" ? "New guest" : "Welcome back"}</p>
        <h1 className="font-display mt-2 text-3xl sm:text-4xl">{mode === "signup" ? "Sign up" : "Sign in"}</h1>
        <p className="mt-2 text-sm text-[#3a241c]/70">
          Save your details for delivery, party orders and table bookings. Signed-in bills earn 1 coin per ₹100 —
          each coin is ₹1 off next time.
        </p>
        <div className="mt-8 grid gap-3">
          {mode === "signup" && (
            <input required className={field} placeholder="Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          )}
          <input required type="email" className={field} placeholder="Email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <input required type="password" minLength={6} className={field} placeholder="Password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
          {mode === "signup" && (
            <>
              <input className={field} placeholder="Phone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              <textarea className={field} placeholder="Address (for delivery)" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
            </>
          )}
        </div>
        {err && <p className="mt-4 text-[#8b2e1f]">{err}</p>}
        <button className="mt-6 w-full rounded-full bg-[#8b2e1f] py-3 text-white">{mode === "signup" ? "Create account" : "Sign in"}</button>
        <p className="mt-4 text-center text-sm opacity-70">
          {mode === "signup" ? (
            <>
              Already have an account?{" "}
              <Link to="/login" className="text-[#8b2e1f]">
                Sign in
              </Link>
            </>
          ) : (
            <>
              New here?{" "}
              <Link to="/signup" className="text-[#8b2e1f]">
                Sign up
              </Link>
            </>
          )}
        </p>
        <p className="mt-6 text-center text-xs opacity-50">
          Kitchen desk:{" "}
          <Link to="/staff/login" className="underline">
            Admin login
          </Link>
        </p>
      </form>
    </div>
  );
}
