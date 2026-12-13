from __future__ import annotations

import io
import logging
import uuid
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path

from fastapi import UploadFile
from PIL import Image, ImageOps

from app.core.config import settings
from app.core.exceptions import ValidationError

logger = logging.getLogger("findora.media")

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/avif"}
ALLOWED_VIDEO_TYPES = {"video/mp4", "video/webm", "video/quicktime"}
ALLOWED_EXTENSIONS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/avif": ".avif",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "video/quicktime": ".mov",
}


def _upload_root() -> Path:
    root = Path(settings.upload_dir)
    root.mkdir(parents=True, exist_ok=True)
    return root


def _relative_path(filename: str) -> str:
    now = datetime.now(UTC)
    return str(Path("properties") / f"{now:%Y}" / f"{now:%m}" / filename)


def _s3_enabled() -> bool:
    return bool(settings.s3_bucket)


@lru_cache(maxsize=1)
def _s3_client():
    """Create the S3 client only when object storage is configured.

    Free-tier deployments can use Supabase Storage or Cloudflare R2 through
    their S3-compatible endpoints; local development and the smallest demo
    deployment stay on the filesystem without importing boto3.
    """
    import boto3
    from botocore.config import Config

    return boto3.client(
        "s3",
        region_name=settings.s3_region or None,
        endpoint_url=settings.s3_endpoint_url or None,
        aws_access_key_id=settings.s3_access_key_id or None,
        aws_secret_access_key=settings.s3_secret_access_key or None,
        config=Config(signature_version="s3v4"),
    )


def _put_object(key: str, body: bytes, content_type: str) -> None:
    _s3_client().put_object(
        Bucket=settings.s3_bucket,
        Key=key,
        Body=body,
        ContentType=content_type,
        CacheControl="public, max-age=31536000, immutable",
    )


def _delete_object(key: str) -> None:
    _s3_client().delete_object(Bucket=settings.s3_bucket, Key=key)


def _media_url(relative: str) -> str:
    if settings.cdn_base_url:
        return f"{settings.cdn_base_url.rstrip('/')}/{relative}"
    if settings.s3_bucket:
        if settings.s3_endpoint_url:
            # Supabase/R2 public buckets normally need CDN_BASE_URL; this keeps
            # MinIO-style endpoints usable without extra configuration.
            return f"{settings.s3_endpoint_url.rstrip('/')}/{settings.s3_bucket}/{relative}"
        if settings.s3_region:
            return f"https://{settings.s3_bucket}.s3.{settings.s3_region}.amazonaws.com/{relative}"
        return f"https://{settings.s3_bucket}.s3.amazonaws.com/{relative}"
    return f"{settings.public_media_base.rstrip('/')}/{relative}"


def average_hash(image: Image.Image) -> str:
    small = image.convert("L").resize((8, 8), Image.Resampling.LANCZOS)
    pixels = list(small.getdata())
    avg = sum(pixels) / len(pixels)
    bits = "".join("1" if pixel > avg else "0" for pixel in pixels)
    return f"{int(bits, 2):016x}"


def _store(relative: str, body: bytes, content_type: str) -> None:
    if _s3_enabled():
        _put_object(relative, body, content_type)
        return
    target = _upload_root() / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(body)


def save_image_upload(file: UploadFile, *, content: bytes) -> dict:
    try:
        image = Image.open(io.BytesIO(content))
        image = ImageOps.exif_transpose(image)
    except Exception as exc:
        raise ValidationError("The uploaded file is not a valid image.") from exc

    image.thumbnail((2400, 2400), Image.Resampling.LANCZOS)
    if image.mode not in ("RGB", "L"):
        image = image.convert("RGB")
    full = io.BytesIO()
    image.save(full, "WEBP", quality=82, method=4)
    full_bytes = full.getvalue()

    thumb = image.copy()
    thumb.thumbnail((640, 640), Image.Resampling.LANCZOS)
    thumb_buffer = io.BytesIO()
    thumb.save(thumb_buffer, "WEBP", quality=76, method=4)
    thumb_bytes = thumb_buffer.getvalue()

    stem = uuid.uuid4().hex
    rel = _relative_path(f"{stem}.webp")
    thumb_rel = _relative_path(f"{stem}_thumb.webp")
    _store(rel, full_bytes, "image/webp")
    _store(thumb_rel, thumb_bytes, "image/webp")

    return {
        "storage_key": rel,
        "thumbnail_key": thumb_rel,
        "url": _media_url(rel),
        "thumbnail_url": _media_url(thumb_rel),
        "mime_type": "image/webp",
        "size_bytes": len(full_bytes),
        "width": image.width,
        "height": image.height,
        "perceptual_hash": average_hash(image),
        "kind": "image",
    }


def save_video_upload(file: UploadFile, *, content: bytes) -> dict:
    suffix = ALLOWED_EXTENSIONS.get(file.content_type or "", ".mp4")
    rel = _relative_path(f"{uuid.uuid4().hex}{suffix}")
    _store(rel, content, file.content_type or "video/mp4")
    return {
        "storage_key": rel,
        "url": _media_url(rel),
        "mime_type": file.content_type,
        "size_bytes": len(content),
        "kind": "video",
        "perceptual_hash": None,
        "width": None,
        "height": None,
    }


async def save_upload(file: UploadFile) -> dict:
    max_bytes = settings.max_upload_mb * 1024 * 1024
    content = await file.read()
    if not content:
        raise ValidationError("The uploaded file is empty.")
    if len(content) > max_bytes:
        raise ValidationError(
            f"Files must be smaller than {settings.max_upload_mb} MB.",
            details={"max_mb": settings.max_upload_mb},
        )
    content_type = file.content_type or ""
    if content_type in ALLOWED_IMAGE_TYPES:
        return save_image_upload(file, content=content)
    if content_type in ALLOWED_VIDEO_TYPES:
        return save_video_upload(file, content=content)
    raise ValidationError(
        "Unsupported file type. Upload JPG, PNG, WebP, AVIF, MP4, WebM or MOV files."
    )


def thumbnail_key_for(storage_key: str) -> str:
    """Derive the thumbnail key without adding a database column."""
    path = Path(storage_key)
    return str(path.with_name(f"{path.stem}_thumb{path.suffix}"))


def delete_media_file(storage_key: str | None) -> None:
    if not storage_key:
        return
    if _s3_enabled():
        try:
            _delete_object(storage_key)
        except Exception:
            logger.warning("Could not delete S3 media %s", storage_key, exc_info=True)
        return
    target = _upload_root() / storage_key
    try:
        target.unlink(missing_ok=True)
    except OSError:
        logger.warning("Could not delete media file %s", storage_key)
