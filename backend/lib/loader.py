"""Pemuat data proyek untuk mesin metrik — satu tempat yang mengambil koleksi terkait."""

from collections import defaultdict
from datetime import date

from lib.db import db

AKTIF = {"deleted_at": None}  # proyek yang belum dihapus (soft delete)

DEFAULT_SETTINGS = {
    "batas_warning": 0.0,
    "batas_critical": -5.0,
    "asumsi_forecast": "cpi",
    "target_margin_default": 15.0,
}


async def baca_settings() -> dict:
    doc = await db.settings.find_one({"id": "global"}, {"_id": 0}) or {}
    return {**DEFAULT_SETTINGS, **{k: v for k, v in doc.items() if k in DEFAULT_SETTINGS}}


async def baca_kategori() -> list[dict]:
    return await db.cost_categories.find({}, {"_id": 0}).sort("urutan", 1).to_list(200)


async def muat_bundles(projects: list[dict]) -> list[dict]:
    """Untuk setiap proyek: items, record progres per item, transaksi, forecast terakhir, addendum."""
    ids = [p["id"] for p in projects]
    if not ids:
        return []
    q = {"project_id": {"$in": ids}}
    items = await db.rab_items.find(q, {"_id": 0}).to_list(50000)
    recs = await db.progress_records.find(q, {"_id": 0}).sort([("tanggal", 1), ("created_at", 1)]).to_list(200000)
    txns = await db.transactions.find(q, {"_id": 0}).to_list(200000)
    fcs = await db.forecasts.find(q, {"_id": 0}).sort("created_at", 1).to_list(20000)
    adds = await db.addendums.find(q, {"_id": 0}).to_list(20000)

    by = lambda rows: _kelompok(rows, "project_id")  # noqa: E731
    items_p, txns_p, adds_p = by(items), by(txns), by(adds)
    recs_item: dict[str, list[dict]] = defaultdict(list)
    for r in recs:
        recs_item[r["item_id"]].append(r)
    fc_terakhir = {f["project_id"]: f for f in fcs}

    return [{
        "project": p,
        "items": items_p.get(p["id"], []),
        "recs_by_item": {i["id"]: recs_item.get(i["id"], []) for i in items_p.get(p["id"], [])},
        "txns": txns_p.get(p["id"], []),
        "forecast": fc_terakhir.get(p["id"]),
        "addendums": adds_p.get(p["id"], []),
    } for p in projects]


def _kelompok(rows: list[dict], kunci: str) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        out[r[kunci]].append(r)
    return out


def hari_ini() -> date:
    from lib.dates import today_iso

    return date.fromisoformat(today_iso())
