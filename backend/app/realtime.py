from collections import defaultdict
import json
from typing import Any

from fastapi import WebSocket


class Hub:
    def __init__(self) -> None:
        self.staff: list[WebSocket] = []
        self.tables: dict[str, list[WebSocket]] = defaultdict(list)

    async def connect_staff(self, ws: WebSocket) -> None:
        await ws.accept()
        self.staff.append(ws)

    def disconnect_staff(self, ws: WebSocket) -> None:
        if ws in self.staff:
            self.staff.remove(ws)

    async def connect_table(self, token: str, ws: WebSocket) -> None:
        await ws.accept()
        self.tables[token].append(ws)

    def disconnect_table(self, token: str, ws: WebSocket) -> None:
        if ws in self.tables[token]:
            self.tables[token].remove(ws)

    async def broadcast_staff(self, payload: dict[str, Any]) -> None:
        await self._send_many(self.staff, payload)

    async def broadcast_table(self, token: str, payload: dict[str, Any]) -> None:
        await self._send_many(self.tables.get(token, []), payload)

    async def broadcast_all(self, payload: dict[str, Any], token: str | None = None) -> None:
        await self.broadcast_staff(payload)
        if token:
            await self.broadcast_table(token, payload)

    async def _send_many(self, sockets: list[WebSocket], payload: dict[str, Any]) -> None:
        dead: list[WebSocket] = []
        text = json.dumps(payload, default=str)
        for ws in sockets:
            try:
                await ws.send_text(text)
            except Exception:
                dead.append(ws)
        for ws in dead:
            if ws in sockets:
                sockets.remove(ws)


hub = Hub()
