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
