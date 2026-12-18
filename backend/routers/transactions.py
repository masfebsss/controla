"""Router biaya aktual — catat, ubah, hapus transaksi per proyek dengan cek duplikasi & audit."""

from fastapi import APIRouter, Depends, HTTPException, Response
from pymongo import DESCENDING

from lib import metrics as M
from lib.audit import catat
from lib.authz import require
from lib.dates import sadarkan_waktu_doc
from lib.db import db
from lib.loader import baca_kategori
from models.proyekhub import (
    Transaction,
    TransactionCreate,
    TransactionList,
    TransactionUpdate,
    id_baru,
    waktu_kini,
)
from routers.projects import proyek_atau_404

router = APIRouter(dependencies=[Depends(require("read"))])


async def _validasi(project_id: str, data: dict, kecuali_id: str | None = None) -> None:
    if "kategori" in data:
        if not await db.cost_categories.find_one({"kode": data["kategori"], "aktif": True}):
            raise HTTPException(status_code=422, detail="Kategori biaya tidak dikenal atau nonaktif")
    if data.get("rab_item_id"):
        if not await db.rab_items.find_one({"id": data["rab_item_id"], "project_id": project_id}):
            raise HTTPException(status_code=422, detail="Item RAB tidak ditemukan pada proyek ini")
    lain = {"id": {"$ne": kecuali_id}} if kecuali_id else {}
    if data.get("no_bukti"):
        if await db.transactions.find_one({"project_id": project_id, "no_bukti": data["no_bukti"], **lain}):
            raise HTTPException(status_code=409, detail=f"No. bukti {data['no_bukti']} sudah tercatat")
    kunci = {k: data[k] for k in ("tanggal", "kategori", "deskripsi", "jumlah") if k in data}
    if len(kunci) == 4 and await db.transactions.find_one({"project_id": project_id, **kunci, **lain}):
        raise HTTPException(status_code=409, detail="Transaksi yang sama (tanggal, kategori, uraian, jumlah) sudah tercatat")


@router.get("/projects/{project_id}/transactions", response_model=TransactionList)
async def daftar_transaksi(project_id: str):
    await proyek_atau_404(project_id)
    docs = await db.transactions.find({"project_id": project_id}, {"_id": 0}).sort(
        [("tanggal", DESCENDING), ("created_at", DESCENDING)]).to_list(20000)
    return TransactionList(
        items=[Transaction(**sadarkan_waktu_doc(d)) for d in docs],
        per_kategori=M.per_kategori(docs, await baca_kategori()),
        total=sum(int(d["jumlah"]) for d in docs),
    )


@router.post("/projects/{project_id}/transactions", response_model=Transaction, status_code=201)
async def buat_transaksi(project_id: str, input: TransactionCreate, p: dict = Depends(require("write"))):
    await proyek_atau_404(project_id)
    data = input.model_dump()
    data["deskripsi"] = data["deskripsi"].strip()
    data["no_bukti"] = data["no_bukti"].strip()
    await _validasi(project_id, data)
    doc = data | {"id": id_baru(), "project_id": project_id, "created_by": p["email"], "created_at": waktu_kini()}
    await db.transactions.insert_one(doc.copy())
    await catat(p, "buat", "biaya", doc["id"], project_id, sesudah=doc)
    return Transaction(**doc)


async def _ambil(txn_id: str) -> dict:
    doc = await db.transactions.find_one({"id": txn_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")
    await proyek_atau_404(doc["project_id"])
    return doc


@router.patch("/transactions/{txn_id}", response_model=Transaction)
async def ubah_transaksi(txn_id: str, input: TransactionUpdate, p: dict = Depends(require("write"))):
    lama = await _ambil(txn_id)
    ubah = input.model_dump(exclude_unset=True)
    await _validasi(lama["project_id"], {**{k: lama[k] for k in ("tanggal", "kategori", "deskripsi", "jumlah")},
                                         **ubah}, kecuali_id=txn_id)
    if ubah:
        await db.transactions.update_one({"id": txn_id}, {"$set": ubah})
        await catat(p, "ubah", "biaya", txn_id, lama["project_id"], sebelum={k: lama.get(k) for k in ubah}, sesudah=ubah)
    return Transaction(**sadarkan_waktu_doc({**lama, **ubah}))


@router.delete("/transactions/{txn_id}", status_code=204)
async def hapus_transaksi(txn_id: str, p: dict = Depends(require("write"))):
    lama = await _ambil(txn_id)
    await db.transactions.delete_one({"id": txn_id})
    await catat(p, "hapus", "biaya", txn_id, lama["project_id"], sebelum=lama)
    return Response(status_code=204)
