from __future__ import annotations

import httpx

from app.core.config import settings
from app.core.exceptions import Unauthorized, ValidationError

TOKEN_INFO_URL = "https://oauth2.googleapis.com/tokeninfo"


def verify_google_id_token(credential: str) -> dict:
    """Validate a Google ID token and return its claims.

    Uses Google's tokeninfo endpoint so no extra SDK is required. The audience
    check ties the token to this deployment's client ID.
    """
    try:
        response = httpx.get(
            TOKEN_INFO_URL, params={"id_token": credential}, timeout=5.0
        )
    except httpx.HTTPError as exc:
        raise ValidationError(
            "Google could not be reached. Try again.", code="google_unavailable"
        ) from exc
    if response.status_code != 200:
        raise Unauthorized(
            "That Google sign-in could not be verified.", code="google_invalid_token"
        )
    payload = response.json()
    if payload.get("aud") != settings.google_client_id:
        raise Unauthorized(
            "That Google sign-in was issued for another application.",
            code="google_invalid_audience",
        )
    if str(payload.get("email_verified", "")).lower() != "true" or not payload.get("email"):
        raise Unauthorized(
            "Your Google email is not verified.", code="google_email_unverified"
        )
    return payload
