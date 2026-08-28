from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from . import models, schemas
from .database import get_db
from .payroll import compute_payslip, monthly_from_grade

router = APIRouter(prefix="/api/hr", tags=["hr"])


def _employee_out(emp: models.Employee) -> schemas.EmployeeOut:
    data = schemas.EmployeeOut.model_validate(emp)
    if emp.grade:
        data.grade_title = emp.grade.title
        data.department = emp.grade.department
        basic = emp.basic_override if emp.basic_override else emp.grade.basic
        data.monthly_ctc = monthly_from_grade(emp.grade, basic)["gross"]
    return data


def _att_out(row: models.Attendance) -> schemas.AttendanceOut:
    data = schemas.AttendanceOut.model_validate(row)
    if row.employee:
        data.employee_name = row.employee.name
        data.employee_code = row.employee.code
    return data


@router.get("/grades", response_model=list[schemas.SalaryGradeOut])
def list_grades(db: Session = Depends(get_db)):
    return db.query(models.SalaryGrade).order_by(models.SalaryGrade.basic.desc()).all()


@router.post("/grades", response_model=schemas.SalaryGradeOut)
def create_grade(payload: schemas.SalaryGradeIn, db: Session = Depends(get_db)):
    row = models.SalaryGrade(**payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.patch("/grades/{grade_id}", response_model=schemas.SalaryGradeOut)
def patch_grade(grade_id: int, payload: schemas.SalaryGradeIn, db: Session = Depends(get_db)):
    row = db.get(models.SalaryGrade, grade_id)
    if not row:
        raise HTTPException(status_code=404, detail="Grade not found")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row


@router.get("/employees", response_model=list[schemas.EmployeeOut])
def list_employees(db: Session = Depends(get_db)):
    rows = db.query(models.Employee).options(joinedload(models.Employee.grade)).order_by(models.Employee.code).all()
    return [_employee_out(e) for e in rows]


@router.post("/employees", response_model=schemas.EmployeeOut)
def create_employee(payload: schemas.EmployeeIn, db: Session = Depends(get_db)):
    if db.query(models.Employee).filter_by(code=payload.code).first():
        raise HTTPException(status_code=400, detail="Employee code already exists")
    data = payload.model_dump()
    if not data.get("join_date"):
        data["join_date"] = datetime.utcnow()
    emp = models.Employee(**data)
    db.add(emp)
    db.commit()
    db.refresh(emp)
    emp = db.query(models.Employee).options(joinedload(models.Employee.grade)).filter_by(id=emp.id).one()
    return _employee_out(emp)


@router.patch("/employees/{emp_id}", response_model=schemas.EmployeeOut)
def patch_employee(emp_id: int, payload: schemas.EmployeeUpdate, db: Session = Depends(get_db)):
    emp = db.get(models.Employee, emp_id)
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    for key, value in payload.model_dump(exclude_none=True).items():
        setattr(emp, key, value)
    db.commit()
    emp = db.query(models.Employee).options(joinedload(models.Employee.grade)).filter_by(id=emp_id).one()
    return _employee_out(emp)


@router.get("/attendance", response_model=list[schemas.AttendanceOut])
def list_attendance(
    work_date: str | None = None,
    period: str | None = None,
    from_date: str | None = None,
    to_date: str | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(models.Attendance).options(joinedload(models.Attendance.employee))
    if work_date:
        q = q.filter_by(work_date=work_date)
    if period:
        q = q.filter(models.Attendance.work_date.startswith(period))
    if from_date:
        q = q.filter(models.Attendance.work_date >= from_date)
    if to_date:
        q = q.filter(models.Attendance.work_date <= to_date)
    rows = q.order_by(models.Attendance.work_date.desc(), models.Attendance.id).all()
    return [_att_out(r) for r in rows]


@router.post("/attendance", response_model=schemas.AttendanceOut)
def mark_attendance(payload: schemas.AttendanceIn, db: Session = Depends(get_db)):
    emp = db.get(models.Employee, payload.employee_id)
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    row = (
        db.query(models.Attendance)
        .filter_by(employee_id=payload.employee_id, work_date=payload.work_date)
        .first()
    )
    if row:
        for key, value in payload.model_dump().items():
            setattr(row, key, value)
    else:
        row = models.Attendance(**payload.model_dump())
        db.add(row)
    db.commit()
    db.refresh(row)
    row = db.query(models.Attendance).options(joinedload(models.Attendance.employee)).filter_by(id=row.id).one()
    return _att_out(row)


@router.post("/payroll/generate", response_model=schemas.PayrollSummary)
def generate_payroll(payload: schemas.PayrollGenerate, db: Session = Depends(get_db)):
    period = payload.period
    if len(period) != 7 or period[4] != "-":
        raise HTTPException(status_code=400, detail="Period must be YYYY-MM")
    people = (
        db.query(models.Employee)
        .options(joinedload(models.Employee.grade))
        .filter(models.Employee.status != "exited")
        .all()
    )
    slips: list[models.Payslip] = []
    for emp in people:
        if not emp.grade:
            continue
        rows = (
            db.query(models.Attendance)
            .filter(models.Attendance.employee_id == emp.id, models.Attendance.work_date.startswith(period))
            .all()
        )
        calc = compute_payslip(emp, emp.grade, period, rows, payload.other_deduction)
        existing = db.query(models.Payslip).filter_by(employee_id=emp.id, period=period).first()
        if existing and existing.status == "paid":
            slips.append(existing)
            continue
        if existing:
            for key, value in calc.items():
                setattr(existing, key, value)
            slips.append(existing)
        else:
            slip = models.Payslip(**calc)
            db.add(slip)
            slips.append(slip)
    db.commit()
    for s in slips:
        db.refresh(s)
    out = [schemas.PayslipOut.model_validate(s) for s in slips]
    gross = sum(s.gross for s in out)
    deductions = sum(s.pf + s.esi + s.pt + s.other_deduction for s in out)
    return schemas.PayrollSummary(
        period=period,
        headcount=len(out),
        gross=round(gross, 2),
        deductions=round(deductions, 2),
        net=round(sum(s.net for s in out), 2),
        slips=out,
    )


@router.get("/payslips", response_model=list[schemas.PayslipOut])
def list_payslips(period: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Payslip)
    if period:
        q = q.filter_by(period=period)
    return q.order_by(models.Payslip.employee_code).all()


@router.get("/payslips/{slip_id}", response_model=schemas.PayslipOut)
def get_payslip(slip_id: int, db: Session = Depends(get_db)):
    row = db.get(models.Payslip, slip_id)
    if not row:
        raise HTTPException(status_code=404, detail="Payslip not found")
    return row


@router.post("/payslips/{slip_id}/pay", response_model=schemas.PayslipOut)
def pay_slip(slip_id: int, payload: schemas.PayslipStatus, db: Session = Depends(get_db)):
    row = db.get(models.Payslip, slip_id)
    if not row:
        raise HTTPException(status_code=404, detail="Payslip not found")
    row.status = payload.status
    row.paid_via = payload.paid_via
    if payload.status == "paid":
        row.paid_on = datetime.utcnow()
    db.commit()
    db.refresh(row)
    return row


@router.post("/payslips/pay-all")
def pay_all(period: str, paid_via: str = "bank", db: Session = Depends(get_db)):
    rows = db.query(models.Payslip).filter_by(period=period).all()
    now = datetime.utcnow()
    for row in rows:
        row.status = "paid"
        row.paid_via = paid_via
        row.paid_on = now
    db.commit()
    return {"ok": True, "count": len(rows)}
