PASSWORD = "Test@1234"
LOGIN = "/api/auth/login"


def bad_login(client, email="buyer@example.com"):
    return client.post(LOGIN, json={"email": email, "password": "Wrong@1234"})


def good_login(client, email="buyer@example.com"):
    return client.post(LOGIN, json={"email": email, "password": PASSWORD})


def test_five_wrong_passwords_lock_the_account_for_a_while(client, make_user):
    make_user()
    for _ in range(5):
        assert bad_login(client).status_code == 401
    blocked = bad_login(client)
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) > 0
    # Even the right password is refused during the pause
    assert good_login(client).status_code == 429


def test_a_lockout_does_not_affect_other_accounts(client, make_user):
    make_user(email="a@example.com")
    make_user(email="b@example.com")
    for _ in range(6):
        bad_login(client, "a@example.com")
    assert good_login(client, "b@example.com").status_code == 200


def test_a_successful_login_resets_the_failure_count(client, make_user):
    make_user()
    for _ in range(4):
        bad_login(client)
    assert good_login(client).status_code == 200
    for _ in range(4):
        assert bad_login(client).status_code == 401


def test_unknown_emails_are_limited_too(client):
    for _ in range(5):
        assert bad_login(client, "ghost@example.com").status_code == 401
    assert bad_login(client, "ghost@example.com").status_code == 429


def test_registration_is_limited_per_address(client):
    def register(email, **kwargs):
        return client.post(
            "/api/auth/register",
            json={"email": email, "password": PASSWORD, "full_name": "Test"},
            **kwargs,
        )

    for i in range(20):
        assert register(f"user{i}@example.com").status_code == 201
    assert register("extra@example.com").status_code == 429
    elsewhere = register("extra@example.com", headers={"cf-connecting-ip": "203.0.113.9"})
    assert elsewhere.status_code == 201


def test_security_headers_are_added(client):
    response = client.get("/health")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert "strict-transport-security" not in response.headers
    secure = client.get("/health", headers={"x-forwarded-proto": "https"})
    assert "strict-transport-security" in secure.headers


def test_private_responses_are_not_cached_but_the_catalogue_can_be(
    client, make_user, auth
):
    make_user()
    private = client.get("/api/auth/me", headers=auth("buyer@example.com"))
    assert private.headers["cache-control"] == "no-store"
    assert "cache-control" not in client.get("/api/products").headers


def test_product_asset_paths_must_be_safe(client, make_user, auth):
    make_user(email="boss@example.com", role="admin")
    headers = auth("boss@example.com")

    def create(image):
        return client.post(
            "/api/admin/products",
            headers=headers,
            json={"name": "Lamp", "price_paise": 1000, "stock": 1, "image_urls": [image]},
        )

    assert create("javascript:alert(1)").status_code == 422
    assert create("//evil.example/x.png").status_code == 422
    assert create("/images/products/lamp-1.webp").status_code == 201


def test_absurd_product_values_are_refused(client, make_user, auth):
    make_user(email="boss@example.com", role="admin")
    response = client.post(
        "/api/admin/products",
        headers=auth("boss@example.com"),
        json={"name": "Lamp", "price_paise": 10**12, "stock": 1},
    )
    assert response.status_code == 422