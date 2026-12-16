from fastapi import FastAPI

from app.routers import auth, catalog

app = FastAPI(title="ShopStream API")

app.include_router(catalog.router, prefix="/api")
app.include_router(auth.router, prefix="/api")


@app.get("/health")
def health():
    return {"status": "ok"}