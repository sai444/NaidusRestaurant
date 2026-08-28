import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, rupee } from "../api";
import type { Payslip } from "../types";
import { BrandLockup, brandName, useSettings } from "../settings";

export default function PrintPayslip() {
  const { slipId } = useParams();
  const nav = useNavigate();
  const { settings } = useSettings();
  const [slip, setSlip] = useState<Payslip | null>(null);

  useEffect(() => {
    if (slipId) api.payslip(Number(slipId)).then(setSlip);
  }, [slipId]);

  if (!slip || !settings) return <p className="p-8">Loading payslip…</p>;

  const earnings = [
    ["Basic", slip.basic],
    ["HRA", slip.hra],
    ["DA", slip.da],
    ["Special allowance", slip.special],
    ["Meal allowance", slip.meal],
    ["Overtime", slip.ot_pay],
  ];
  const deductions = [
    ["PF", slip.pf],
    ["ESI", slip.esi],
    ["Professional tax", slip.pt],
    ["Other", slip.other_deduction],
  ];

  return (
    <div className="min-h-screen bg-[#e8dfd0] p-6">
      <div className="no-print mb-4 flex gap-3">
        <button onClick={() => window.print()} className="rounded-full bg-[#8b2e1f] px-4 py-2 text-white">
          Print / Save PDF
        </button>
        <button onClick={() => nav("/staff/payroll")} className="rounded-full border px-4 py-2">
          Back to payroll
        </button>
      </div>
      <article className="print-area ticket mx-auto w-[420px] p-6 text-sm">
        <div className="flex justify-center">
          <BrandLockup variant="print" />
        </div>
        <p className="text-center text-xs">
          {settings.address}
          <br />
          Salary slip · {slip.period}
        </p>
        <hr className="my-3 border-dashed" />
        <p>
          {slip.employee_name} ({slip.employee_code})
        </p>
        <p>{slip.grade_title}</p>
        <p>
          Payable {slip.payable_days} / {slip.working_days} days · OT {slip.ot_hours}h
        </p>
        <hr className="my-3 border-dashed" />
        <p className="font-bold">Earnings</p>
        {earnings.map(([k, v]) => (
          <Row key={k} label={k} value={v} />
        ))}
        <p className="mt-2 font-bold">Deductions</p>
        {deductions.map(([k, v]) => (
          <Row key={k} label={k} value={v} />
        ))}
        <hr className="my-3 border-dashed" />
        <Row label="Gross" value={slip.gross} />
        <p className="mt-2 flex justify-between text-base font-bold">
          <span>NET PAY</span>
          <span>{rupee(slip.net)}</span>
        </p>
        <p className="mt-3 text-xs">
          Status: {slip.status.toUpperCase()} {slip.paid_via ? `· ${slip.paid_via}` : ""}
        </p>
        <p className="mt-6 text-center text-xs">This is a computer-generated slip for {brandName(settings)} staff.</p>
      </article>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <p className="flex justify-between">
      <span>{label}</span>
      <span>{rupee(value)}</span>
    </p>
  );
}
