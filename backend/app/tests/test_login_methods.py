"""Alternative sign-in methods: email password and Google ID tokens."""

from __future__ import annotations

from app.core.config import settings
from app.tests.conftest import TEST_PASSWORD


def test_login_with_email(client, user_factory):
    user = user_factory(roles=["property_seeker"], email="Email-Login@Example.com")
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "email-login@example.com", "password": TEST_PASSWORD},
    )
    assert response.status_code == 200, response.text
    assert response.json()["user"]["id"] == str(user.id)
    assert client.cookies.get("findora_session")


def test_login_requires_a_phone_or_email(client):
    response = client.post("/api/v1/auth/login", json={"password": TEST_PASSWORD})
    assert response.status_code == 422


def test_google_login_is_rejected_when_not_configured(client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "")
    response = client.post("/api/v1/auth/google", json={"credential": "x" * 40})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "google_not_configured"


def test_password_reset_over_sms(client, user_factory):
    user = user_factory(roles=["property_seeker"])
    response = client.post("/api/v1/auth/forgot-password", json={"phone": user.phone})
    assert response.status_code == 200, response.text
    code = response.json()["otp_debug"]
    assert code, "debug OTP should be exposed in test mode"

    reset = client.post(
        "/api/v1/auth/reset-password",
        json={"phone": user.phone, "code": code, "new_password": "NewPass123!"},
    )
    assert reset.status_code == 200, reset.text
    login = client.post(
        "/api/v1/auth/login", json={"phone": user.phone, "password": "NewPass123!"}
    )
    assert login.status_code == 200, login.text


def test_password_reset_over_email(client, user_factory):
    user = user_factory(roles=["property_seeker"], email="reset-me@example.com")
    response = client.post(
        "/api/v1/auth/forgot-password", json={"email": "reset-me@example.com"}
    )
    assert response.status_code == 200, response.text
    code = response.json()["otp_debug"]
    assert code

    reset = client.post(
        "/api/v1/auth/reset-password",
        json={"email": "reset-me@example.com", "code": code, "new_password": "NewPass123!"},
    )
    assert reset.status_code == 200, reset.text


def test_password_reset_does_not_reveal_unknown_accounts(client):
    response = client.post(
        "/api/v1/auth/forgot-password", json={"phone": "+254799999999"}
    )
    assert response.status_code == 200
    assert response.json()["otp_debug"] is None


def test_password_reset_rejects_a_wrong_code(client, user_factory):
    user = user_factory(roles=["property_seeker"])
    response = client.post("/api/v1/auth/forgot-password", json={"phone": user.phone})
    code = response.json()["otp_debug"]
    wrong = "000000" if code != "000000" else "111111"
    reset = client.post(
        "/api/v1/auth/reset-password",
        json={"phone": user.phone, "code": wrong, "new_password": "NewPass123!"},
    )
    assert reset.status_code == 422
