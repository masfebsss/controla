"""Server-side date helpers. The pod clock is UTC — anchor "today" here, never in the browser."""

import os
from datetime import datetime, timezone
from zoneinfo import ZoneInfo


def today_iso(tz: str | None = None) -> str:
    """Today's date as YYYY-MM-DD in `tz` (default: APP_TZ env, else UTC)."""
    zone = tz or os.environ.get("APP_TZ", "UTC")
    return datetime.now(ZoneInfo(zone)).strftime("%Y-%m-%d")


def sadarkan_waktu(dt: datetime) -> datetime:
    """Motor mengembalikan datetime NAIVE (BSON menyimpan UTC) — normalisasi ke
    aware UTC saat dibaca agar aman dibandingkan/dikurangkan (lihat TEMPLATE §4)."""
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def sadarkan_waktu_doc(doc: dict) -> dict:
    """Normalisasi semua field datetime dalam satu dokumen Mongo."""
    return {k: sadarkan_waktu(v) if isinstance(v, datetime) else v for k, v in doc.items()}
