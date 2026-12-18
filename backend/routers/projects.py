"""Router proyek — /api/projects (daftar, buat, detail, ringkasan, ubah, hapus lunak, riwayat)."""

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pymongo import DESCENDING

from lib import metrics as M
from lib.audit import catat
from lib.authz import require
from lib.dates import sadarkan_waktu_doc, today_iso
from lib.db import db
from lib.loader import AKTIF, baca_kategori, baca_settings, hari_ini, muat_bundles
from models.proyekhub import (
    AuditLog,
    GroupSummary,
    Project,
    ProjectCreate,
    ProjectMetrics,
    ProjectSummary,
    ProjectUpdate,
    id_baru,
    waktu_kini,
)

router = APIRouter(prefix="/projects", dependencies=[Depends(require("read"))])


async def proyek_atau_404(project_id: str) -> dict:
    doc = await db.projects.find_one({"id": project_id, **AKTIF}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Proyek tidak ditemukan")
    return doc


async def _kode_otomatis() -> str:
    tahun = today_iso()[:4]
    n = await db.projects.count_documents({"kode": {"$regex": f"^PH-{tahun}-"}})
    while True:
        n += 1
        kode = f"PH-{tahun}-{n:03d}"
        if not await db.projects.find_one({"kode": kode}):
            return kode


@router.get("", response_model=list[Project])
async def daftar_proyek():
    docs = await db.projects.find(AKTIF, {"_id": 0}).sort("created_at", DESCENDING).to_list(1000)
    return [Project(**sadarkan_waktu_doc(d)) for d in docs]


@router.post("", response_model=Project, status_code=201)
async def buat_proyek(input: ProjectCreate, p: dict = Depends(require("write"))):
    kode = input.kode.strip() or await _kode_otomatis()
    if await db.projects.find_one({"kode": kode, **AKTIF}):
        raise HTTPException(status_code=409, detail=f"Kode proyek {kode} sudah dipakai")
    doc = input.model_dump(exclude={"kode"}) | {
        "id": id_baru(), "kode": kode, "is_demo": False, "deleted_at": None, "created_at": waktu_kini(),
    }
    await db.projects.insert_one(doc.copy())
    await catat(p, "buat", "proyek", doc["id"], doc["id"], sesudah=doc)
    return Project(**doc)


@router.get("/{project_id}", response_model=Project)
async def detail_proyek(project_id: str):
    return Project(**sadarkan_waktu_doc(await proyek_atau_404(project_id)))


@router.get("/{project_id}/summary", response_model=ProjectSummary)
async def ringkasan_proyek(project_id: str, granularitas: str = Query("bulan", pattern="^(bulan|minggu)$"),
                           dari: str | None = None, sampai: str | None = None):
    doc = await proyek_atau_404(project_id)
    settings, kategori, today = await baca_settings(), await baca_kategori(), hari_ini()
    b = (await muat_bundles([doc]))[0]
    m = M.metrik_proyek(doc, b["items"], b["txns"], b["recs_by_item"], b["forecast"], b["addendums"],
                        settings, today)

    groups = await db.rab_groups.find({"project_id": project_id}, {"_id": 0}).sort("urutan", 1).to_list(500)
    subs = {s["id"]: s for s in await db.rab_subgroups.find({"project_id": project_id}, {"_id": 0}).to_list(2000)}
    real_item: dict[str, int] = {}
    for t in b["txns"]:
        if t.get("rab_item_id"):
            real_item[t["rab_item_id"]] = real_item.get(t["rab_item_id"], 0) + int(t["jumlah"])
    ringkas = []
    for g in groups:
        gi = [i for i in b["items"] if subs.get(i["subgroup_id"], {}).get("group_id") == g["id"]]
        tot = sum(M.total_item(i) for i in gi)
        ringkas.append(GroupSummary(
            id=g["id"], kode=g["kode"], nama=g["nama"], total=tot,
            bobot=round(tot / m["bac"] * 100, 2) if m["bac"] else 0,
            realisasi=sum(real_item.get(i["id"], 0) for i in gi),
            progres_plan=round(sum(M.total_item(i) * M.plan_item(i, doc, today) for i in gi) / tot, 1) if tot else 0,
            progres_aktual=round(sum(M.total_item(i) * (i.get("progres_aktual") or 0) for i in gi) / tot, 1) if tot else 0,
        ))
    return ProjectSummary(
        project=Project(**sadarkan_waktu_doc(doc)),
        metrik=ProjectMetrics(**m),
        groups=ringkas,
        s_curve=M.s_curve([b], granularitas, dari, sampai, today),
        per_kategori=M.per_kategori(b["txns"], kategori),
        per_bulan=M.per_bulan(b["txns"], dari, sampai),
    )


@router.patch("/{project_id}", response_model=Project)
async def ubah_proyek(project_id: str, input: ProjectUpdate, p: dict = Depends(require("write"))):
    lama = await proyek_atau_404(project_id)
    perubahan = input.model_dump(exclude_unset=True)
    baru = {**lama, **perubahan}
    if baru["tanggal_target"] < baru["tanggal_mulai"]:
        raise HTTPException(status_code=422, detail="Target selesai tidak boleh sebelum tanggal mulai")
    if perubahan:
        await db.projects.update_one({"id": project_id}, {"$set": perubahan})
        await catat(p, "ubah", "proyek", project_id, project_id,
                    sebelum={k: lama.get(k) for k in perubahan}, sesudah=perubahan)
    return Project(**sadarkan_waktu_doc(await proyek_atau_404(project_id)))


@router.delete("/{project_id}", status_code=204)
async def hapus_proyek(project_id: str, p: dict = Depends(require("delete"))):
    """Hapus lunak — data tetap tersimpan untuk audit, proyek disembunyikan dari semua tampilan."""
    lama = await proyek_atau_404(project_id)
    await db.projects.update_one({"id": project_id}, {"$set": {"deleted_at": waktu_kini()}})
    await catat(p, "hapus", "proyek", project_id, project_id, sebelum={"kode": lama["kode"], "nama": lama["nama"]})
    return Response(status_code=204)


@router.get("/{project_id}/history", response_model=list[AuditLog])
async def riwayat_proyek(project_id: str):
    await proyek_atau_404(project_id)
    docs = await db.audit_logs.find({"project_id": project_id}, {"_id": 0}).sort("waktu", DESCENDING).to_list(500)
    return [AuditLog(**sadarkan_waktu_doc(d)) for d in docs]
