from __future__ import annotations

import json
import logging
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import Notification, NotificationDeliveryLog, NotificationPreference, User
from app.services.delivery import deliver_log

logger = logging.getLogger("findora.notifications")


def get_preferences(db: Session, user_id) -> NotificationPreference:
    pref = db.query(NotificationPreference).filter(NotificationPreference.user_id == user_id).one_or_none()
    if pref is None:
        pref = NotificationPreference(user_id=user_id)
        db.add(pref)
        db.flush()
    return pref


def _deliver_inline(
    db: Session, log: NotificationDeliveryLog, notification: Notification
) -> None:
    try:
        deliver_log(db, log, notification)
    except Exception as exc:  # never break the caller's business transaction
        log.status = "failed"
        log.error = str(exc)[:1000]
        logger.warning("Inline notification delivery failed: %s", exc)


def _queue_or_deliver(
    db: Session, log: NotificationDeliveryLog, notification: Notification
) -> None:
    """Use Celery when explicitly configured, otherwise deliver in-process.

    A free-tier web service has no worker or Redis. Inline delivery keeps SMS,
    email, WhatsApp and web push working without those services; the scheduled
    retry job can still pick up failures while the service is awake.
    """
    if settings.task_mode == "celery":
        try:
            from app.workers.tasks import deliver_notification_log

            deliver_notification_log.delay(str(log.id))
            return
        except Exception as exc:  # broker unavailable: do not lose the message
            logger.warning("Notification worker unavailable, delivering inline: %s", exc)
    _deliver_inline(db, log, notification)


def create_notification(
    db: Session,
    *,
    user: User,
    notification_type: str,
    title: str,
    body: str,
    data: dict[str, Any] | None = None,
    channels: list[str] | None = None,
    important: bool = False,
) -> Notification:
    """Create an in-app notification and delivery records.

    Core business transactions are never rolled back because a delivery provider fails.
    """
    channels = channels or ["in_app"]
    pref = get_preferences(db, user.id)
    allowed: list[str] = ["in_app"]
    if pref.push:
        allowed.append("push")
    if "sms" in channels and pref.sms:
        allowed.append("sms")
    if "email" in channels and pref.email and user.email:
        allowed.append("email")
    if "whatsapp" in channels and pref.whatsapp:
        allowed.append("whatsapp")
    if important:
        allowed = list(dict.fromkeys(allowed + ["sms"]))
    note = Notification(
        user_id=user.id,
        notification_type=notification_type,
        title=title,
        body=body,
        data=json.dumps(data or {}, default=str),
        channels=",".join(allowed),
    )
    db.add(note)
    db.flush()
    for channel in allowed:
        if channel == "in_app":
            continue
        recipient = user.phone if channel in {"sms", "whatsapp"} else (user.email or "")
        if channel == "push":
            recipient = f"user:{user.id}"
        log = NotificationDeliveryLog(
            notification_id=note.id,
            channel=channel,
            recipient=recipient,
            status="queued",
        )
        db.add(log)
        db.flush()
        if channel == "push" and not settings.web_push_enabled:
            log.status = "skipped"
            log.error = "Web push is not configured on this server."
            continue
        _queue_or_deliver(db, log, note)
    return note
