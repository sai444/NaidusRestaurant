import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { saveSession } from "../auth";
import { BrandLockup, brandName, useSettings } from "../settings";

type Mode = "pin" | "admin";

export default function StaffLogin() {
  const [mode, setMode] = useState<Mode>("admin");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("admin@naidus.local");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const nav = useNavigate();
  const { settings } = useSettings();
  const desk = `${brandName(settings)} desk`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      if (mode === "pin") {
        await api.login(pin);
        sessionStorage.setItem("naidus-staff", "1");
        nav("/staff");
        return;
      }
      const session = await api.authLogin(email, password);
      if (session.user.role !== "admin") {
        setErr("This account is a guest. Use Sign in on the public site.");
        return;
      }
      saveSession(session);
      sessionStorage.setItem("naidus-staff", "1");
      nav("/staff/menu");
    } catch (error) {
      setErr(error instanceof Error ? error.message : mode === "pin" ? "Wrong PIN. Try 1234 for the demo." : "Wrong email or password.");
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-[#1c1410] px-4 text-[#f6efe4]">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-[#3a241c] p-6 sm:p-8">
        <p className="text-xs tracking-[0.3em] text-[#c9a227]">ADMIN / STAFF</p>
        <div className="mt-2 text-[#f6efe4]">
          <BrandLockup variant="login" dark />
        </div>
        <p className="mt-1 text-sm text-white/50">{desk}</p>
        <div className="mt-6 grid grid-cols-2 gap-1 rounded-full bg-black/30 p-1 text-sm">
          <button type="button" onClick={() => setMode("admin")} className={`rounded-full py-1.5 ${mode === "admin" ? "bg-[#c9a227] text-[#1c1410]" : ""}`}>
            Admin
          </button>
          <button type="button" onClick={() => setMode("pin")} className={`rounded-full py-1.5 ${mode === "pin" ? "bg-[#c9a227] text-[#1c1410]" : ""}`}>
            Floor PIN
          </button>
        </div>
        {mode === "pin" ? (
          <input
            autoFocus
            type="password"
            inputMode="numeric"
            placeholder="PIN"
            className="mt-6 w-full rounded-xl bg-black/30 px-3 py-3 outline-none"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
        ) : (
          <>
            <input
              autoFocus
              type="email"
              placeholder="Admin email"
              className="mt-6 w-full rounded-xl bg-black/30 px-3 py-3 outline-none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="password"
              placeholder="Password"
              className="mt-3 w-full rounded-xl bg-black/30 px-3 py-3 outline-none"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="mt-2 text-xs opacity-50">Demo: admin@naidus.local / admin123</p>
          </>
        )}
        {err && <p className="mt-3 text-sm text-[#c9a227]">{err}</p>}
        <button className="mt-6 w-full rounded-full bg-[#c9a227] py-3 font-semibold text-[#1c1410]">Sign in</button>
        <p className="mt-4 text-center text-sm text-white/50">
          Guest?{" "}
          <Link to="/login" className="text-[#c9a227]">
            Sign in
          </Link>{" "}
          or{" "}
          <Link to="/signup" className="text-[#c9a227]">
            Sign up
          </Link>
        </p>
      </form>
    </div>
  );
}
