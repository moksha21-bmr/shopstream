PASSWORD = "Test@1234"


def register(client, email="new@example.com", password=PASSWORD, name="New Buyer"):
    return client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": name},
    )


def test_register_creates_a_customer_and_hides_the_password(client):
    response = register(client)
    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "new@example.com"
    assert body["role"] == "customer"
    assert "password" not in body
    assert "password_hash" not in body


def test_duplicate_email_is_rejected_even_with_different_capitals(client):
    assert register(client, email="Case@Example.com").status_code == 201
    assert register(client, email="case@example.com").status_code == 409


def test_short_password_is_rejected(client):
    assert register(client, password="short").status_code == 422


def test_login_returns_a_token_for_the_right_password(client, make_user):
    make_user(email="buyer@example.com")
    response = client.post(
        "/api/auth/login", json={"email": "buyer@example.com", "password": PASSWORD}
    )
    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["user"]["email"] == "buyer@example.com"


def test_wrong_password_and_unknown_email_give_the_same_error(client, make_user):
    make_user(email="buyer@example.com")
    wrong = client.post(
        "/api/auth/login", json={"email": "buyer@example.com", "password": "Wrong@1234"}
    )
    unknown = client.post(
        "/api/auth/login", json={"email": "nobody@example.com", "password": PASSWORD}
    )
    assert wrong.status_code == unknown.status_code == 401
    # The same message, so an attacker cannot tell which emails are registered
    assert wrong.json() == unknown.json()


def test_me_needs_a_valid_token(client, make_user, auth):
    make_user(email="buyer@example.com")
    assert client.get("/api/auth/me").status_code == 401
    fake = {"Authorization": "Bearer not-a-real-token"}
    assert client.get("/api/auth/me", headers=fake).status_code == 401
    response = client.get("/api/auth/me", headers=auth("buyer@example.com"))
    assert response.status_code == 200
    assert response.json()["email"] == "buyer@example.com"


def test_customers_cannot_use_admin_endpoints_but_admins_can(client, make_user, auth):
    make_user(email="buyer@example.com")
    make_user(email="boss@example.com", role="admin")
    assert client.get("/api/admin/stats").status_code == 401
    customer = auth("buyer@example.com")
    assert client.get("/api/admin/stats", headers=customer).status_code == 403
    admin = auth("boss@example.com")
    assert client.get("/api/admin/stats", headers=admin).status_code == 200