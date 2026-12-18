"""Audit trail — setiap perubahan penting dicatat: siapa, apa, sebelum → sesudah."""

from lib.db import db
from models.proyekhub import id_baru, waktu_kini

_ABAIKAN = {"_id"}


def _bersih(doc: dict | None) -> dict | None:
    if doc is None:
        return None
    return {k: v for k, v in doc.items() if k not in _ABAIKAN}


async def catat(p: dict, aksi: str, entitas: str, entitas_id: str = "", project_id: str | None = None,
                sebelum: dict | None = None, sesudah: dict | None = None, keterangan: str = "") -> None:
    await db.audit_logs.insert_one({
        "id": id_baru(),
        "waktu": waktu_kini(),
        "user_email": p.get("email", ""),
        "aksi": aksi,
        "entitas": entitas,
        "entitas_id": entitas_id,
        "project_id": project_id,
        "keterangan": keterangan,
        "sebelum": _bersih(sebelum),
        "sesudah": _bersih(sesudah),
    })
