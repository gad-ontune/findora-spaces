from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta

from sqlalchemy import select

from app.core.config import settings
from app.core.database import session_scope
from app.models import (
    Notification,
    NotificationDeliveryLog,
    Property,
    PropertyAvailability,
    PropertyHistoryEvent,
    User,
    UserSession,
)
from app.models.base import AvailabilityStatus, PropertyStatus
from app.services.delivery import deliver_log
from app.services.notifications import create_notification
from app.services.serializers import ensure_aware, freshness_days, is_fresh

logger = logging.getLogger("findora.jobs")


def deliver_notification_log(log_id: str, *, source: str = "inline") -> str:
    """Deliver a queued notification log by id.

    Failures are marked on the log and re-raised so the Celery task can retry
    or the retry scheduler can see the failed attempt.
    """
    with session_scope() as db:
        log = db.get(NotificationDeliveryLog, log_id)
        if log is None or log.status == "sent":
            return "skipped"
        notification = db.get(Notification, log.notification_id)
        if notification is None:
            return "missing_notification"
        try:
            return deliver_log(db, log, notification, source=source)
        except Exception as exc:
            log.status = "failed"
            log.error = str(exc)[:1000]
            # session_scope rolls back on an exception, so persist the failure
            # before re-raising it to the task/scheduler.
            db.commit()
            raise


def retry_notification_delivery() -> dict:
    cutoff = datetime.now(UTC) - timedelta(minutes=5)
    with session_scope() as db:
        logs = db.execute(
            select(NotificationDeliveryLog)
            .where(
                NotificationDeliveryLog.status.in_(["queued", "failed"]),
                NotificationDeliveryLog.attempts < 3,
                NotificationDeliveryLog.created_at <= cutoff,
            )
            .limit(100)
        ).scalars().all()
        log_ids = [str(log.id) for log in logs]
    delivered = 0
    for log_id in log_ids:
        try:
            deliver_notification_log(log_id, source="retry")
            delivered += 1
        except Exception:
            logger.warning("Notification retry %s failed", log_id, exc_info=True)
    return {"queued": len(log_ids), "attempted": delivered}


def send_availability_reminders() -> dict:
    reminder_days = getattr(settings, "availability_reminder_days", 3)
    with session_scope() as db:
        cutoff = datetime.now(UTC) - timedelta(days=reminder_days)
        props = db.execute(
            select(Property).where(
                Property.status == PropertyStatus.APPROVED.value,
                Property.availability_status == AvailabilityStatus.AVAILABLE.value,
                Property.deleted_at.is_(None),
                Property.last_confirmed_available_at.is_not(None),
                Property.last_confirmed_available_at <= cutoff,
            )
        ).scalars().all()
        count = 0
        for prop in props:
            if not is_fresh(prop):
                continue
            owner = db.get(User, prop.owner_id) if prop.owner_id else None
            if not owner:
                continue
            # A restarted free-tier service must not bombard a landlord with the
            # same reminder every time the scheduler starts.
            recent = db.execute(
                select(Notification.id)
                .where(
                    Notification.user_id == owner.id,
                    Notification.notification_type == "availability_reminder",
                    Notification.created_at >= datetime.now(UTC) - timedelta(hours=20),
                    Notification.data.like(f'%"property_id": "{prop.id}"%'),
                )
                .limit(1)
            ).first()
            if recent:
                continue
            create_notification(
                db,
                user=owner,
                notification_type="availability_reminder",
                title="Is your property still available?",
                body=f"{prop.title} ({prop.reference}) needs a fresh availability confirmation. Confirm it in your dashboard to keep it visible.",
                data={"property_id": str(prop.id)},
                channels=["in_app", "sms"],
                important=True,
            )
            count += 1
        return {"reminders": count}


def expire_stale_availability() -> dict:
    with session_scope() as db:
        props = db.execute(
            select(Property).where(
                Property.status == PropertyStatus.APPROVED.value,
                Property.availability_status == AvailabilityStatus.AVAILABLE.value,
                Property.deleted_at.is_(None),
                Property.last_confirmed_available_at.is_not(None),
            )
        ).scalars().all()
        count = 0
        now = datetime.now(UTC)
        for prop in props:
            days = freshness_days(prop)
            confirmed = ensure_aware(prop.last_confirmed_available_at)
            if confirmed and (now - confirmed) <= timedelta(days=days):
                continue
            prop.availability_status = AvailabilityStatus.UNCONFIRMED.value
            db.add(
                PropertyAvailability(
                    property_id=prop.id,
                    status=AvailabilityStatus.UNCONFIRMED.value,
                    confirmed_at=None,
                    source="system",
                    notes=f"Freshness window of {days} days expired without confirmation.",
                )
            )
            db.add(
                PropertyHistoryEvent(
                    property_id=prop.id,
                    event_type="availability_expired",
                    summary="Availability confirmation expired; listing hidden from available results",
                    visibility="public",
                )
            )
            owner = db.get(User, prop.owner_id) if prop.owner_id else None
            if owner:
                create_notification(
                    db,
                    user=owner,
                    notification_type="availability_expired",
                    title="Your listing is now unconfirmed",
                    body=f"{prop.title} passed its {days}-day availability window. Confirm availability to relist it.",
                    data={"property_id": str(prop.id)},
                    channels=["in_app", "sms"],
                    important=True,
                )
            count += 1
        return {"expired": count}


def expire_featured_listings() -> dict:
    with session_scope() as db:
        now = datetime.now(UTC)
        props = db.execute(
            select(Property).where(
                Property.is_featured.is_(True),
                Property.featured_until.is_not(None),
                Property.featured_until < now,
            )
        ).scalars().all()
        for prop in props:
            prop.is_featured = False
        return {"expired": len(props)}


def cleanup_expired_sessions() -> dict:
    with session_scope() as db:
        now = datetime.now(UTC)
        sessions = db.execute(
            select(UserSession).where(
                UserSession.expires_at < now,
                UserSession.revoked_at.is_(None),
            )
        ).scalars().all()
        for session in sessions:
            session.revoked_at = now
        return {"revoked": len(sessions)}


def run_maintenance() -> dict:
    """Short-interval upkeep for a single free-tier web service."""
    return {
        "notifications": retry_notification_delivery(),
        "availability": expire_stale_availability(),
        "featured": expire_featured_listings(),
    }


def run_daily() -> dict:
    """Less frequent upkeep and reminders."""
    return {
        "reminders": send_availability_reminders(),
        "sessions": cleanup_expired_sessions(),
    }
