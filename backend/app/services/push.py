from __future__ import annotations

import json
import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import Notification, PushSubscription

logger = logging.getLogger("findora.push")

try:  # pywebpush is optional in local/test installs.
    from pywebpush import WebPushException, webpush
except ImportError:  # pragma: no cover - exercised when the dependency is absent
    WebPushException = Exception  # type: ignore[assignment,misc]
    webpush = None  # type: ignore[assignment]


def notification_url(note: Notification) -> str:
    try:
        data = json.loads(note.data or "{}")
    except (TypeError, ValueError):
        data = {}
    if not isinstance(data, dict):
        data = {}
    if data.get("url"):
        return str(data["url"])
    if data.get("property_id"):
        return f"/properties/{data['property_id']}"
    if data.get("request_id"):
        return f"/dashboard/requests/{data['request_id']}"
    if data.get("viewing_id"):
        return "/dashboard/viewings"
    return "/dashboard/notifications"


def notification_push_payload(note: Notification) -> dict[str, Any]:
    try:
        data = json.loads(note.data or "{}")
    except (TypeError, ValueError):
        data = {}
    if not isinstance(data, dict):
        data = {}
    return {
        "title": note.title,
        "body": note.body,
        "url": notification_url(note),
        "tag": str(note.id),
        "notification_id": str(note.id),
        "data": data,
        "icon": "/icons/icon-192.png",
        "badge": "/icons/icon-192.png",
    }


def _subscription_info(row: PushSubscription) -> dict[str, Any]:
    return {
        "endpoint": row.endpoint,
        "keys": {"p256dh": row.p256dh, "auth": row.auth},
    }


def _send_to_user(
    db: Session, user_id: uuid.UUID, payload: dict[str, Any]
) -> tuple[int, int, int]:
    """Send one payload to every browser/phone subscribed by a user.

    Returns (sent, failed, removed). Expired endpoints are deleted so later
    sends do not keep paying for dead subscriptions.
    """
    if webpush is None or not settings.web_push_enabled:
        return 0, 0, 0

    rows = db.execute(
        select(PushSubscription).where(PushSubscription.user_id == user_id)
    ).scalars().all()
    if not rows:
        return 0, 0, 0

    sent = failed = removed = 0
    body = json.dumps(payload, default=str)
    for row in rows:
        try:
            webpush(
                subscription_info=_subscription_info(row),
                data=body,
                vapid_private_key=settings.vapid_private_key,
                vapid_claims={"sub": settings.vapid_subject},
                ttl=86_400,
            )
            row.last_used_at = datetime.now(UTC)
            sent += 1
        except WebPushException as exc:  # type: ignore[misc]
            status_code = getattr(getattr(exc, "response", None), "status_code", None)
            if status_code in (404, 410):
                db.delete(row)
                removed += 1
            else:
                failed += 1
                logger.warning(
                    "Web push delivery failed",
                    extra={"extra_fields": {"status": status_code, "user_id": str(user_id)}},
                )
        except Exception as exc:  # never break the notification transaction
            failed += 1
            logger.warning("Web push error: %s", exc)
    db.flush()
    return sent, failed, removed


def send_notification_push(db: Session, note: Notification) -> tuple[int, int, int]:
    return _send_to_user(db, note.user_id, notification_push_payload(note))


def send_test_push(db: Session, user_id: uuid.UUID) -> tuple[int, int, int]:
    payload = {
        "title": "Findora notifications are on",
        "body": "This device will receive genuine property, viewing and account updates.",
        "url": "/dashboard/notifications",
        "tag": "findora-test",
        "icon": "/icons/icon-192.png",
        "badge": "/icons/icon-192.png",
    }
    return _send_to_user(db, user_id, payload)
