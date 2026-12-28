from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.models import User

CREDENTIALS = {"email": "asha@example.com", "password": "correct-horse-9"}


def test_register_hashes_password_and_returns_token(client, db, make_user):
    headers = make_user()
    user = db.query(User).one()
    assert user.hashed_password.startswith("$argon2")
    me = client.get("/api/v1/auth/me", headers=headers).json()["data"]
    assert me["email"] == "asha@example.com"
    assert "hashed_password" not in me


def test_duplicate_email_is_rejected_case_insensitively(client, make_user):
    make_user()
    response = client.post(
        "/api/v1/auth/register",
        json={**CREDENTIALS, "email": "ASHA@example.com", "full_name": "Other"},
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "conflict"


def test_login(client, make_user):
    make_user()
    assert client.post("/api/v1/auth/login", json=CREDENTIALS).status_code == 200
    for bad in ({**CREDENTIALS, "password": "wrong"}, {**CREDENTIALS, "email": "no@example.com"}):
        response = client.post("/api/v1/auth/login", json=bad)
        assert response.status_code == 401
        assert response.json()["error"]["message"] == "Incorrect email or password"


def test_inactive_user_loses_access(client, db, make_user):
    headers = make_user()
    db.query(User).update({User.is_active: False})
    db.commit()
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    assert client.post("/api/v1/auth/login", json=CREDENTIALS).status_code == 401


def test_missing_or_invalid_token(client):
    assert client.get("/api/v1/auth/me").status_code == 401
    bad = {"Authorization": "Bearer nonsense"}
    assert client.get("/api/v1/auth/me", headers=bad).status_code == 401


def test_validation_errors_do_not_echo_password(client):
    response = client.post(
        "/api/v1/auth/register", json={"full_name": " ", "email": "x", "password": "short"}
    )
    assert response.status_code == 422
    assert {d["field"] for d in response.json()["error"]["details"]} == {
        "full_name",
        "email",
        "password",
    }
    assert "short\"" not in response.text


def test_login_is_rate_limited(client):
    limiter.enabled = True
    limiter.reset()
    try:
        codes = [
            client.post("/api/v1/auth/login", json=CREDENTIALS).status_code for _ in range(11)
        ]
    finally:
        limiter.enabled = False
        limiter.reset()
    assert codes[:10] == [401] * 10
    assert codes[10] == 429


def test_sign_up_can_be_closed(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "allow_registration", False)
    body = {"full_name": "A B", "email": "a@example.com", "password": "long-enough-1"}
    response = client.post("/api/v1/auth/register", json=body)
    assert response.status_code == 403
    assert response.json()["error"]["message"] == "Sign-up is closed on this server"

