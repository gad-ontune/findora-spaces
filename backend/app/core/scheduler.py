from __future__ import annotations

import asyncio
import logging
import time

from sqlalchemy import text

from app.core.database import SessionLocal
from app.workers import jobs

logger = logging.getLogger("findora.scheduler")

MAINTENANCE_SECONDS = 10 * 60
DAILY_SECONDS = 6 * 60 * 60
MAINTENANCE_LOCK = 728195
DAILY_LOCK = 728196


def _run_locked(label: str, func, lock_key: int) -> None:
    """Run a job behind a Postgres advisory lock.

    The free tier uses one process, but the lock also protects a staged or
    accidentally scaled deployment from duplicate reminders/expiry work.
    """
    with SessionLocal() as db:
        is_postgres = db.get_bind().dialect.name == "postgresql"
        if is_postgres:
            locked = db.execute(
                text("SELECT pg_try_advisory_lock(:key)"), {"key": lock_key}
            ).scalar()
            if not locked:
                logger.info("Scheduled job %s is already running elsewhere", label)
                return
        try:
            result = func()
            logger.info("Scheduled job %s finished: %s", label, result)
        finally:
            if is_postgres:
                db.execute(
                    text("SELECT pg_advisory_unlock(:key)"), {"key": lock_key}
                )
                db.commit()


async def _run_job(label: str, func, lock_key: int) -> None:
    try:
        await asyncio.to_thread(_run_locked, label, func, lock_key)
    except Exception:
        logger.exception("Scheduled job %s failed", label)


async def scheduler_loop() -> None:
    """In-process replacement for Celery beat on the free tier.

    Render free services sleep. When the service wakes, short-interval jobs run
    immediately and the daily jobs run if they have not run for six hours.
    """
    await asyncio.sleep(20)
    last_maintenance = 0.0
    last_daily = 0.0
    logger.info("In-process scheduler started")
    while True:
        now = time.monotonic()
        if now - last_maintenance >= MAINTENANCE_SECONDS:
            last_maintenance = now
            await _run_job("maintenance", jobs.run_maintenance, MAINTENANCE_LOCK)
        if now - last_daily >= DAILY_SECONDS:
            last_daily = now
            await _run_job("daily", jobs.run_daily, DAILY_LOCK)
        await asyncio.sleep(60)
