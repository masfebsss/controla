"""Seed data DEMO ProyekHub (hanya preview, ditandai is_demo) — 4 proyek kontraktor MEP rumah sakit lengkap
dengan RAB hierarkis, transaksi biaya aktual, alokasi bahan, dan progres.

Jalankan: cd /app/backend && python seed.py
Idempoten: dilewati bila koleksi `projects` sudah berisi data. Tidak pernah
menghapus koleksi — hanya menyisipkan saat benar-benar kosong.
"""

import asyncio
from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

from lib.db import db, ensure_indexes

# Kunci item per proyek: "0:A.1.1" -> id item (untuk memetakan transaksi)
KUNCI_ITEM: dict[str, str] = {}


def _grup(pid: str, kode: str, nama: str, urutan: int) -> dict:
    return {"id": str(uuid4()), "project_id": pid, "kode": kode, "nama": nama, "urutan": urutan}


def _item(pid: str, sid: str, urutan: int, deskripsi: str, volume: float, satuan: str,
          harga: float, plan: float, aktual: float) -> dict:
    return {
        "id": str(uuid4()),
        "project_id": pid,
        "subgroup_id": sid,
        "urutan": urutan,
        "deskripsi": deskripsi,
        "volume": volume,
        "satuan": satuan,
        "harga_satuan": harga,
        "progres_plan": plan,
        "progres_aktual": aktual,
    }


def _txn(pid: str, tanggal: str, kategori: str, deskripsi: str, jumlah: float,
         item_key: str | None = None) -> dict:
    return {
        "id": str(uuid4()),
        "project_id": pid,
        "tanggal": tanggal,
        "kategori": kategori,
        "deskripsi": deskripsi,
        "jumlah": jumlah,
        "rab_item_id": KUNCI_ITEM.get(item_key) if item_key else None,
        "created_at": datetime.now(timezone.utc),
    }


