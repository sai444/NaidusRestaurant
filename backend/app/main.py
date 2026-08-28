from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .database import Base, SessionLocal, engine, migrate, wait_for_db
from .realtime import hub
from .routers_core import UPLOAD_DIR, router as core_router
from .routers_ops import router as ops_router
from .routers_hr import router as hr_router
from .routers_finance import router as finance_router
from .seed import apply_runtime_settings, seed_if_empty

wait_for_db()
Base.metadata.create_all(bind=engine)
migrate()

with SessionLocal() as db:
    seed_if_empty(db)
    apply_runtime_settings(db)
    from .coins import backfill_paid_bills

    backfill_paid_bills(db)

app = FastAPI(title="Naidu's Restaurant", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(core_router)
app.include_router(ops_router)
app.include_router(hr_router)
app.include_router(finance_router)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


@app.get("/api/health")
def health():
    return {"ok": True}


@app.websocket("/ws/staff")
async def staff_ws(ws: WebSocket):
    await hub.connect_staff(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        hub.disconnect_staff(ws)


@app.websocket("/ws/table/{token}")
async def table_ws(token: str, ws: WebSocket):
    await hub.connect_table(token, ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        hub.disconnect_table(token, ws)
