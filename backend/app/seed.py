from datetime import datetime, timedelta
import os
import secrets

from sqlalchemy.orm import Session

from . import models
from .auth import hash_password

TABLES = [
    ("T1", "Window 1", 2, "Window"),
    ("T2", "Window 2", 2, "Window"),
    ("T3", "Family 1", 4, "Hall"),
    ("T4", "Family 2", 4, "Hall"),
    ("T5", "Family 3", 4, "Hall"),
    ("T6", "Banquet 1", 6, "Courtyard"),
    ("T7", "Banquet 2", 6, "Courtyard"),
    ("T8", "Private", 8, "Private"),
]

# category → subcategory → dishes  (name, description, price, is_veg, spice, code)
MENU = [
    (
        "Tiffins",
        [
            (
                "Dosa",
                [
                    ("Ghee Karampodi Dosa", "Crisp dosa with ghee and spicy karam podi.", 180, True, 3, "TD01"),
                    ("Pesarattu Upma", "Moong dal dosa stuffed with upma.", 160, True, 2, "TD02"),
                ],
            ),
            (
                "Idli & Poori",
                [
                    ("Idli Sambar", "Steamed rice cakes with sambar and chutneys.", 90, True, 1, "TD03"),
                    ("Poori Masala", "Fluffy poori with potato masala.", 130, True, 1, "TD04"),
                ],
            ),
        ],
    ),
    (
        "Snacks",
        [
            (
                "Veg snacks",
                [
                    ("Mirchi Bajji", "Stuffed chilli fritters.", 80, True, 3, "SK01"),
                    ("Punugulu", "Crisp fermented rice-dal fritters.", 70, True, 2, "SK02"),
                    ("Masala Vada", "Chana dal vada with onion and green chilli.", 70, True, 2, "SK03"),
                ],
            ),
            (
                "Non-veg snacks",
                [
                    ("Chicken Pakoda", "Spiced chicken fritters.", 180, False, 3, "SK04"),
                    ("Natu Kodi Ghee Roast", "Country chicken ghee roast bites.", 260, False, 4, "SK05"),
                ],
            ),
        ],
    ),
    (
        "Andhra Meals",
        [
            (
                "Veg meals",
                [
                    ("Unlimited Veg Meals", "Rice, sambar, two veg, pickle, curd and papad.", 220, True, 2, "ML01"),
                    ("Mini Veg Meals", "Rice, sambar, one veg and pickle.", 160, True, 2, "ML02"),
                ],
            ),
            (
                "Non-veg meals",
                [
                    ("Chicken Meals", "Rice, sambar, chicken curry, pickle and papad.", 280, False, 3, "ML03"),
                    ("Fish Meals", "Rice, sambar, chepala pulusu and pickle.", 320, False, 3, "ML04"),
                ],
            ),
        ],
    ),
    (
        "Andhra Mains",
        [
            (
                "Veg curries",
                [
                    ("Guthi Vankaya", "Stuffed baby eggplant in peanut gravy.", 240, True, 2, "AM03"),
                ],
            ),
            (
                "Non-veg curries",
                [
                    ("Gongura Chicken", "Tangy roselle-leaf chicken curry.", 320, False, 4, "AM01"),
                    ("Nellore Chepala Pulusu", "Tamarind fish curry, Nellore style.", 380, False, 3, "AM02"),
                    ("Royyala Iguru", "Andhra prawn fry with red chilli.", 420, False, 4, "AM04"),
                ],
            ),
        ],
    ),
    (
        "Biryani & Rice",
        [
            (
                "Biryani",
                [
                    ("Naidu's Dum Biryani", "Slow-cooked Hyderabadi chicken dum.", 340, False, 2, "BR01"),
                    ("Veg Dum Biryani", "Fragrant basmati with garden vegetables.", 260, True, 2, "BR02"),
                ],
            ),
            (
                "Rice",
                [
                    ("Pulihora", "Temple-style tamarind rice.", 140, True, 2, "BR03"),
                    ("Curd Rice", "Cooling tempered yogurt rice.", 110, True, 0, "BR04"),
                    ("Lemon Rice", "Tangy temple-style lemon rice.", 140, True, 2, "BR05"),
                ],
            ),
        ],
    ),
    (
        "Breads",
        [
            (
                "Tandoor",
                [
                    ("Butter Naan", "Tandoor naan brushed with butter.", 50, True, 0, "BD01"),
                    ("Tandoori Roti", "Whole-wheat tandoor roti.", 30, True, 0, "BD02"),
                    ("Garlic Kulcha", "Stuffed kulcha with garlic.", 70, True, 0, "BD03"),
                ],
            ),
        ],
    ),
    (
        "Drinks & Desserts",
        [
            (
                "Drinks",
                [
                    ("Filter Coffee", "South Indian decoction coffee.", 50, True, 0, "DD01"),
                    ("Fresh Lime Soda", "Sweet, salt or mixed.", 60, True, 0, "DD02"),
                ],
            ),
            (
                "Desserts",
                [
                    ("Qubani ka Meetha", "Stewed apricots with cream.", 140, True, 0, "DD03"),
                    ("Double ka Meetha", "Hyderabadi bread pudding.", 130, True, 0, "DD04"),
                ],
            ),
        ],
    ),
]


