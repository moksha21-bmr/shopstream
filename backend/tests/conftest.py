import secrets
import types

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

from app.config import settings

TEST_DB_NAME = "shopstream_test"
PASSWORD = "Test@1234"
ADDRESS = {
    "full_name": "Test Buyer",
    "phone": "9876543210",
    "line1": "12 Main Road",
    "city": "Vijayawada",
    "state": "Andhra Pradesh",
    "postal_code": "520001",
}

# ---- Safety checks, before anything touches a database ----
_dev_url = make_url(settings.database_url)
if not _dev_url.drivername.startswith("postgresql"):
    pytest.exit("The tests need a PostgreSQL DATABASE_URL (see backend/.env)", returncode=2)
if _dev_url.host not in ("localhost", "127.0.0.1"):
    pytest.exit(
        f"Refusing to run: the database host is '{_dev_url.host}', not localhost",
        returncode=2,
    )

# Point the app at the test database BEFORE the app creates its engine
_test_url = _dev_url.set(database=TEST_DB_NAME)
settings.database_url = _test_url.render_as_string(hide_password=False)


def _ensure_database() -> None:
    admin = create_engine(_dev_url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        exists = conn.execute(
            text("SELECT 1 FROM pg_database WHERE datname = :name"),
            {"name": TEST_DB_NAME},
        ).scalar()
        if not exists:
            conn.execute(text(f'CREATE DATABASE "{TEST_DB_NAME}"'))
    admin.dispose()


_ensure_database()

# These imports must come after the settings change above
from app import emails, models  # noqa: E402
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.routers import payments  # noqa: E402
from app.security import hash_password  # noqa: E402
from app.ratelimit import login_failures, registrations  # noqa: E402

@pytest.fixture(scope="session", autouse=True)
def database():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    engine.dispose()


@pytest.fixture(autouse=True)
def clean_tables():
    yield
    names = ", ".join(f'"{table.name}"' for table in Base.metadata.sorted_tables)
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))


@pytest.fixture(autouse=True)
def sent_emails(monkeypatch):
    """Record confirmation emails instead of sending them, and skip the webhook delay."""
    sent = []
    monkeypatch.setattr(
        emails, "send_order_confirmation_async", lambda order_id: sent.append(order_id)
    )
    monkeypatch.setattr(payments, "time", types.SimpleNamespace(sleep=lambda seconds: None))
    return sent


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def make_user():
    def _make(email="buyer@example.com", role="customer", name="Test Buyer"):
        with SessionLocal() as db:
            user = models.User(
                email=email,
                password_hash=hash_password(PASSWORD),
                full_name=name,
                role=role,
                email_verified=True,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            return {"id": user.id, "email": email}

    return _make


@pytest.fixture
def auth(client):
    def _auth(email):
        response = client.post(
            "/api/auth/login", json={"email": email, "password": PASSWORD}
        )
        assert response.status_code == 200, response.text
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    return _auth


@pytest.fixture
def make_product():
    def _make(name="Test Product", price=50000, stock=10, active=True):
        with SessionLocal() as db:
            product = models.Product(
                name=name,
                slug=f"{name.lower().replace(' ', '-')}-{secrets.token_hex(3)}",
                description="",
                price_paise=price,
                stock=stock,
                is_active=active,
            )
            db.add(product)
            db.commit()
            db.refresh(product)
            return product.id

    return _make


@pytest.fixture
def place_order(client):
    def _place(headers, product_id, quantity=1):
        return client.post(
            "/api/orders",
            headers=headers,
            json={
                "items": [{"product_id": product_id, "quantity": quantity}],
                "shipping_address": ADDRESS,
            },
        )

    return _place

@pytest.fixture(autouse=True)
def fresh_rate_limits():
    login_failures.clear()
    registrations.clear()
    yield