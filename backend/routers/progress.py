"""Router progres fisik — histori survei per item; progres item = record terakhir (per tanggal)."""

from fastapi import APIRouter, Depends, HTTPException, Response
from pymongo import DESCENDING

from lib.audit import catat
from lib.authz import require
from lib.dates import sadarkan_waktu_doc, today_iso
from lib.db import db
from models.proyekhub import ProgressCreate, ProgressRecord, id_baru, waktu_kini
from routers.projects import proyek_atau_404

router = APIRouter(dependencies=[Depends(require("read"))])


async def _sinkron_item(item_id: str) -> None:
    """Denormalisasi: progres_aktual & actual_start item mengikuti histori record."""
    recs = await db.progress_records.find({"item_id": item_id}).sort([("tanggal", 1), ("created_at", 1)]).to_list(5000)
    terakhir = recs[-1]["progres"] if recs else 0.0
    mulai = next((r["tanggal"] for r in recs if r["progres"] > 0), None)
    item = await db.rab_items.find_one({"id": item_id}, {"actual_start": 1})
    ubah = {"progres_aktual": terakhir}
    if mulai and not (item or {}).get("actual_start"):
        ubah["actual_start"] = mulai
    await db.rab_items.update_one({"id": item_id}, {"$set": ubah})


@router.get("/projects/{project_id}/progress", response_model=list[ProgressRecord])
async def histori_progres(project_id: str):
    await proyek_atau_404(project_id)
    docs = await db.progress_records.find({"project_id": project_id}, {"_id": 0}).sort(
        [("tanggal", DESCENDING), ("created_at", DESCENDING)]).to_list(5000)
    return [ProgressRecord(**sadarkan_waktu_doc(d)) for d in docs]


@router.post("/rab/items/{item_id}/progress", response_model=ProgressRecord, status_code=201)
async def catat_progres(item_id: str, input: ProgressCreate, p: dict = Depends(require("write"))):
    item = await db.rab_items.find_one({"id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item pekerjaan tidak ditemukan")
    await proyek_atau_404(item["project_id"])
    if input.tanggal > today_iso():
        raise HTTPException(status_code=422, detail="Tanggal survei tidak boleh di masa depan")
    doc = {"id": id_baru(), "project_id": item["project_id"], "item_id": item_id, "tanggal": input.tanggal,
           "progres": input.progres, "catatan": input.catatan.strip(), "user_email": p["email"],
           "created_at": waktu_kini()}
    await db.progress_records.insert_one(doc.copy())
    await _sinkron_item(item_id)
    await catat(p, "catat_progres", "item_rab", item_id, item["project_id"],
                sebelum={"progres_aktual": item.get("progres_aktual", 0)}, sesudah={"progres": input.progres,
                "tanggal": input.tanggal}, keterangan=f"{item.get('kode', '')} {item['deskripsi']}")
    return ProgressRecord(**doc)


@router.delete("/progress/{record_id}", status_code=204)
async def hapus_progres(record_id: str, p: dict = Depends(require("delete"))):
    doc = await db.progress_records.find_one({"id": record_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Record progres tidak ditemukan")
    await db.progress_records.delete_one({"id": record_id})
    await _sinkron_item(doc["item_id"])
    await catat(p, "hapus_progres", "item_rab", doc["item_id"], doc["project_id"], sebelum=doc)
    return Response(status_code=204)
