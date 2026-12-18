"""Router forecast biaya & addendum kontrak."""

from fastapi import APIRouter, Depends, HTTPException, Response
from pymongo import DESCENDING

from lib.audit import catat
from lib.authz import require
from lib.dates import sadarkan_waktu_doc
from lib.db import db
from models.proyekhub import Addendum, AddendumCreate, Forecast, ForecastCreate, id_baru, waktu_kini
from routers.projects import proyek_atau_404

router = APIRouter(dependencies=[Depends(require("read"))])


@router.get("/projects/{project_id}/forecasts", response_model=list[Forecast])
async def histori_forecast(project_id: str):
    await proyek_atau_404(project_id)
    docs = await db.forecasts.find({"project_id": project_id}, {"_id": 0}).sort("created_at", DESCENDING).to_list(500)
    return [Forecast(**sadarkan_waktu_doc(d)) for d in docs]


@router.post("/projects/{project_id}/forecasts", response_model=Forecast, status_code=201)
async def buat_forecast(project_id: str, input: ForecastCreate, p: dict = Depends(require("write"))):
    await proyek_atau_404(project_id)
    doc = input.model_dump() | {"id": id_baru(), "project_id": project_id, "user_email": p["email"],
                                "created_at": waktu_kini()}
    if doc["metode"] == "terhitung":
        doc["etc"] = None
    await db.forecasts.insert_one(doc.copy())
    await catat(p, "buat", "forecast", doc["id"], project_id, sesudah=doc)
    return Forecast(**doc)


@router.get("/projects/{project_id}/addendums", response_model=list[Addendum])
async def daftar_addendum(project_id: str):
    await proyek_atau_404(project_id)
    docs = await db.addendums.find({"project_id": project_id}, {"_id": 0}).sort("tanggal", 1).to_list(500)
    return [Addendum(**sadarkan_waktu_doc(d)) for d in docs]


@router.post("/projects/{project_id}/addendums", response_model=Addendum, status_code=201)
async def buat_addendum(project_id: str, input: AddendumCreate, p: dict = Depends(require("write"))):
    proj = await proyek_atau_404(project_id)
    if await db.addendums.find_one({"project_id": project_id, "nomor": input.nomor.strip()}):
        raise HTTPException(status_code=409, detail=f"Addendum nomor {input.nomor} sudah tercatat")
    total = sum(a["nilai"] for a in await db.addendums.find({"project_id": project_id}).to_list(500))
    if proj["nilai_kontrak"] + total + input.nilai < 0:
        raise HTTPException(status_code=422, detail="Nilai kontrak setelah addendum tidak boleh negatif")
    doc = input.model_dump() | {"id": id_baru(), "project_id": project_id, "nomor": input.nomor.strip(),
                                "user_email": p["email"], "created_at": waktu_kini()}
    await db.addendums.insert_one(doc.copy())
    await catat(p, "buat", "addendum", doc["id"], project_id, sesudah=doc)
    return Addendum(**doc)


@router.delete("/addendums/{addendum_id}", status_code=204)
async def hapus_addendum(addendum_id: str, p: dict = Depends(require("delete"))):
    doc = await db.addendums.find_one({"id": addendum_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Addendum tidak ditemukan")
    await db.addendums.delete_one({"id": addendum_id})
    await catat(p, "hapus", "addendum", addendum_id, doc["project_id"], sebelum=doc)
    return Response(status_code=204)