def _add_dish(db: Session, category_id: int, subcategory_id: int, name: str, desc: str, price: float, veg: bool, spice: int, code: str) -> None:
    existing = db.query(models.MenuItem).filter_by(code=code).first()
    if existing:
        if existing.subcategory_id is None:
            existing.subcategory_id = subcategory_id
            existing.category_id = category_id
        return
    db.add(
        models.MenuItem(
            category_id=category_id,
            subcategory_id=subcategory_id,
            name=name,
            description=desc,
            price=price,
            is_veg=veg,
            spice_level=spice,
            code=code,
            image_url="",
        )
    )


def seed_menu_tree(db: Session, only_missing: bool = False) -> None:
    cats = {c.name.strip().lower(): c for c in db.query(models.MenuCategory).all()}
    next_sort = (max((c.sort_order for c in cats.values()), default=-1) + 1)
    for idx, (cat_name, subs) in enumerate(MENU):
        key = cat_name.strip().lower()
        cat = cats.get(key)
        if cat is None:
            if only_missing and cats:
                cat = models.MenuCategory(name=cat_name, sort_order=next_sort)
                next_sort += 1
                db.add(cat)
                db.flush()
                cats[key] = cat
            elif not only_missing:
                cat = models.MenuCategory(name=cat_name, sort_order=idx)
                db.add(cat)
                db.flush()
                cats[key] = cat
            else:
                continue
        existing_subs = {s.name.strip().lower(): s for s in cat.subcategories}
        for sidx, (sub_name, items) in enumerate(subs):
            sub = existing_subs.get(sub_name.strip().lower())
            if sub is None:
                sub = models.MenuSubcategory(category_id=cat.id, name=sub_name, sort_order=sidx)
                db.add(sub)
                db.flush()
                existing_subs[sub_name.strip().lower()] = sub
            for name, desc, price, veg, spice, code in items:
                _add_dish(db, cat.id, sub.id, name, desc, price, veg, spice, code)
    db.commit()


def arrange_menu(db: Session) -> None:
    """Dining order: tiffins → snacks → meals → mains → rice → breads → drinks."""
    cats = {c.name.strip().lower(): c for c in db.query(models.MenuCategory).all()}
    known = {name.strip().lower() for name, _ in MENU}
    for idx, (cat_name, subs) in enumerate(MENU):
        cat = cats.get(cat_name.strip().lower())
        if not cat:
            continue
        cat.sort_order = idx
        subs_by_name = {s.name.strip().lower(): s for s in cat.subcategories}
        allowed = set()
        for sidx, (sub_name, items) in enumerate(subs):
            allowed.add(sub_name.strip().lower())
            sub = subs_by_name.get(sub_name.strip().lower())
            if not sub:
                continue
            sub.sort_order = sidx
            for _name, _desc, _price, _veg, _spice, code in items:
                dish = db.query(models.MenuItem).filter_by(code=code).first()
                if dish:
                    dish.category_id = cat.id
                    dish.subcategory_id = sub.id
        for sub in list(cat.subcategories):
            if sub.name.strip().lower() not in allowed and not sub.items:
                db.delete(sub)
    extras = [c for c in db.query(models.MenuCategory).all() if c.name.strip().lower() not in known]
    extras.sort(key=lambda c: (c.sort_order, c.id))
    for i, cat in enumerate(extras):
        cat.sort_order = len(MENU) + i
    db.commit()


