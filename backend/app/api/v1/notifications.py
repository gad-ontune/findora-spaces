from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.exceptions import NotFound
from app.models import Notification, NotificationPreference, PushSubscription, User
from app.schemas.payloads import (
    NotificationPreferencesIn,
    PushSubscriptionIn,
    PushUnsubscribeIn,
)
from app.services.notifications import get_preferences
from app.services.push import send_test_push
from app.services.serializers import notification_payload, utcnow

router = APIRouter(tags=["Notifications"])


@router.get("/notifications")
def list_notifications(
    unread_only: bool = Query(default=False),
    notification_type: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = select(Notification).where(Notification.user_id == user.id)
    if unread_only:
        query = query.where(Notification.read_at.is_(None))
    if notification_type:
        query = query.where(Notification.notification_type == notification_type)
    rows = db.execute(
        query.order_by(Notification.created_at.desc()).limit(limit)
    ).scalars().all()
    unread = db.execute(
        select(Notification).where(
            Notification.user_id == user.id, Notification.read_at.is_(None)
        )
    ).scalars().all()
    return {
        "notifications": [notification_payload(n) for n in rows],
        "unread_count": len(unread),
    }


@router.patch("/notifications/read-all")
def mark_all_read(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    rows = db.execute(
        select(Notification).where(
            Notification.user_id == user.id, Notification.read_at.is_(None)
        )
    ).scalars().all()
    now = utcnow()
    for row in rows:
        row.read_at = now
    db.commit()
    return {"updated": len(rows), "message": "All notifications marked as read."}


@router.patch("/notifications/{notification_id}")
def mark_read(
    notification_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    row = db.get(Notification, notification_id)
    if row is None or row.user_id != user.id:
        raise NotFound("Notification not found.")
    row.read_at = row.read_at or utcnow()
    db.commit()
    return {"notification": notification_payload(row)}


def _prefs_payload(pref: NotificationPreference) -> dict:
    return {
        "in_app": pref.in_app,
        "push": pref.push,
        "sms": pref.sms,
        "email": pref.email,
        "whatsapp": pref.whatsapp,
        "marketing": pref.marketing,
        "note": "Critical transactional messages may still be delivered even when optional channels are disabled.",
    }


@router.get("/notification-preferences")
def get_notification_preferences(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    pref = get_preferences(db, user.id)
    db.commit()
    return {"preferences": _prefs_payload(pref)}


@router.patch("/notification-preferences")
def update_notification_preferences(
    payload: NotificationPreferencesIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    pref = get_preferences(db, user.id)
    for field in ("in_app", "push", "sms", "email", "whatsapp", "marketing"):
        value = getattr(payload, field)
        if value is not None:
            setattr(pref, field, value)
    db.commit()
    return {"preferences": _prefs_payload(pref), "message": "Notification preferences updated."}


# ── Device push subscriptions ───────────────────────────────────────────────


@router.get("/push/vapid-key")
def push_vapid_key():
    enabled = bool(settings.vapid_public_key)
    return {
        "enabled": enabled,
        "public_key": settings.vapid_public_key or None,
        "configured": settings.web_push_enabled,
    }


@router.get("/push/subscriptions")
def list_push_subscriptions(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    rows = db.execute(
        select(PushSubscription)
        .where(PushSubscription.user_id == user.id)
        .order_by(PushSubscription.created_at.desc())
    ).scalars().all()
    return {
        "subscriptions": [
            {
                "id": row.id,
                "endpoint_host": row.endpoint.split("/")[2] if "//" in row.endpoint else row.endpoint[:60],
                "user_agent": row.user_agent,
                "last_used_at": row.last_used_at,
                "created_at": row.created_at,
            }
            for row in rows
        ],
        "count": len(rows),
    }


@router.post("/push/subscriptions", status_code=201)
def subscribe_push(
    payload: PushSubscriptionIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    row = db.execute(
        select(PushSubscription).where(PushSubscription.endpoint == payload.endpoint)
    ).scalar_one_or_none()
    if row is not None and row.user_id != user.id:
        # The endpoint belongs to a different account (shared device). Move it.
        row.user_id = user.id
    if row is None:
        row = PushSubscription(
            user_id=user.id,
            endpoint=payload.endpoint,
            p256dh=payload.keys.p256dh,
            auth=payload.keys.auth,
            user_agent=payload.user_agent,
        )
        db.add(row)
    else:
        row.p256dh = payload.keys.p256dh
        row.auth = payload.keys.auth
        row.user_agent = payload.user_agent or row.user_agent
    db.commit()
    return {"message": "This device will receive Findora notifications.", "subscription_id": row.id}


@router.delete("/push/subscriptions")
def unsubscribe_push(
    payload: PushUnsubscribeIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    row = db.execute(
        select(PushSubscription).where(
            PushSubscription.endpoint == payload.endpoint,
            PushSubscription.user_id == user.id,
        )
    ).scalar_one_or_none()
    if row is not None:
        db.delete(row)
        db.commit()
    return {"message": "This device will no longer receive push notifications."}


@router.post("/push/test")
def test_push(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if not settings.web_push_enabled:
        return {
            "sent": 0,
            "message": "Push notifications are not configured on this server yet.",
        }
    sent, failed, removed = send_test_push(db, user.id)
    db.commit()
    return {
        "sent": sent,
        "failed": failed,
        "removed": removed,
        "message": (
            "Test notification sent to this device."
            if sent
            else "No active device subscription was found. Enable notifications on this device first."
        ),
    }