DATA: list[dict] = [
    {
        "project": {
            "kode": "PH-2026-001",
            "nama": "RSUD Kardiovaskular Graha Medika — HVAC Cleanroom & Gas Medis Sentral",
            "klien": "Pemerintah Kota — RSUD Graha Medika",
            "lokasi": "Jakarta Timur",
            "sistem": "HVAC Cleanroom, Gas Medis, Piping",
            "nilai_kontrak": 7_950_000_000,
            "tanggal_mulai": "2026-01-15",
            "tanggal_target": "2026-10-30",
            "status": "berjalan",
        },
        "grup": [
            ("A", "PEKERJAAN MEKANIKAL HVAC", [
                ("Chiller & Ducting Ruang Operasi", [
                    ("Chiller air-cooled 120 TR + instalasi", 2, "unit", 1_750_000_000, 80, 70),
                    ("AHU cleanroom ber-HEPA", 6, "unit", 85_000_000, 60, 55),
                    ("Ducting galvanis + insulasi ruang operasi", 850, "m2", 320_000, 65, 70),
                ]),
                ("Ventilasi & Tekanan Negatif Isolasi", [
                    ("Exhaust fan isolasi (tekanan negatif)", 12, "unit", 28_500_000, 50, 45),
                    ("Kontrol tekanan & integrasi BMS ruang isolasi", 1, "ls", 185_000_000, 40, 30),
                ]),
            ]),
            ("B", "PEKERJAAN GAS MEDIS SENTRAL", [
                ("Instalasi MGIS & Manifold", [
                    ("Instalasi pipa tembaga MGIS 2-3/8 inci", 1_450, "m1", 95_000, 70, 75),
                    ("Manifold & panel alarm gas medis", 4, "set", 78_000_000, 60, 50),
                    ("Terminal outlet gas medis (O2, Vakum, Air)", 620, "unit", 1_250_000, 55, 60),
                ]),
            ]),
            ("C", "PEKERJAAN PIPING & DRAINASE", [
                ("Piping Air Bersih", [
                    ("Pipa air bersih PPR DN25–DN65", 2_100, "m1", 145_000, 45, 40),
                    ("Pompa & panel kontrol presisi", 3, "unit", 96_000_000, 30, 25),
                ]),
            ]),
        ],
        "transaksi": [
            ("2026-02-02", "material", "Pembelian chiller 120 TR (terminasi 1)", 1_750_000_000, "A.1.1"),
            ("2026-02-18", "material", "AHU HEPA batch-1 (4 unit)", 340_000_000, "A.1.2"),
            ("2026-02-25", "material", "Ducting galvanis & insulasi", 145_000_000, "A.1.3"),
            ("2026-03-06", "tenaga_kerja", "Upah tim instalasi HVAC (Jan–Mar)", 385_000_000, None),
            ("2026-03-14", "alat_subkon", "Subkon pemasangan ducting & insulasi", 210_000_000, "A.1.3"),
            ("2026-03-20", "material", "Pipa tembaga MGIS + fitting", 62_500_000, "B.1.1"),
            ("2026-03-28", "tenaga_kerja", "Sertifikasi welder & instalasi MGIS", 95_000_000, "B.1.1"),
            ("2026-04-08", "material", "Terminal outlet gas medis batch-1", 187_500_000, "B.1.3"),
            ("2026-04-19", "operasional", "Akomodasi & transportasi tim lapangan", 74_000_000, None),
            ("2026-04-27", "alat_subkon", "Sewa crane & lifting chiller", 48_000_000, "A.1.1"),
            ("2026-05-05", "operasional", "ATK & pengeluaran kantor lapangan", 21_500_000, None),
            ("2026-05-16", "tenaga_kerja", "Mandor & supervisor HVAC", 128_000_000, None),
        ],
        "bahan": [
            ("Pipa tembaga MGIS 2-3/8 inci", "m1", 1_500, 1_120, 95_000),
            ("Terminal outlet O2/Vakum", "unit", 620, 410, 1_250_000),
            ("Ducting galvanis 0,8 mm", "m2", 900, 620, 180_000),
        ],
    },
    {
        "project": {
            "kode": "PH-2026-002",
            "nama": "RS Hermina Tower 8 — Instalasi Genset 2000kVA & Trafo Distribusi",
            "klien": "RS Hermina Group",
            "lokasi": "Bekasi",
            "sistem": "Elektrikal, Genset, Trafo",
            "nilai_kontrak": 3_950_000_000,
            "tanggal_mulai": "2026-02-10",
            "tanggal_target": "2026-08-31",
            "status": "berjalan",
        },
        "grup": [
            ("A", "INSTALASI GENSET & PANEL DISTRIBUSI", [
                ("Genset & Panel", [
                    ("Genset diesel 2000 kVA silent type", 1, "unit", 1_450_000_000, 90, 100),
                    ("Panel sinkronisasi ATS–AMF", 2, "set", 165_000_000, 70, 60),
                ]),
                ("Trafo & Distribusi", [
                    ("Trafo distribusi 2000 kVA", 2, "unit", 385_000_000, 55, 50),
                    ("Kabel feeder NYY 4×240 mm²", 1_200, "m1", 310_000, 45, 40),
                ]),
            ]),
            ("B", "JARINGAN TEGANGAN RENDAH", [
                ("Instalasi & Pencahayaan", [
                    ("Instalasi lighting LED & emergency", 2_400, "ttk", 185_000, 40, 30),
                ]),
            ]),
        ],
        "transaksi": [
            ("2026-02-24", "material", "Pembelian genset 2000 kVA", 1_450_000_000, "A.1.1"),
            ("2026-03-11", "material", "Panel ATS–AMF", 187_000_000, "A.1.2"),
            ("2026-03-27", "material", "Kabel feeder NYY 4×240", 158_000_000, "A.2.2"),
            ("2026-04-10", "tenaga_kerja", "Upah tim elektro (Feb–Apr)", 245_000_000, None),
            ("2026-04-24", "alat_subkon", "Sewa alat angkut & crane genset", 56_000_000, None),
            ("2026-05-08", "operasional", "Operasional kantor lapangan", 38_500_000, None),
        ],
        "bahan": [
            ("Kabel NYY 4×240 mm²", "m1", 1_300, 780, 310_000),
            ("Lampu LED emergency", "unit", 2_400, 720, 118_000),
        ],
    },
    {
        "project": {
            "kode": "PH-2026-003",
            "nama": "RSUP Siloam Cikarang — Plumbing & Sistem Pengolahan Air Limbah IPAL",
            "klien": "RSUP Siloam Cikarang",
            "lokasi": "Cikarang, Jawa Barat",
            "sistem": "Plumbing, IPAL",
            "nilai_kontrak": 2_250_000_000,
            "tanggal_mulai": "2026-05-04",
            "tanggal_target": "2027-01-29",
            "status": "perencanaan",
        },
        "grup": [
            ("A", "PLUMBING & SANITASI", [
                ("Piping Air Bersih & Sanitasi", [
                    ("Pipa PPR & fitting", 1_850, "m1", 135_000, 0, 0),
                    ("Pompa air bersih & booster set", 2, "unit", 148_000_000, 0, 0),
                ]),
                ("IPAL & Pengolahan Air Limbah", [
                    ("Paket instalasi IPAL 60 m³/hari", 1, "ls", 980_000_000, 0, 0),
                    ("Grease trap & sumur resapan", 6, "unit", 32_500_000, 0, 0),
                ]),
            ]),
            ("B", "DRAINASE & MEKANIKAL PIPING", [
                ("Piping Drainase", [
                    ("Pipa HDPE drainase", 1_600, "m1", 118_000, 0, 0),
                ]),
            ]),
        ],
        "transaksi": [
            ("2026-04-28", "material", "Uang muka material pipa PPR", 74_900_000, "A.1.1"),
            ("2026-05-02", "operasional", "Mobil operasional & kantor proyek", 12_500_000, None),
        ],
        "bahan": [
            ("Pipa PPR DN25–DN65", "m1", 1_900, 0, 135_000),
        ],
    },
    {
        "project": {
            "kode": "PH-2025-014",
            "nama": "RS Ibu & Anak Permata — Fire Hydrant, Sprinkler & Nurse Call System",
            "klien": "RS Ibu & Anak Permata",
            "lokasi": "Depok, Jawa Barat",
            "sistem": "Fire Protection, Nurse Call",
            "nilai_kontrak": 2_250_000_000,
            "tanggal_mulai": "2025-06-02",
            "tanggal_target": "2025-12-19",
            "status": "selesai",
        },
        "grup": [
            ("A", "FIRE HYDRANT & SPRINKLER", [
                ("Sistem Pemadam", [
                    ("Instalasi fire hydrant & box", 8, "unit", 96_000_000, 100, 100),
                    ("Pipa sprinkler", 2_800, "m1", 145_000, 100, 100),
                    ("Sprinkler head & fitting", 1_250, "pcs", 118_000, 100, 100),
                    ("Pompa hydrant duty-standby", 2, "unit", 187_500_000, 100, 100),
                ]),
            ]),
            ("B", "NURSE CALL SYSTEM", [
                ("Nurse Call & Panel", [
                    ("Nurse call station & pendant", 340, "unit", 420_000, 100, 100),
                    ("Panel master & kabel kontrol", 1, "ls", 96_500_000, 100, 100),
                ]),
            ]),
        ],
        "transaksi": [
            ("2025-07-14", "material", "Instalasi fire hydrant & box", 812_000_000, "A.1.1"),
            ("2025-08-22", "material", "Pipa sprinkler & head", 452_000_000, "A.1.2"),
            ("2025-09-16", "material", "Pompa hydrant duty-standby", 396_000_000, "A.1.4"),
            ("2025-10-09", "material", "Nurse call station & pendant", 168_000_000, "B.1.1"),
            ("2025-10-30", "material", "Panel master & kabel kontrol", 101_500_000, "B.1.2"),
            ("2025-11-21", "tenaga_kerja", "Upah tim instalasi (Jun–Nov)", 118_500_000, None),
            ("2025-12-12", "operasional", "Operasional, uji fungsi & serah terima", 114_000_000, None),
        ],
        "bahan": [
            ("Sprinkler head", "pcs", 1_300, 1_250, 118_000),
            ("Nurse call pendant", "unit", 345, 340, 420_000),
        ],
    },
]