def apply_runtime_settings(db: Session) -> None:
    url = os.getenv("FRONTEND_URL")
    row = db.query(models.Settings).first()
    if row and url and row.frontend_url != url:
        row.frontend_url = url
        db.commit()


def seed_if_empty(db: Session) -> None:
    if db.query(models.Settings).first() is None:
        db.add(models.Settings(frontend_url=os.getenv("FRONTEND_URL", "http://localhost:5180")))
        db.commit()

    if db.query(models.User).filter_by(role="admin").first() is None:
        db.add(
            models.User(
                name="Lakshmi Naidu",
                email="admin@naidus.local",
                phone="+91 98765 43210",
                address="12 MG Road, Hyderabad",
                password_hash=hash_password("admin123"),
                role="admin",
            )
        )
        db.commit()

    if db.query(models.DiningTable).count() == 0:
        for number, name, seats, zone in TABLES:
            db.add(
                models.DiningTable(
                    number=number,
                    name=name,
                    seats=seats,
                    zone=zone,
                    qr_token=secrets.token_urlsafe(8),
                    status="available",
                )
            )
        db.commit()

    if db.query(models.MenuCategory).count() == 0:
        seed_menu_tree(db, only_missing=False)
    elif db.query(models.MenuSubcategory).count() == 0:
        seed_menu_tree(db, only_missing=True)
    arrange_menu(db)

    if db.query(models.Booking).count() == 0:
        tables = db.query(models.DiningTable).all()
        soon = datetime.utcnow() + timedelta(hours=3)
        later = datetime.utcnow() + timedelta(days=1, hours=2)
        db.add(
            models.Booking(
                table_id=tables[5].id if tables else None,
                guest_name="Ananya Reddy",
                phone="9876500001",
                party_size=6,
                booked_for=soon,
                notes="Birthday — prefer courtyard",
                status="confirmed",
            )
        )
        db.add(
            models.Booking(
                table_id=None,
                guest_name="Karthik Naidu",
                phone="9876500002",
                party_size=4,
                booked_for=later,
                notes="Window if possible",
                status="pending",
            )
        )
        db.commit()

    if db.query(models.Offer).count() == 0:
        until = datetime.utcnow() + timedelta(days=45)
        db.add_all(
            [
                models.Offer(
                    title="Weekday tiffin 20% off",
                    description="Dosa, pesarattu, idli and poori before 4 PM. Use the code at delivery checkout.",
                    badge="20% OFF",
                    code="TIFFIN20",
                    discount_percent=20,
                    min_order=199,
                    valid_until=until,
                    applies_to="delivery",
                ),
                models.Offer(
                    title="Free delivery over ₹799",
                    description="Home delivery across listed Hyderabad pockets. Waives the delivery fee automatically when the cart clears ₹799 — no code needed.",
                    badge="FREE DELIVERY",
                    code="FREEDEL",
                    discount_amount=0,
                    min_order=799,
                    valid_until=until,
                    applies_to="delivery",
                    waives_delivery=True,
                ),
                models.Offer(
                    title="Family dum combo",
                    description="Naidu's dum biryani + two Andhra mains. Show this at the table or use the code on delivery.",
                    badge="COMBO",
                    code="DUMCOMBO",
                    discount_amount=80,
                    min_order=600,
                    valid_until=until,
                    applies_to="all",
                ),
                models.Offer(
                    title="Party platter 15% off",
                    description="Banquet and courtyard parties of 15+ guests. Book 24 hours ahead.",
                    badge="15% OFF",
                    code="PARTY15",
                    discount_percent=15,
                    min_order=3000,
                    valid_until=until,
                    applies_to="party",
                ),
            ]
        )
        db.commit()

    seed_hr(db)


