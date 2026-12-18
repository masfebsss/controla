"""Router admin — pengguna undangan, kategori biaya, pengaturan threshold; plus /me."""

import re

from fastapi import APIRouter, Depends, HTTPException
from pymongo import ASCENDING

from lib.audit import catat
from lib.authz import principal, require
from lib.dates import sadarkan_waktu_doc
from lib.db import db
from lib.loader import baca_kategori, baca_settings
from models.proyekhub import (
    AppUser,
    CostCategory,
    CostCategoryCreate,
    CostCategoryUpdate,
    Me,
    Settings,
    UserInvite,
    UserUpdate,
    id_baru,
    waktu_kini,
)

router = APIRouter()


@router.get("/me", response_model=Me)
async def saya(p: dict = Depends(principal)):
    return Me(email=p["email"], nama=p["nama"], role=p["role"])


# --- Pengaturan & kategori (baca: semua pengguna; ubah: admin) ---------------


@router.get("/settings", response_model=Settings, dependencies=[Depends(require("read"))])
async def baca_pengaturan():
    return Settings(**await baca_settings())


@router.put("/admin/settings", response_model=Settings)
async def ubah_pengaturan(input: Settings, p: dict = Depends(require("admin"))):
    lama = await baca_settings()
    await db.settings.update_one({"id": "global"}, {"$set": input.model_dump()}, upsert=True)
    await catat(p, "ubah", "pengaturan", "global", sebelum=lama, sesudah=input.model_dump())
    return input


@router.get("/cost-categories", response_model=list[CostCategory], dependencies=[Depends(require("read"))])
async def daftar_kategori():
    return [CostCategory(**k) for k in await baca_kategori()]


@router.post("/admin/cost-categories", response_model=CostCategory, status_code=201)
async def buat_kategori(input: CostCategoryCreate, p: dict = Depends(require("admin"))):
    dasar = re.sub(r"[^a-z0-9]+", "_", input.label.lower()).strip("_") or "kategori"
    kode, n = dasar, 1
    while await db.cost_categories.find_one({"kode": kode}):
        n += 1
        kode = f"{dasar}_{n}"
    urut = await db.cost_categories.count_documents({}) + 1
    doc = {"id": id_baru(), "kode": kode, "label": input.label.strip(), "warna": input.warna, "aktif": True, "urutan": urut}
    await db.cost_categories.insert_one(doc.copy())
    await catat(p, "buat", "kategori_biaya", doc["id"], sesudah=doc)
    return CostCategory(**doc)


@router.patch("/admin/cost-categories/{cat_id}", response_model=CostCategory)
async def ubah_kategori(cat_id: str, input: CostCategoryUpdate, p: dict = Depends(require("admin"))):
    lama = await db.cost_categories.find_one({"id": cat_id}, {"_id": 0})
    if not lama:
        raise HTTPException(status_code=404, detail="Kategori tidak ditemukan")
    ubah = input.model_dump(exclude_unset=True)
    if ubah:
        await db.cost_categories.update_one({"id": cat_id}, {"$set": ubah})
        await catat(p, "ubah", "kategori_biaya", cat_id, sebelum=lama, sesudah=ubah)
    return CostCategory(**{**lama, **ubah})


# --- Pengguna (admin) --------------------------------------------------------


def _user_out(d: dict) -> AppUser:
    return AppUser(**sadarkan_waktu_doc(d), terhubung=bool(d.get("clerk_user_id")))


@router.get("/admin/users", response_model=list[AppUser], dependencies=[Depends(require("admin"))])
async def daftar_pengguna():
    docs = await db.users.find({}, {"_id": 0}).sort("created_at", ASCENDING).to_list(1000)
    return [_user_out(d) for d in docs]


@router.post("/admin/users", response_model=AppUser, status_code=201)
async def undang_pengguna(input: UserInvite, p: dict = Depends(require("admin"))):
    if await db.users.find_one({"email": input.email}):
        raise HTTPException(status_code=409, detail="Email ini sudah terdaftar")
    doc = {"id": id_baru(), "email": input.email, "nama": input.nama.strip(), "role": input.role, "aktif": True,
           "clerk_user_id": None, "created_at": waktu_kini(), "invited_by": p["email"]}
    await db.users.insert_one(doc.copy())
    await catat(p, "undang", "pengguna", doc["id"], sesudah={"email": doc["email"], "role": doc["role"]})
    return _user_out(doc)


@router.patch("/admin/users/{user_id}", response_model=AppUser)
async def ubah_pengguna(user_id: str, input: UserUpdate, p: dict = Depends(require("admin"))):
    lama = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not lama:
        raise HTTPException(status_code=404, detail="Pengguna tidak ditemukan")
    ubah = input.model_dump(exclude_unset=True)
    turun = ubah.get("role", lama["role"]) != "admin" or ubah.get("aktif", lama.get("aktif", True)) is False
    if lama["role"] == "admin" and turun:
        if user_id == p["user_id"]:
            raise HTTPException(status_code=422, detail="Anda tidak dapat menurunkan atau menonaktifkan akun sendiri")
        if await db.users.count_documents({"role": "admin", "aktif": True}) <= 1:
            raise HTTPException(status_code=422, detail="Minimal harus ada satu admin aktif")
    if ubah:
        await db.users.update_one({"id": user_id}, {"$set": ubah})
        await catat(p, "ubah", "pengguna", user_id, sebelum={k: lama.get(k) for k in ubah}, sesudah=ubah,
                    keterangan=lama["email"])
    return _user_out({**lama, **ubah})
