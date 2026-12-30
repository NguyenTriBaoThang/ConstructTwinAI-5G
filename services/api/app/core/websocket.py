"""Project-scoped authenticated WebSocket broadcast manager for Digital Twin live sync."""
from __future__ import annotations

import asyncio
import json
from collections import defaultdict
from typing import Any

from fastapi import WebSocket


class TwinWebSocketManager:
    def __init__(self) -> None:
        self._connections: dict[str, set[WebSocket]] = defaultdict(set)
        self._lock = asyncio.Lock()

    async def connect(self, project_id: str, ws: WebSocket) -> None:
        await ws.accept()
        async with self._lock:
            self._connections[project_id].add(ws)

    async def disconnect(self, project_id: str, ws: WebSocket) -> None:
        async with self._lock:
            self._connections[project_id].discard(ws)
            if not self._connections[project_id]:
                self._connections.pop(project_id, None)

    async def broadcast(self, project_id: str, message: dict[str, Any]) -> None:
        payload = json.dumps(message, default=str)
        async with self._lock:
            targets = list(self._connections.get(project_id, ()))
        stale: list[WebSocket] = []
        for ws in targets:
            try:
                await ws.send_text(payload)
            except Exception:
                stale.append(ws)
        if stale:
            async with self._lock:
                for ws in stale:
                    self._connections[project_id].discard(ws)

    def broadcast_sync(self, project_id: str, message: dict[str, Any]) -> None:
        """Fire-and-forget wrapper when called from synchronous endpoints/threads."""
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(self.broadcast(project_id, message))
        except RuntimeError:
            pass

    @property
    def active_counts(self) -> dict[str, int]:
        return {pid: len(conns) for pid, conns in self._connections.items()}


ws_manager = TwinWebSocketManager()
