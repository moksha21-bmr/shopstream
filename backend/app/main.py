import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.realtime import manager
from app.routers import admin, analytics, auth, catalog, orders, payments, ws


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Remember the server's event loop, so ordinary code can push messages
    manager.loop = asyncio.get_running_loop()
    yield


app = FastAPI(title="ShopStream API", lifespan=lifespan)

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