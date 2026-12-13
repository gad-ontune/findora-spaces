from __future__ import annotations

import logging
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.core.config import settings
from app.integrations.messaging import send_email, send_sms, send_whatsapp
from app.models import Notification, NotificationDeliveryLog
from app.services.push import send_notification_push

logger = logging.getLogger("findora.delivery")


def deliver_log(
    db: Session,
    log: NotificationDeliveryLog,
    notification: Notification,
    *,
    source: str = "inline",
) -> str:
    """Deliver one notification log using the configured provider.

    The caller owns the transaction. A provider failure is raised so the
    Celery task or retry scheduler can record the attempt and try again.
    """
    if log.status == "sent":
        return "skipped"

    log.attempts = (log.attempts or 0) + 1

    if log.channel == "push":
        if not settings.web_push_enabled:
            log.status = "skipped"
            log.error = "Web push is not configured on this server."
            return "skipped"
        sent, failed, removed = send_notification_push(db, notification)
        if sent:
            log.status = "sent"
            log.sent_at = datetime.now(UTC)
            log.provider_reference = f"webpush:{sent}:{failed}:{removed}"
            log.error = None
            return "sent"
        log.status = "skipped" if not failed else "failed"
        log.error = (
            "No active device subscription."
            if not failed
            else "Push delivery failed."
        )
        return log.status

    if log.channel == "sms":
        send_sms(log.recipient, notification.body)
    elif log.channel == "email":
        send_email(log.recipient, notification.title, notification.body)
    elif log.channel == "whatsapp":
        send_whatsapp(log.recipient, notification.body)
    else:
        log.status = "skipped"
        log.error = f"Unsupported channel: {log.channel}"
        return "skipped"

    log.status = "sent"
    log.sent_at = datetime.now(UTC)
    log.provider_reference = source
    log.error = None
    return "sent"
