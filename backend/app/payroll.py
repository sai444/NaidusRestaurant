from calendar import monthrange

from . import models


def round2(n: float) -> float:
    return round(float(n), 2)


def monthly_from_grade(grade: models.SalaryGrade, basic: float) -> dict[str, float]:
    hra = basic * grade.hra_percent / 100
    da = basic * grade.da_percent / 100
    special = grade.special_allowance
    meal = grade.meal_allowance
    gross = basic + hra + da + special + meal
    pf = basic * grade.pf_percent / 100
    esi = gross * grade.esi_percent / 100 if gross <= 21000 else 0
    pt = grade.pt_amount if gross >= 15000 else 0
    net = gross - pf - esi - pt
    return {
        "basic": round2(basic),
        "hra": round2(hra),
        "da": round2(da),
        "special": round2(special),
        "meal": round2(meal),
        "gross": round2(gross),
        "pf": round2(pf),
        "esi": round2(esi),
        "pt": round2(pt),
        "net": round2(net),
    }


def compute_payslip(
    employee: models.Employee,
    grade: models.SalaryGrade,
    period: str,
    rows: list[models.Attendance],
    other_deduction: float = 0,
) -> dict:
    year, month = [int(p) for p in period.split("-")]
    days_in_month = monthrange(year, month)[1]
    present = sum(1 for a in rows if a.status == "present")
    half = sum(1 for a in rows if a.status == "half")
    leave = sum(1 for a in rows if a.status == "leave")
    weekoff = sum(1 for a in rows if a.status == "weekoff")
    ot = sum(a.ot_hours for a in rows)
    marked = len(rows)

    working = float(days_in_month)
    if marked == 0:
        payable = working
        present_days = working
    else:
        unmarked = max(0.0, working - marked)
        payable = present + half * 0.5 + leave + weekoff + unmarked
        present_days = present + half * 0.5

    factor = min(1.0, payable / working) if working else 1.0
    base = employee.basic_override if employee.basic_override else grade.basic
    basic = base * factor
    hra = basic * grade.hra_percent / 100
    da = basic * grade.da_percent / 100
    special = grade.special_allowance * factor
    meal = grade.meal_allowance * factor
    ot_pay = ot * grade.ot_rate_per_hour
    gross = basic + hra + da + special + meal + ot_pay
    pf = basic * grade.pf_percent / 100
    esi = gross * grade.esi_percent / 100 if gross <= 21000 else 0.0
    pt = grade.pt_amount if gross >= 15000 else 0.0
    net = gross - pf - esi - pt - other_deduction

    return {
        "employee_id": employee.id,
        "period": period,
        "grade_title": grade.title,
        "employee_name": employee.name,
        "employee_code": employee.code,
        "working_days": round2(working),
        "payable_days": round2(payable),
        "present_days": round2(present_days),
        "ot_hours": round2(ot),
        "basic": round2(basic),
        "hra": round2(hra),
        "da": round2(da),
        "special": round2(special),
        "meal": round2(meal),
        "ot_pay": round2(ot_pay),
        "gross": round2(gross),
        "pf": round2(pf),
        "esi": round2(esi),
        "pt": round2(pt),
        "other_deduction": round2(other_deduction),
        "net": round2(net),
        "status": "processed",
    }
