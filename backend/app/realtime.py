import asyncio
from collections import defaultdict

from fastapi import WebSocket

from app.models import Order
from app.schemas import OrderOut


class ConnectionManager:
    """Keeps track of open WebSocket connections, grouped into channels.

    Channels: "user:<id>" for one customer, and "admin" for every admin.
    The state lives in memory, so this works for one server process."""

    def __init__(self) -> None:
        self.channels: dict[str, set[WebSocket]] = defaultdict(set)
        self.loop: asyncio.AbstractEventLoop | None = None

    def subscribe(self, channel: str, ws: WebSocket) -> None:
        self.channels[channel].add(ws)

    def unsubscribe(self, channel: str, ws: WebSocket) -> None:
        sockets = self.channels.get(channel)
        if sockets is not None:
            sockets.discard(ws)
            if not sockets:
                del self.channels[channel]

    async def _send(self, channel: str, message: dict) -> None:
        for ws in list(self.channels.get(channel, ())):
            try:
                await ws.send_json(message)
            except Exception:
                self.unsubscribe(channel, ws)

    def publish(self, channel: str, message: dict) -> None:
        """Send a message to a channel.

        Safe to call from ordinary (non-async) code running in any thread,
        and it never waits for the message to be delivered."""
        if self.loop is None or channel not in self.channels:
            return
        asyncio.run_coroutine_threadsafe(self._send(channel, message), self.loop)


manager = ConnectionManager()


def publish_order_update(order: Order) -> None:
    """Tell the customer who owns this order, and every admin, that it changed."""
    channel = f"user:{order.user_id}"
    if channel in manager.channels:
        payload = OrderOut.model_validate(order).model_dump(mode="json")
        manager.publish(channel, {"type": "order.updated", "order": payload})
    manager.publish("admin", {"type": "orders.changed", "order_id": order.id})