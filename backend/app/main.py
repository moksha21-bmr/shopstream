import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request

from app.realtime import manager
from app.routers import admin, analytics, auth, catalog, orders, payments, ws


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Remember the server's event loop, so ordinary code can push messages
    manager.loop = asyncio.get_running_loop()
    yield


app = FastAPI(title="ShopStream API", lifespan=lifespan)

# The product list is public, so browsers may keep it. Everything else is private.
CACHEABLE_PREFIXES = ("/api/products", "/api/categories")


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    path = request.url.path
    if path.startswith("/api/") and not path.startswith(CACHEABLE_PREFIXES):
        response.headers["Cache-Control"] = "no-store"
    if request.headers.get("x-forwarded-proto") == "https":
        response.headers["Strict-Transport-Security"] = "max-age=31536000"
    return response


app.include_router(catalog.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(admin.router, prefix="/api")
app.include_router(analytics.router, prefix="/api")
app.include_router(orders.router, prefix="/api")
app.include_router(payments.router, prefix="/api")
app.include_router(payments.gateway_router, prefix="/api")
app.include_router(ws.router, prefix="/api")


@app.get("/health")
def health():
    return {"status": "ok"}