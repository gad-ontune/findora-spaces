"""Free-tier runtime: inline delivery, no Redis, and object storage."""

from __future__ import annotations

import asyncio
import io

from fastapi import UploadFile
from PIL import Image

from app.core.config import settings
from app.integrations import storage
from app.models import NotificationDeliveryLog
from app.services.notifications import create_notification


def _png_bytes() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (900, 700), color=(20, 90, 90)).save(buffer, "PNG")
    return buffer.getvalue()


def test_inline_notification_delivery_marks_the_log_sent(db, user_factory):
    user = user_factory(roles=["property_seeker"], plan_code=None)
    create_notification(
        db,
        user=user,
        notification_type="test_inline",
        title="Inline delivery",
        body="This should be delivered without a Celery worker.",
        channels=["in_app", "sms"],
        important=True,
    )
    db.commit()
    logs = db.query(NotificationDeliveryLog).all()
    sms = [log for log in logs if log.channel == "sms"]
    assert sms, "expected an SMS delivery log"
    assert sms[0].status == "sent"
    assert sms[0].attempts == 1
    assert sms[0].sent_at is not None


def test_local_image_upload_and_delete():
    payload = _png_bytes()
    upload = UploadFile(filename="test.png", file=io.BytesIO(payload), headers={"content-type": "image/png"})
    saved = asyncio.run(storage.save_upload(upload))
    try:
        assert saved["kind"] == "image"
        assert saved["url"].startswith("/media/")
        assert saved["size_bytes"] > 0
        assert saved["width"] == 900
    finally:
        storage.delete_media_file(saved["storage_key"])
        storage.delete_media_file(saved["thumbnail_key"])


def test_s3_upload_uses_configured_bucket(monkeypatch):
    stored: list[tuple[str, bytes, str]] = []

    monkeypatch.setattr(settings, "s3_bucket", "findora-media")
    monkeypatch.setattr(settings, "cdn_base_url", "https://cdn.example.test/findora")
    monkeypatch.setattr(
        storage, "_put_object", lambda key, body, content_type: stored.append((key, body, content_type))
    )
    upload = UploadFile(filename="test.png", file=io.BytesIO(_png_bytes()), headers={"content-type": "image/png"})
    saved = asyncio.run(storage.save_upload(upload))
    assert len(stored) == 2
    assert saved["url"].startswith("https://cdn.example.test/findora/properties/")
    assert saved["thumbnail_url"].startswith("https://cdn.example.test/findora/properties/")
    assert all(content_type == "image/webp" for _, _, content_type in stored)


def test_media_upload_and_delete_api(client_factory, user_factory, locations, db):
    from pathlib import Path

    from app.models import PropertyMedia
    from app.tests.conftest import create_property

    landlord = user_factory(roles=["landlord"])
    client, headers = client_factory(landlord.phone)
    prop = create_property(client, headers, locations)

    response = client.post(
        f"/api/v1/properties/{prop['id']}/media",
        files={"files": ("photo.png", _png_bytes(), "image/png")},
        data={"confirm_photo_consent": "true"},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    media_id = response.json()["media"][0]["id"]

    row = db.query(PropertyMedia).filter(PropertyMedia.id == media_id).one()
    main = Path(settings.upload_dir) / row.storage_key
    thumb = Path(settings.upload_dir) / storage.thumbnail_key_for(row.storage_key)
    assert main.exists()
    assert thumb.exists()

    deleted = client.delete(
        f"/api/v1/properties/{prop['id']}/media/{media_id}", headers=headers
    )
    assert deleted.status_code == 204, deleted.text
    db.expire_all()
    assert not main.exists()
    assert not thumb.exists()
