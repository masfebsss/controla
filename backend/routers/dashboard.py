"""Dashboard eksekutif — agregasi lintas proyek dengan filter multi-pilihan."""

from fastapi import APIRouter, Depends, Query

from lib import metrics as M
from lib.authz import require
from lib.db import db
from lib.loader import AKTIF, baca_kategori, baca_settings, hari_ini, muat_bundles
from models.proyekhub import DashboardData, FilterOpsi, Portofolio, ProjectMetrics

router = APIRouter(dependencies=[Depends(require("read"))])


def _daftar(v: str | None) -> list[str]:
    return [x for x in (v or "").split(",") if x]


@router.get("/dashboard", response_model=DashboardData)
async def dashboard(
    proyek: str | None = None,
    status: str | None = None,
    lokasi: str | None = None,
    pm: str | None = None,
    q: str | None = None,
    granularitas: str = Query("bulan", pattern="^(bulan|minggu)$"),
    dari: str | None = None,
    sampai: str | None = None,
):
    semua = await db.projects.find(AKTIF, {"_id": 0}).sort("kode", -1).to_list(1000)
    opsi = FilterOpsi(
        lokasi=sorted({p.get("lokasi", "") for p in semua if p.get("lokasi")}),
        project_manager=sorted({p.get("project_manager", "") for p in semua if p.get("project_manager")}),
        proyek=[{"id": p["id"], "kode": p["kode"], "nama": p["nama"]} for p in semua],
    )
    f_pr, f_st, f_lk, f_pm = _daftar(proyek), _daftar(status), _daftar(lokasi), _daftar(pm)
    kata = (q or "").strip().lower()
    dipilih = [
        p for p in semua
        if (not f_pr or p["id"] in f_pr) and (not f_st or p.get("status") in f_st)
        and (not f_lk or p.get("lokasi") in f_lk) and (not f_pm or p.get("project_manager") in f_pm)
        and (not kata or kata in p["nama"].lower() or kata in p["kode"].lower())
    ]

    settings, kategori, today = await baca_settings(), await baca_kategori(), hari_ini()
    bundles = await muat_bundles(dipilih)
    rows = [M.metrik_proyek(b["project"], b["items"], b["txns"], b["recs_by_item"], b["forecast"],
                            b["addendums"], settings, today) for b in bundles]
    txns = [t for b in bundles for t in b["txns"]]
    return DashboardData(
        portofolio=Portofolio(**M.portofolio(rows, settings)),
        projects=[ProjectMetrics(**r) for r in rows],
        s_curve=M.s_curve(bundles, granularitas, dari, sampai, today),
        per_kategori=M.per_kategori(
            [t for t in txns if (not dari or t["tanggal"][:7] >= dari[:7]) and (not sampai or t["tanggal"][:7] <= sampai[:7])],
            kategori),
        per_bulan=M.per_bulan(txns, dari, sampai),
        opsi=opsi,
        tanggal_acuan=today.isoformat(),
    )