GRADES = [
    ("Restaurant Manager", "Admin", 28000, 40, 10, 8000, 2000, 12, 0, 200, 0, "Runs floor, bookings, and payroll."),
    ("Head Chef", "Kitchen", 26000, 40, 10, 6000, 2500, 12, 0, 200, 150, "Kitchen lead. OT for banquet nights."),
    ("Cook", "Kitchen", 14000, 40, 10, 2500, 1800, 12, 0.75, 200, 90, "Line cook / tawa / dum."),
    ("Captain", "Floor", 16000, 40, 10, 3000, 1500, 12, 0.75, 200, 80, "Section lead, QR table ownership."),
    ("Waiter", "Floor", 11000, 40, 10, 1500, 1500, 12, 0.75, 150, 70, "Service + table games host."),
    ("Cashier", "Admin", 13000, 40, 10, 2000, 1200, 12, 0.75, 200, 0, "POS, print bills, UPI settlement."),
    ("Steward", "Housekeeping", 9000, 40, 5, 800, 1500, 12, 0.75, 0, 60, "Clearing, courtyard, pantry."),
]

TEAM = [
    ("ND001", "Lakshmi Naidu", "9876510001", "manager@naidus.local", "Restaurant Manager", "morning"),
    ("ND002", "Chef Ramesh", "9876510002", "chef@naidus.local", "Head Chef", "split"),
    ("ND003", "Suresh Babu", "9876510003", "", "Cook", "morning"),
    ("ND004", "Imran Ali", "9876510004", "", "Cook", "evening"),
    ("ND005", "Priya Rao", "9876510005", "priya@naidus.local", "Captain", "evening"),
    ("ND006", "Arjun Yadav", "9876510006", "", "Waiter", "morning"),
    ("ND007", "Meena Kumari", "9876510007", "", "Waiter", "evening"),
    ("ND008", "Vikram Singh", "9876510008", "till@naidus.local", "Cashier", "split"),
    ("ND009", "Raju", "9876510009", "", "Steward", "morning"),
]


def seed_hr(db: Session) -> None:
    if db.query(models.SalaryGrade).count() == 0:
        for title, dept, basic, hra, da, special, meal, pf, esi, pt, ot, notes in GRADES:
            db.add(
                models.SalaryGrade(
                    title=title,
                    department=dept,
                    basic=basic,
                    hra_percent=hra,
                    da_percent=da,
                    special_allowance=special,
                    meal_allowance=meal,
                    pf_percent=pf,
                    esi_percent=esi,
                    pt_amount=pt,
                    ot_rate_per_hour=ot,
                    notes=notes,
                )
            )
        db.commit()

    if db.query(models.Employee).count() == 0:
        grades = {g.title: g for g in db.query(models.SalaryGrade).all()}
        joined = datetime.utcnow() - timedelta(days=400)
        for i, (code, name, phone, email, title, shift) in enumerate(TEAM):
            db.add(
                models.Employee(
                    code=code,
                    name=name,
                    phone=phone,
                    email=email,
                    grade_id=grades[title].id,
                    join_date=joined + timedelta(days=i * 20),
                    status="active",
                    shift=shift,
                    bank_name="HDFC",
                    account_no=f"50100{i:05d}",
                    ifsc="HDFC0001234",
                )
            )
        db.commit()

    if db.query(models.Attendance).count() == 0:
        people = db.query(models.Employee).all()
        today = datetime.utcnow().date()
        grade_by_id = {g.id: g for g in db.query(models.SalaryGrade).all()}
        for emp in people:
            dept = grade_by_id.get(emp.grade_id)
            for back in range(5):
                day = today - timedelta(days=back)
                weekday = day.weekday()
                status = "weekoff" if weekday == 6 else "present"
                db.add(
                    models.Attendance(
                        employee_id=emp.id,
                        work_date=day.isoformat(),
                        status=status,
                        in_time="" if status == "weekoff" else ("09:00" if emp.shift != "evening" else "15:00"),
                        out_time="" if status == "weekoff" else ("18:00" if emp.shift != "evening" else "23:00"),
                        ot_hours=2 if dept and dept.department == "Kitchen" and back == 1 else 0,
                    )
                )
        db.commit()
