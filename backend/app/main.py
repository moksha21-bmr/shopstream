from fastapi import FastAPI

from app.routers import admin, auth, catalog, orders, payments

app = FastAPI(title="ShopStream API")

app.include_router(catalog.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(admin.router, prefix="/api")
app.include_router(orders.router, prefix="/api")
app.include_router(payments.router, prefix="/api")
app.include_router(payments.gateway_router, prefix="/api")


@app.get("/health")
def health():
    return {"status": "ok"}