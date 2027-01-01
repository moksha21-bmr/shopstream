import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request, status

MAX_KEYS = 10_000


class RateLimiter:
    """Allows `limit` events per `window_seconds` for each key.

    The counters live in memory, so they suit a single server process and
    start again from zero when the server restarts."""

    def __init__(self, limit: int, window_seconds: int) -> None:
        self.limit = limit
        self.window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def _recent(self, key: str, now: float) -> deque:
        hits = self._hits[key]
        while hits and hits[0] <= now - self.window:
            hits.popleft()
        return hits

    def _cleanup(self, now: float) -> None:
        # Keep memory bounded, even if someone sends endless different keys
        if len(self._hits) <= MAX_KEYS:
            return
        for key in list(self._hits):
            if not self._recent(key, now):
                del self._hits[key]
        if len(self._hits) > MAX_KEYS:
            self._hits.clear()

    def _refuse(self, hits: deque, now: float) -> None:
        wait = max(1, int(hits[0] + self.window - now) + 1)
        minutes = -(-wait // 60)
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Too many attempts. Please try again in {minutes} minute(s).",
            headers={"Retry-After": str(wait)},
        )

    def check(self, key: str) -> None:
        """Refuse if the key is already at its limit. Counts nothing."""
        now = time.monotonic()
        with self._lock:
            hits = self._recent(key, now)
            if len(hits) >= self.limit:
                self._refuse(hits, now)
            if not hits:
                del self._hits[key]

    def hit(self, key: str) -> None:
        """Refuse if the key is at its limit, otherwise count one event."""
        now = time.monotonic()
        with self._lock:
            hits = self._recent(key, now)
            if len(hits) >= self.limit:
                self._refuse(hits, now)
            hits.append(now)
            self._cleanup(now)

    def record(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            self._recent(key, now).append(now)
            self._cleanup(now)

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._hits.clear()


# 5 wrong passwords for one email, then a 10 minute pause
login_failures = RateLimiter(limit=5, window_seconds=600)
# 20 new accounts per address per hour
registrations = RateLimiter(limit=20, window_seconds=3600)


def client_ip(request: Request) -> str:
    """Best available guess of the visitor's address.

    Render runs behind Cloudflare, which sets cf-connecting-ip itself. The
    plain X-Forwarded-For header can be faked by visitors, so it is not used.
    The result is approximate, so limits based on it are kept generous."""
    address = request.headers.get("cf-connecting-ip")
    if address:
        return address.strip()
    return request.client.host if request.client else "unknown"