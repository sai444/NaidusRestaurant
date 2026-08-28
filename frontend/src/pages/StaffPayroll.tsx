import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, rupee } from "../api";
import type { Payslip, PayrollSummary, SalaryGrade } from "../types";

const blankGrade = (): Omit<SalaryGrade, "id"> => ({
  title: "",
  department: "Floor",
  basic: 12000,
  hra_percent: 40,
  da_percent: 10,
  special_allowance: 1500,
  meal_allowance: 1500,
  pf_percent: 12,
  esi_percent: 0.75,
  pt_amount: 200,
  ot_rate_per_hour: 70,
  notes: "",
});

function grossOf(g: Pick<SalaryGrade, "basic" | "hra_percent" | "da_percent" | "special_allowance" | "meal_allowance">) {
  return g.basic + (g.basic * g.hra_percent) / 100 + (g.basic * g.da_percent) / 100 + g.special_allowance + g.meal_allowance;
}

export default function StaffPayroll() {
  const [grades, setGrades] = useState<SalaryGrade[]>([]);
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [summary, setSummary] = useState<PayrollSummary | null>(null);
  const [slips, setSlips] = useState<Payslip[]>([]);
  const [form, setForm] = useState(blankGrade());
  const [editing, setEditing] = useState<number | null>(null);

  const load = async () => {
    setGrades(await api.grades());
    setSlips(await api.payslips(period));
  };

  useEffect(() => {
    load();
  }, [period]);

  async function saveGrade(e: FormEvent) {
    e.preventDefault();
    await api.saveGrade(form, editing || undefined);
    setForm(blankGrade());
    setEditing(null);
    load();
  }

  async function runPayroll() {
    const s = await api.generatePayroll(period);
    setSummary(s);
    setSlips(s.slips);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Salary & payroll</h1>
          <p className="text-sm opacity-60">
            Grades hold basic, HRA, DA, meal, PF, ESI and PT. Monthly slips prorate from attendance and add OT.
          </p>
        </div>
        <div className="flex gap-2">
          <input type="month" className="rounded-full bg-white px-3 py-2" value={period} onChange={(e) => setPeriod(e.target.value)} />
          <button onClick={runPayroll} className="rounded-full bg-[#8b2e1f] px-4 py-2 text-white">
            Generate {period}
          </button>
          <button onClick={() => api.payAll(period).then(load)} className="rounded-full bg-[#2f5d3a] px-4 py-2 text-white">
            Mark all paid
          </button>
        </div>
      </div>

      {summary && (
        <div className="grid gap-3 md:grid-cols-4">
          {[
            ["Headcount", String(summary.headcount)],
            ["Gross", rupee(summary.gross)],
            ["Deductions", rupee(summary.deductions)],
            ["Net payout", rupee(summary.net)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-[#1c1410] p-4 text-[#f6efe4]">
              <p className="text-xs uppercase tracking-widest text-[#c9a227]">{k}</p>
              <p className="font-display mt-1 text-2xl">{v}</p>
            </div>
          ))}
        </div>
      )}

      <section>
        <h2 className="font-display text-2xl">Salary structure</h2>
        <div className="mt-3 overflow-x-auto rounded-3xl bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-black/5 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Role</th>
                <th>Basic</th>
                <th>HRA%</th>
                <th>DA%</th>
                <th>Special</th>
                <th>Meal</th>
                <th>PF%</th>
                <th>OT/hr</th>
                <th>Gross</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g) => (
                <tr key={g.id} className="border-t border-black/5">
                  <td className="px-4 py-3">
                    <p className="font-medium">{g.title}</p>
                    <p className="text-xs opacity-50">{g.department}</p>
                  </td>
                  <td>{rupee(g.basic)}</td>
                  <td>{g.hra_percent}</td>
                  <td>{g.da_percent}</td>
                  <td>{rupee(g.special_allowance)}</td>
                  <td>{rupee(g.meal_allowance)}</td>
                  <td>{g.pf_percent}</td>
                  <td>{rupee(g.ot_rate_per_hour)}</td>
                  <td className="font-medium">{rupee(grossOf(g))}</td>
                  <td>
                    <button
                      className="text-xs underline"
                      onClick={() => {
                        setEditing(g.id);
                        setForm({ ...g });
                      }}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="overflow-hidden rounded-3xl bg-white">
          <div className="px-4 py-3 text-sm uppercase tracking-widest opacity-50">Payslips {period}</div>
          {slips.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 px-4 py-3">
              <div>
                <p className="font-medium">
                  <span className="mr-2 font-mono text-xs text-[#8b2e1f]">{s.employee_code}</span>
                  {s.employee_name}
                </p>
                <p className="text-xs opacity-50">
                  {s.grade_title} · {s.payable_days}/{s.working_days} days · OT {s.ot_hours}h
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-display text-xl">{rupee(s.net)}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs ${s.status === "paid" ? "bg-[#2f5d3a] text-white" : "bg-black/10"}`}>
                  {s.status}
                </span>
                {s.status !== "paid" && (
                  <button onClick={() => api.paySlip(s.id).then(load)} className="text-xs underline">
                    Pay
                  </button>
                )}
                <Link to={`/print/payslip/${s.id}`} className="text-xs underline">
                  Print
                </Link>
              </div>
            </div>
          ))}
          {!slips.length && <p className="px-4 py-6 text-sm opacity-50">Generate this month to create slips from attendance.</p>}
        </section>

        <form onSubmit={saveGrade} className="rounded-3xl bg-white p-5">
          <h2 className="font-display text-xl">{editing ? "Edit grade" : "New grade"}</h2>
          <input
            required
            placeholder="Title · Captain"
            className="mt-3 w-full rounded-xl border px-3 py-2"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <select
            className="mt-2 w-full rounded-xl border px-3 py-2"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
          >
            {["Floor", "Kitchen", "Admin", "Housekeeping"].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          {(
            [
              ["basic", "Basic ₹"],
              ["hra_percent", "HRA %"],
              ["da_percent", "DA %"],
              ["special_allowance", "Special ₹"],
              ["meal_allowance", "Meal ₹"],
              ["pf_percent", "PF %"],
              ["esi_percent", "ESI %"],
              ["pt_amount", "Prof. tax ₹"],
              ["ot_rate_per_hour", "OT ₹ / hour"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="mt-2 grid text-xs">
              {label}
              <input
                type="number"
                step="0.01"
                className="rounded-xl border px-3 py-2 text-sm"
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
              />
            </label>
          ))}
          <p className="mt-3 text-sm">Preview gross {rupee(grossOf(form))}</p>
          <button className="mt-3 w-full rounded-xl bg-[#1c1410] py-2 text-white">Save structure</button>
          {editing && (
            <button
              type="button"
              className="mt-2 w-full text-sm underline"
              onClick={() => {
                setEditing(null);
                setForm(blankGrade());
              }}
            >
              Cancel edit
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
