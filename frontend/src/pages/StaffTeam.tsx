import { FormEvent, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Umbrella, UserCheck, UserX, Users } from "lucide-react";
import { api, rupee } from "../api";
import type { Attendance, Employee, SalaryGrade } from "../types";

type View = "daily" | "weekly";
const STATUSES = ["present", "half", "leave", "weekoff", "absent"] as const;
const SHIFTS = ["morning", "evening", "split", "night"] as const;

const STATUS_STYLE: Record<string, string> = {
  present: "bg-[#2f5d3a] text-white",
  half: "bg-[#c9a227] text-[#1c1410]",
  leave: "bg-[#5c4a3a] text-white",
  weekoff: "bg-black/10 text-black/55",
  absent: "bg-[#8b2e1f] text-white",
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function localISO(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(iso: string, n: number) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return localISO(d);
}

function startOfWeek(iso: string) {
  const d = parseISO(iso);
  const offset = d.getDay() === 0 ? -6 : 1 - d.getDay();
  d.setDate(d.getDate() + offset);
  return localISO(d);
}

function fmtDay(iso: string, mode: "short" | "long" | "chip" = "short") {
  const d = parseISO(iso);
  if (mode === "long") {
    return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short", year: "numeric" });
  }
  if (mode === "chip") {
    return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
  }
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

function inOut(status: string, shift: string) {
  const start = shift === "evening" ? "15:00" : shift === "night" ? "18:00" : "10:00";
  if (status === "present") return { in_time: start, out_time: shift === "evening" ? "23:00" : shift === "night" ? "02:00" : "19:00" };
  if (status === "half") return { in_time: start, out_time: "14:00" };
  return { in_time: "", out_time: "" };
}

function nextStatus(current?: string) {
  if (!current) return "present";
  const i = STATUSES.indexOf(current as (typeof STATUSES)[number]);
  return STATUSES[(i + 1) % STATUSES.length];
}

export default function StaffTeam() {
  const [people, setPeople] = useState<Employee[]>([]);
  const [grades, setGrades] = useState<SalaryGrade[]>([]);
  const [marks, setMarks] = useState<Attendance[]>([]);
  const [day, setDay] = useState(localISO());
  const [view, setView] = useState<View>("daily");
  const [dept, setDept] = useState("all");
  const [form, setForm] = useState({
    code: "",
    name: "",
    phone: "",
    grade_id: 0,
    shift: "morning",
  });

  const weekStart = startOfWeek(day);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  const load = async () => {
    try {
      const range = { from: weekStart, to: addDays(weekStart, 6) };
      const [e, g, a] = await Promise.all([
        api.employees(),
        api.grades(),
        api.attendance(range).catch(() => [] as Attendance[]),
      ]);
      setPeople(Array.isArray(e) ? e : []);
      setGrades(Array.isArray(g) ? g : []);
      setMarks(Array.isArray(a) ? a : []);
      if (g[0]) setForm((f) => (f.grade_id ? f : { ...f, grade_id: g[0].id }));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    load();
  }, [day, view]);

  const active = people.filter((p) => p.status !== "exited");
  const shown = active.filter((p) => dept === "all" || p.department === dept);
  const depts = ["all", ...new Set(people.map((p) => p.department).filter(Boolean))];

  const byEmpDay = useMemo(() => {
    const map: Record<string, Attendance> = {};
    for (const m of marks) map[`${m.employee_id}|${m.work_date.slice(0, 10)}`] = m;
    return map;
  }, [marks]);

  const dayMarks = useMemo(
    () => marks.filter((m) => m.work_date.slice(0, 10) === day),
    [marks, day],
  );

  const periodMarks = view === "weekly" ? marks : dayMarks;
  const focusPeople = shown.length ? shown : active;

  const countStatus = (status: string, rows = periodMarks) =>
    rows.filter((m) => m.status === status && focusPeople.some((p) => p.id === m.employee_id)).length;

  const unmarked = useMemo(() => {
    if (view === "daily") {
      return shown.filter((p) => !byEmpDay[`${p.id}|${day}`]).length;
    }
    let n = 0;
    for (const p of shown) {
      for (const d of weekDays) if (!byEmpDay[`${p.id}|${d}`]) n += 1;
    }
    return n;
  }, [view, shown, byEmpDay, day, weekDays]);

  const presentLike = countStatus("present") + countStatus("half") * 0.5;
  const slots = view === "weekly" ? shown.length * 7 : shown.length || 1;
  const coverage = slots ? Math.round((presentLike / slots) * 100) : 0;
  const otHours = periodMarks
    .filter((m) => shown.some((p) => p.id === m.employee_id))
    .reduce((s, m) => s + (m.ot_hours || 0), 0);

  const deptStats = useMemo(() => {
    const names = [...new Set(shown.map((p) => p.department))];
    return names.map((name) => {
      const members = shown.filter((p) => p.department === name);
      let present = 0;
      const target = view === "weekly" ? members.length * 7 : members.length;
      for (const p of members) {
        if (view === "daily") {
          if (byEmpDay[`${p.id}|${day}`]?.status === "present") present += 1;
          else if (byEmpDay[`${p.id}|${day}`]?.status === "half") present += 0.5;
        } else {
          for (const d of weekDays) {
            const s = byEmpDay[`${p.id}|${d}`]?.status;
            if (s === "present") present += 1;
            else if (s === "half") present += 0.5;
          }
        }
      }
      return { name, members: members.length, present, target, pct: target ? Math.round((present / target) * 100) : 0 };
    });
  }, [shown, view, byEmpDay, day, weekDays]);

  const shiftStats = useMemo(
    () =>
      SHIFTS.map((shift) => {
        const members = shown.filter((p) => p.shift === shift);
        const present = members.filter((p) => {
          const s = byEmpDay[`${p.id}|${view === "daily" ? day : day}`]?.status;
          if (view === "weekly") {
            return weekDays.some((d) => byEmpDay[`${p.id}|${d}`]?.status === "present");
          }
          return s === "present" || s === "half";
        }).length;
        return { shift, members: members.length, present };
      }).filter((s) => s.members > 0),
    [shown, byEmpDay, day, view, weekDays],
  );

  const weekTrend = useMemo(
    () =>
      weekDays.map((d) => ({
        date: d,
        present: shown.filter((p) => {
          const s = byEmpDay[`${p.id}|${d}`]?.status;
          return s === "present" || s === "half";
        }).length,
      })),
    [weekDays, shown, byEmpDay],
  );
  const trendMax = Math.max(1, ...weekTrend.map((t) => t.present), shown.length);

  async function mark(employee: Employee, work_date: string, status: string, otHours?: number) {
    const existing = byEmpDay[`${employee.id}|${work_date}`];
    const times = inOut(status, employee.shift);
    await api.markAttendance({
      employee_id: employee.id,
      work_date,
      status,
      ...times,
      ot_hours: otHours ?? existing?.ot_hours ?? 0,
    });
    load();
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    await api.addEmployee(form);
    setForm({ ...form, code: "", name: "", phone: "" });
    load();
  }

  const kpis = [
    { label: "On roll", value: String(active.length), hint: `${people.filter((p) => p.status === "on_leave").length} on leave`, icon: Users, tone: "bg-[#1c1410] text-[#f6efe4]" },
    { label: view === "daily" ? "Present" : "Present days", value: String(countStatus("present")), hint: `${countStatus("half")} half day`, icon: UserCheck, tone: "bg-white" },
    { label: "Absent", value: String(countStatus("absent")), hint: `${unmarked} unmarked`, icon: UserX, tone: "bg-white" },
    { label: "Leave / off", value: String(countStatus("leave") + countStatus("weekoff")), hint: `${countStatus("weekoff")} week off`, icon: Umbrella, tone: "bg-white" },
    { label: "Coverage", value: `${coverage}%`, hint: view === "weekly" ? "of week slots" : "of roster today", icon: CalendarDays, tone: "bg-white" },
    { label: "OT hours", value: otHours.toFixed(1).replace(/\.0$/, ""), hint: view === "weekly" ? "this week" : "today", icon: Clock, tone: "bg-white" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl">Team</h1>
          <p className="text-sm opacity-60">
            {view === "daily" ? fmtDay(day, "long") : `${fmtDay(weekDays[0])} – ${fmtDay(weekDays[6])}`} · roster, attendance, and coverage. Salary lives on Payroll.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-white p-1">
            {(["daily", "weekly"] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`rounded-full px-4 py-1.5 text-sm capitalize ${view === v ? "bg-[#8b2e1f] text-white" : ""}`}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-full bg-white px-1 py-1">
            <button
              className="rounded-full p-2.5 hover:bg-black/5"
              onClick={() => setDay(addDays(day, view === "weekly" ? -7 : -1))}
              aria-label="Previous"
            >
              <ChevronLeft size={16} />
            </button>
            {view === "daily" ? (
              <input
                type="date"
                className="bg-transparent px-1 text-sm"
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            ) : (
              <span className="min-w-[9.5rem] text-center text-sm">
                {fmtDay(weekDays[0], "chip")} – {fmtDay(weekDays[6], "chip")}
              </span>
            )}
            <button
              className="rounded-full p-1.5 hover:bg-black/5"
              onClick={() => setDay(addDays(day, view === "weekly" ? 7 : 1))}
              aria-label="Next"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <button onClick={() => setDay(localISO())} className="rounded-full bg-white px-3 py-1.5 text-sm">
            Today
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {kpis.map((k) => (
          <div key={k.label} className={`rounded-3xl p-4 ${k.tone}`}>
            <div className="flex items-center justify-between text-xs tracking-wide opacity-60">
              <span className="uppercase">{k.label}</span>
              <k.icon size={14} />
            </div>
            <p className="font-display mt-2 text-3xl">{k.value}</p>
            <p className="mt-1 text-xs opacity-60">{k.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-3xl bg-white p-5">
          <p className="text-xs tracking-[0.25em] opacity-50">DEPARTMENT</p>
          <div className="mt-3 space-y-3">
            {deptStats.length === 0 && <p className="text-sm opacity-50">No team on roll yet.</p>}
            {deptStats.map((d) => (
              <div key={d.name}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="capitalize">{d.name}</span>
                  <span className="opacity-50">
                    {d.present}/{d.target} · {d.pct}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-black/5">
                  <div className="h-full rounded-full bg-[#8b2e1f]" style={{ width: `${d.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-white p-5">
          <p className="text-xs tracking-[0.25em] opacity-50">SHIFT COVER</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {shiftStats.length === 0 && <p className="col-span-2 text-sm opacity-50">No shifts assigned.</p>}
            {shiftStats.map((s) => (
              <div key={s.shift} className="rounded-2xl bg-[#f3ebe0] p-3">
                <p className="text-xs capitalize opacity-50">{s.shift}</p>
                <p className="font-display text-2xl">
                  {s.present}
                  <span className="text-sm opacity-40">/{s.members}</span>
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-[#1c1410] p-5 text-[#f6efe4]">
          <p className="text-xs tracking-[0.25em] text-[#c9a227]">WEEK TREND</p>
          <p className="mt-1 text-sm opacity-60">Present + half across the week</p>
          <div className="mt-4 flex h-28 items-end gap-2">
            {weekTrend.map((t) => (
              <button
                key={t.date}
                onClick={() => {
                  setDay(t.date);
                  setView("daily");
                }}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                title={`${fmtDay(t.date)} · ${t.present}`}
              >
                <span className="text-[10px] opacity-50">{t.present}</span>
                <div
                  className={`w-full rounded-t-lg ${t.date === day ? "bg-[#c9a227]" : "bg-[#8b2e1f]"}`}
                  style={{ height: `${(t.present / trendMax) * 100}%`, minHeight: t.present ? 6 : 2 }}
                />
                <span className="text-[10px] uppercase opacity-50">{fmtDay(t.date, "chip").slice(0, 2)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {depts.map((d) => (
          <button
            key={d}
            onClick={() => setDept(d)}
            className={`rounded-full px-3 py-1 text-sm capitalize ${dept === d ? "bg-[#1c1410] text-white" : "bg-white"}`}
          >
            {d}
          </button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_340px]">
        {view === "daily" ? (
          <div className="overflow-hidden rounded-3xl bg-white">
            {shown.length === 0 && (
              <p className="p-6 text-sm opacity-50">No people in this department. Add someone on the right.</p>
            )}
            {shown.map((p) => {
              const att = byEmpDay[`${p.id}|${day}`];
              return (
                <div key={p.id} className="grid gap-3 border-b border-black/5 p-4 md:grid-cols-[1fr_auto]">
                  <div>
                    <p className="font-medium">
                      <span className="mr-2 font-mono text-xs text-[#8b2e1f]">{p.code}</span>
                      {p.name}
                    </p>
                    <p className="text-sm opacity-60">
                      {p.grade_title} · {p.department} · {p.shift} · CTC {rupee(p.monthly_ctc)}
                    </p>
                    <p className="text-xs opacity-50">
                      {p.phone || "No phone"} · joined {p.join_date.slice(0, 10)}
                      {att?.in_time ? ` · ${att.in_time}–${att.out_time || "…"}` : ""}
                      {att?.ot_hours ? ` · OT ${att.ot_hours}h` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {STATUSES.map((s) => (
                      <button
                        key={s}
                        onClick={() => mark(p, day, s)}
                        className={`rounded-full px-3 py-1 text-xs capitalize ${
                          att?.status === s ? STATUS_STYLE[s] : "bg-black/5"
                        }`}
                      >
                        {s === "weekoff" ? "week off" : s}
                      </button>
                    ))}
                    <label className="flex items-center gap-1 text-xs opacity-60">
                      OT
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        className="w-14 rounded-full bg-black/5 px-2 py-1 text-xs text-black"
                        key={`${p.id}-${day}-${att?.id ?? "new"}-${att?.ot_hours ?? 0}`}
                        defaultValue={att?.ot_hours || ""}
                        onBlur={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          if (v === (att?.ot_hours || 0)) return;
                          mark(p, day, att?.status || "present", v);
                        }}
                      />
                      h
                    </label>
                    <select
                      className="rounded-full bg-black/5 px-2 py-1 text-xs"
                      value={p.status}
                      onChange={(e) => api.patchEmployee(p.id, { status: e.target.value }).then(load)}
                    >
                      <option value="active">Active</option>
                      <option value="on_leave">On leave</option>
                      <option value="exited">Exited</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-auto rounded-3xl bg-white">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-black/5 text-left text-xs uppercase tracking-wider opacity-50">
                  <th className="sticky left-0 bg-white p-3">Name</th>
                  {weekDays.map((d) => (
                    <th key={d} className={`p-3 text-center ${d === day ? "text-[#8b2e1f]" : ""}`}>
                      <button onClick={() => { setDay(d); setView("daily"); }}>
                        {fmtDay(d, "chip")}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-6 opacity-50">
                      No people in this department.
                    </td>
                  </tr>
                )}
                {shown.map((p) => (
                  <tr key={p.id} className="border-b border-black/5">
                    <td className="sticky left-0 bg-white p-3">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs opacity-50">
                        {p.code} · {p.shift}
                      </p>
                    </td>
                    {weekDays.map((d) => {
                      const att = byEmpDay[`${p.id}|${d}`];
                      return (
                        <td key={d} className="p-2 text-center">
                          <button
                            onClick={() => mark(p, d, nextStatus(att?.status))}
                            className={`w-full rounded-xl px-2 py-2 text-[11px] capitalize ${
                              att ? STATUS_STYLE[att.status] : "bg-black/5 text-black/35"
                            }`}
                            title={att ? att.status : "Unmarked — click to cycle"}
                          >
                            {att ? (att.status === "weekoff" ? "off" : att.status) : "—"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-4 py-3 text-xs opacity-50">Tap a cell to cycle present → half → leave → week off → absent.</p>
          </div>
        )}

        <aside className="space-y-4">
          <form onSubmit={add} className="rounded-3xl bg-white p-5">
            <h2 className="font-display text-xl">Add team member</h2>
            <input
              required
              placeholder="Code ND010"
              className="mt-3 w-full rounded-xl border px-3 py-2"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            />
            <input
              required
              placeholder="Full name"
              className="mt-2 w-full rounded-xl border px-3 py-2"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <input
              placeholder="Phone"
              className="mt-2 w-full rounded-xl border px-3 py-2"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <select
              className="mt-2 w-full rounded-xl border px-3 py-2"
              value={form.grade_id}
              onChange={(e) => setForm({ ...form, grade_id: Number(e.target.value) })}
            >
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} · {rupee(g.basic)} basic
                </option>
              ))}
            </select>
            <select
              className="mt-2 w-full rounded-xl border px-3 py-2"
              value={form.shift}
              onChange={(e) => setForm({ ...form, shift: e.target.value })}
            >
              <option value="morning">Morning</option>
              <option value="evening">Evening</option>
              <option value="split">Split</option>
              <option value="night">Night</option>
            </select>
            <button className="mt-4 w-full rounded-xl bg-[#8b2e1f] py-2 text-white">Save</button>
          </form>
          <div className="rounded-3xl bg-[#1c1410] p-5 text-[#f6efe4]">
            <p className="text-xs tracking-[0.3em] text-[#c9a227]">{view === "daily" ? "TODAY" : "THIS WEEK"}</p>
            <p className="font-display mt-1 text-3xl">{active.length} on roll</p>
            <p className="mt-2 text-sm opacity-70">
              {countStatus("present")} present · {countStatus("absent")} absent · {countStatus("leave")} leave
            </p>
            <p className="mt-3 text-xs opacity-50">
              {unmarked === 1 ? "1 slot still unmarked" : `${unmarked} slots still unmarked`}
              {otHours ? ` · ${otHours}h overtime` : ""}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