# Tanggal demo relatif terhadap hari ini (offset hari mulai, offset hari target), PM, target margin
POSISI = {
    "PH-2026-001": (-330, 120, "Ir. Bagus Pratama", 18.0),
    "PH-2026-002": (-300, 60, "Rina Kusuma, ST", 15.0),
    "PH-2026-003": (20, 260, "Ir. Bagus Pratama", 15.0),
    "PH-2025-014": (-420, -150, "Dedi Hartono, ST", 12.0),
}


def _iso(d: date) -> str:
    return d.isoformat()


def _jadwal(mulai: date, target: date, today: date, idx: int, plan: float) -> tuple[date, date]:
    """Pilih jendela item sehingga progres rencana per hari ini ≈ nilai `plan` contoh."""
    if plan <= 0:
        s = max(mulai, today + timedelta(days=14)) + timedelta(days=idx * 10)
        return s, s + timedelta(days=75)
    s = mulai + timedelta(days=idx * 12)
    if plan >= 100 or s >= today:
        s = min(s, today - timedelta(days=60))
        return s, min(today - timedelta(days=5), max(s + timedelta(days=45), target if target < today else s))
    f = s + timedelta(days=round((today - s).days * 100 / plan))
    if f > target:  # jaga agar item selesai paling lambat di target proyek
        f = target
        s = today - timedelta(days=round(plan / (100 - plan) * (target - today).days))
        if s < mulai:
            s = mulai
            f = s + timedelta(days=round((today - s).days * 100 / plan))
    return s, f


