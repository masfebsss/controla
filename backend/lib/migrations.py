"""Migrasi aditif & idempoten — dijalankan saat startup.

Tidak pernah menghapus koleksi atau dokumen. Hanya menambah field yang belum ada,
menyalin konfigurasi awal, dan membuat record progres awal dari nilai yang sudah ada.
"""

import logging

from lib.authz import bootstrap_admin
from lib.db import db
from lib.loader import DEFAULT_SETTINGS
from models.proyekhub import id_baru, waktu_kini

log = logging.getLogger("migrasi")

KATEGORI_AWAL = [
    ("material", "Material", "#3B82F6"),
    ("tenaga_kerja", "Tenaga Kerja", "#22C55E"),
    ("alat_subkon", "Alat & Subkon", "#F59E0B"),
    ("operasional", "Operasional", "#8B5CF6"),
]


async def _v1_fondasi() -> None:
    # Proyek: field baru dengan nilai default
    await db.projects.update_many({"project_manager": {"$exists": False}}, {"$set": {"project_manager": ""}})
    await db.projects.update_many({"target_margin": {"$exists": False}}, {"$set": {"target_margin": 15.0}})
    await db.projects.update_many({"is_demo": {"$exists": False}}, {"$set": {"is_demo": False}})

    # Nilai uang → rupiah bulat
    async for p in db.projects.find({"nilai_kontrak": {"$type": "double"}}, {"id": 1, "nilai_kontrak": 1}):
        await db.projects.update_one({"id": p["id"]}, {"$set": {"nilai_kontrak": round(p["nilai_kontrak"])}})
    async for i in db.rab_items.find({"harga_satuan": {"$type": "double"}}, {"id": 1, "harga_satuan": 1}):
        await db.rab_items.update_one({"id": i["id"]}, {"$set": {"harga_satuan": round(i["harga_satuan"])}})
    async for t in db.transactions.find({"jumlah": {"$type": "double"}}, {"id": 1, "jumlah": 1}):
        await db.transactions.update_one({"id": t["id"]}, {"$set": {"jumlah": round(t["jumlah"])}})
    await db.transactions.update_many({"no_bukti": {"$exists": False}}, {"$set": {"no_bukti": "", "created_by": ""}})

    # Item BOQ: kode tetap + field jadwal
    subs = {s["id"]: s async for s in db.rab_subgroups.find({}, {"_id": 0})}
    async for i in db.rab_items.find({"kode": {"$exists": False}}, {"_id": 0}):
        s = subs.get(i["subgroup_id"], {})
        await db.rab_items.update_one({"id": i["id"]}, {"$set": {
            "kode": f"{s.get('kode', '?')}.{i.get('urutan', 1)}",
            "planned_start": None, "planned_finish": None, "actual_start": None,
            "forecast_finish": None, "predecessors": [],
        }})

    # Record progres awal dari nilai progres yang sudah ada (histori dimulai hari migrasi)
    from lib.dates import today_iso

    async for i in db.rab_items.find({"progres_aktual": {"$gt": 0}}, {"_id": 0}):
        if not await db.progress_records.find_one({"item_id": i["id"]}):
            await db.progress_records.insert_one({
                "id": id_baru(), "project_id": i["project_id"], "item_id": i["id"],
                "tanggal": today_iso(), "progres": i["progres_aktual"],
                "catatan": "Saldo awal (migrasi data)", "user_email": "sistem", "created_at": waktu_kini(),
            })

    # Konfigurasi awal (bukan data dummy): kategori biaya & pengaturan threshold
    if not await db.cost_categories.count_documents({}):
        for n, (kode, label, warna) in enumerate(KATEGORI_AWAL, start=1):
            await db.cost_categories.insert_one(
                {"id": id_baru(), "kode": kode, "label": label, "warna": warna, "aktif": True, "urutan": n})
    if not await db.settings.find_one({"id": "global"}):
        await db.settings.insert_one({"id": "global", **DEFAULT_SETTINGS})


MIGRASI = [("v1_fondasi", _v1_fondasi)]


async def jalankan_migrasi() -> None:
    for nama, fn in MIGRASI:
        if await db.migrations.find_one({"nama": nama}):
            continue
        log.info("Menjalankan migrasi %s", nama)
        await fn()
        await db.migrations.insert_one({"nama": nama, "waktu": waktu_kini()})
    await bootstrap_admin()
