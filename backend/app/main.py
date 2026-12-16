from fastapi import FastAPI

app = FastAPI(title="ShopStream API")


@app.get("/health")
def health():
    return {"status": "ok"}