from fastapi import FastAPI

from app.routers import catalog

app = FastAPI(title="ShopStream API")

app.include_router(catalog.router, prefix="/api")


@app.get("/health")
def health():
    return {"status": "ok"}