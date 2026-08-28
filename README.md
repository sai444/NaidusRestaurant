# Naidu's Restaurant

FastAPI + React app for **Naidu's**: table QR menus, coded dishes, bookings, kitchen display, billing with print, home delivery, party orders, and table games for groups.

## What you get

- **Guest QR table** — each table has a unique QR. Guests open the digital menu, order by dish code (`TD01`, `AM01`), call a waiter, watch the running bill, and play group games.
- **Offers, delivery & party** — live promo codes, home delivery checkout, banquet trays (15+ guests).
- **Staff floor** — live table map, POS add/delete lines, kitchen tickets, menu editor, bookings, printable QR standees, thermal-style receipts (`Print / Save PDF`).
- **Application settings** — restaurant name, GST, tax, delivery fee/areas, party rules, staff PIN.
- **Accounts** — guest sign up / sign in; admin can manage the desk from the same login.
- **Team & payroll** — employee roster, daily attendance, salary grades, monthly payslips you can print.
- **Games at the table** — Ludo, snakes & ladders, noughts & crosses, hand cricket, plus who-pays spinner, Andhra trivia, would-you-rather, and lucky wheel (synced live for everyone on that QR).

Staff PIN: `1234`  
Admin login: `admin@naidus.local` / `admin123`

## Run with Docker

Needs [Docker Desktop](https://www.docker.com/products/docker-desktop/). PostgreSQL is included.

```powershell
copy .env.example .env
docker compose up --build
```

Point the domain **ruchiesmantra.com** (and `www`) at this machine. Nginx listens on ports **80** and **443**, so nothing else can bind port 80.

Local fallback while DNS or port 80 is not ready: [http://localhost:5181](http://localhost:5181)

Issue a Let's Encrypt certificate (after DNS is live):

```powershell
docker compose --profile ssl run --rm certbot-init
docker compose restart nginx
```

- App: [https://ruchiesmantra.com](https://ruchiesmantra.com)
- Postgres: port **55432** (user `naidus` / password `naidus` / database `naidus`)

Data lives in the `postgres_data` volume. Stop with `Ctrl+C`, then `docker compose down`. Add `-v` to wipe the database.

To inspect the database: `docker compose exec db psql -U naidus -d naidus`

## Run locally

Needs **Python 3.11+** and **Node 18+**. Uses SQLite (`backend/naidus.db`) unless `DATABASE_URL` is set.

### 1. API

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```

### 2. App

```powershell
cd frontend
npm install
npm run dev
```

Open [http://localhost:5180](http://localhost:5180)

- Home → Offers / Delivery / Party / **Open a table (demo QR)**
- **Sign up** for a guest account, or **Staff** PIN `1234`
- Admin: sign in as `admin@naidus.local` / `admin123` → Menu, Offers, Settings

Print uses the browser print dialog (receipt or QR cards). Choose your thermal printer or Save as PDF.

## Typical flow

1. Staff prints QR cards (`Staff → QR cards`) and places one on each table.
2. Guests scan → order by code or browse → kitchen sees the ticket.
3. Staff opens the table on the floor map → add/remove dishes → Print bill → Mark paid.
4. Delivery and party orders land under **Staff → Delivery**.
5. While dum biryani rests, the group plays Ludo, snakes & ladders, or spins who pays.
