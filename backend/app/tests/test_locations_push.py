"""Free-text locations, reverse matching and phone push subscriptions."""

from __future__ import annotations

from app.tests.conftest import login


def test_location_typeahead_returns_structured_suggestions(client, locations):
    response = client.get("/api/v1/locations/search", params={"q": "Kehan"})
    assert response.status_code == 200, response.text
    results = response.json()["results"]
    town = next(item for item in results if item["type"] == "town")
    assert town["name"] == "Kehancha"
    assert town["county"] == "Migori"

    neighbourhood = client.get("/api/v1/locations/search", params={"q": "Amani"}).json()["results"][0]
    assert neighbourhood["type"] == "neighbourhood"
    assert neighbourhood["town_id"] == str(locations["town"].id)
    assert neighbourhood["town_name"] == "Kehancha"


def test_reverse_lookup_matches_real_neighbourhood_and_town(client, locations):
    response = client.get("/api/v1/locations/reverse", params={"lat": -1.2466, "lng": 34.6181})
    assert response.status_code == 200, response.text
    match = response.json()["match"]
    assert match is not None
    assert match["location"]["type"] == "neighbourhood"
    assert match["location"]["name"] == "Amani"
    assert match["location"]["town_id"] == str(locations["town"].id)
    assert match["nearest_town"]["name"] == "Kehancha"


def test_reverse_lookup_without_locations_is_honest(client):
    response = client.get("/api/v1/locations/reverse", params={"lat": 0, "lng": 0})
    assert response.status_code == 200
    assert response.json()["match"] is None


def test_profile_location_text_is_saved(client, user_factory):
    user = user_factory(roles=["property_seeker"])
    headers = login(client, user.phone)
    response = client.patch(
        "/api/v1/users/me",
        json={"location_text": "Kasarani, Nairobi"},
        headers=headers,
    )
    assert response.status_code == 200, response.text
    assert response.json()["user"]["profile"]["location_text"] == "Kasarani, Nairobi"


def test_push_subscription_lifecycle_and_preferences(client, user_factory):
    user = user_factory(roles=["property_seeker"])
    headers = login(client, user.phone)

    keys = client.get("/api/v1/push/vapid-key").json()
    assert keys["enabled"] is False
    assert keys["public_key"] is None

    payload = {
        "endpoint": "https://push.example.test/device-1",
        "keys": {"p256dh": "BExampleKeyMaterialForTesting1234567890", "auth": "authsecret123"},
        "user_agent": "pytest",
    }
    created = client.post("/api/v1/push/subscriptions", json=payload, headers=headers)
    assert created.status_code == 201, created.text

    listed = client.get("/api/v1/push/subscriptions").json()
    assert listed["count"] == 1
    assert listed["subscriptions"][0]["user_agent"] == "pytest"

    preferences = client.patch(
        "/api/v1/notification-preferences", json={"push": False}, headers=headers
    )
    assert preferences.json()["preferences"]["push"] is False

    removed = client.request(
        "DELETE",
        "/api/v1/push/subscriptions",
        json={"endpoint": payload["endpoint"]},
        headers=headers,
    )
    assert removed.status_code == 200, removed.text
    assert client.get("/api/v1/push/subscriptions").json()["count"] == 0