def _riwayat(pid: str, iid: str, s: date, akhir: float, today: date, sampai: date) -> list[dict]:
    """Record survei bulanan naik linear menuju nilai progres aktual contoh."""
    if akhir <= 0:
        return []
    batas = min(today - timedelta(days=3), sampai)
    titik, t = [], s + timedelta(days=30)
    while t < batas:
        titik.append(t)
        t += timedelta(days=30)
    titik.append(batas)
    span = max((batas - s).days, 1)
    return [{
        "id": str(uuid4()), "project_id": pid, "item_id": iid, "tanggal": _iso(x),
        "progres": round(min(akhir, akhir * (x - s).days / span), 1) if x != batas else akhir,
        "catatan": "Survei lapangan (DEMO)", "user_email": "demo", "created_at": datetime.now(timezone.utc),
    } for x in titik]


async def tanam(meta: dict, today: date) -> None:
    pr = meta["project"]
    o_mulai, o_target, pm, target_margin = POSISI[pr["kode"]]
    mulai, target = today + timedelta(days=o_mulai), today + timedelta(days=o_target)
    pid = str(uuid4())
    await db.projects.insert_one({
        **pr, "id": pid, "tanggal_mulai": _iso(mulai), "tanggal_target": _iso(target), "project_manager": pm,
        "target_margin": target_margin, "is_demo": True, "deleted_at": None, "created_at": datetime.now(timezone.utc),
    })
    idx = 0
    for gi, (gkode, gnama, subs) in enumerate(meta["grup"], start=1):
        gdoc = _grup(pid, gkode, gnama, gi)
        gid = gdoc["id"]
        await db.rab_groups.insert_one(gdoc)
        for si, (snama, items) in enumerate(subs, start=1):
            sid = str(uuid4())
            await db.rab_subgroups.insert_one({
                "id": sid, "project_id": pid, "group_id": gid,
                "kode": f"{gkode}.{si}", "nama": snama, "urutan": si,
            })
            for ii, (deskripsi, volume, satuan, harga, plan, aktual) in enumerate(items, start=1):
                s, f = _jadwal(mulai, target, today, idx, plan)
                idx += 1
                item = _item(pid, sid, ii, deskripsi, volume, satuan, harga, plan, aktual)
                item.pop("progres_plan")
                item.update(kode=f"{gkode}.{si}.{ii}", harga_satuan=round(harga), planned_start=_iso(s),
                            planned_finish=_iso(f), actual_start=None, forecast_finish=None, predecessors=[])
                KUNCI_ITEM[f"{pr['kode']}:{gkode}.{si}.{ii}"] = item["id"]
                recs = _riwayat(pid, item["id"], s, aktual, today, target if target < today else today)
                if recs:
                    item["actual_start"] = recs[0]["tanggal"]
                    await db.progress_records.insert_many(recs)
                await db.rab_items.insert_one(item)
    # Transaksi: tersebar merata antara mulai proyek dan min(hari ini, target)
    akhir = min(today - timedelta(days=5), target)
    awal = mulai + timedelta(days=15) if mulai < today else today - timedelta(days=25)
    n = len(meta["transaksi"])
    for k, (_, kategori, deskripsi, jumlah, item_key) in enumerate(meta["transaksi"]):
        t = awal + timedelta(days=round((akhir - awal).days * k / max(n - 1, 1)))
        kunci = f"{pr['kode']}:{item_key}" if item_key else None
        doc = _txn(pid, _iso(t), kategori, deskripsi, round(jumlah), kunci)
        doc.update(no_bukti="", created_by="demo")
        await db.transactions.insert_one(doc)
    for nama, satuan, alokasi, terpakai, harga in meta["bahan"]:
        await db.materials.insert_one({
            "id": str(uuid4()), "project_id": pid, "nama": nama, "satuan": satuan,
            "jumlah_alokasi": alokasi, "terpakai": terpakai, "harga_satuan": harga,
        })


async def main() -> None:
    sudah = await db.projects.count_documents({})
    if sudah:
        print(f"Seed dilewati — koleksi projects sudah berisi {sudah} dokumen.")
        return
    from lib.dates import today_iso

    today = date.fromisoformat(today_iso())
    for meta in DATA:
        await tanam(meta, today)
    await ensure_indexes()
    print(f"Seed DEMO selesai: {len(DATA)} proyek (is_demo=True) per {today}.")


if __name__ == "__main__":
    asyncio.run(main())
