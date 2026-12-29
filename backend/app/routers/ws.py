import asyncio

import jwt
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool

from app.database import SessionLocal
from app.models import User
from app.realtime import manager
from app.security import decode_access_token

router = APIRouter()


def authenticate(token: str) -> tuple[int, str] | None:
    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError, TypeError):
        return None
    with SessionLocal() as db:
        user = db.get(User, user_id)
        if user is None or not user.is_active:
            return None
        return user.id, user.role


@router.websocket("/ws")
async def live_updates(ws: WebSocket) -> None:
    await ws.accept()

    # A browser cannot send headers on a WebSocket, so the first message
    # carries the login token. That keeps the token out of the address
    # and out of server logs.
    try:
        first = await asyncio.wait_for(ws.receive_json(), timeout=10)
        token = first.get("token") if first.get("type") == "auth" else None
    except Exception:
        token = None

    identity = None
    if isinstance(token, str):
        identity = await run_in_threadpool(authenticate, token)
    if identity is None:
        await ws.close(code=1008)
        return

    user_id, role = identity
    channels = [f"user:{user_id}"] + (["admin"] if role == "admin" else [])
    for channel in channels:
        manager.subscribe(channel, ws)

    try:
        await ws.send_json({"type": "ready"})
        while True:
            message = await ws.receive_text()
            if message == "ping":
                await ws.send_text("pong")
    except WebSocketDisconnect:
        pass
    finally:
        for channel in channels:
            manager.unsubscribe(channel, ws)