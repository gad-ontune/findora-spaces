from __future__ import annotations

from celery import shared_task

from app.workers import jobs


@shared_task(bind=True, max_retries=5, default_retry_delay=60)
def deliver_notification_log(self, log_id: str):
    try:
        return jobs.deliver_notification_log(
            log_id, source=f"worker-{self.request.id or 'sync'}"
        )
    except Exception as exc:  # retry provider/network failures
        raise self.retry(exc=exc)


@shared_task
def retry_notification_delivery():
    return jobs.retry_notification_delivery()


@shared_task
def send_availability_reminders():
    return jobs.send_availability_reminders()


@shared_task
def expire_stale_availability():
    return jobs.expire_stale_availability()


@shared_task
def expire_featured_listings():
    return jobs.expire_featured_listings()


@shared_task
def cleanup_expired_sessions():
    return jobs.cleanup_expired_sessions()
