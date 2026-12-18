"""Otorisasi ProyekHub — satu organisasi, dua peran (RBAC), hanya akun undangan.

Prinsipal dibangun di server dari token Clerk + koleksi `users` yang dibaca ulang
setiap request, jadi pencabutan/penurunan peran berlaku seketika. Setiap router
WAJIB memakai `require(aksi)`; tanpa izin eksplisit → ditolak.
"""

import os

import requests
from fastapi import Depends, HTTPException
from starlette.concurrency import run_in_threadpool

from clerk_auth import CLERK_BACKEND_API, require_user
from lib.db import db
from models.proyekhub import id_baru, waktu_kini

PERMS: dict[str, set[str]] = {
    "pengguna": {"read", "write"},
    "admin": {"read", "write", "delete", "admin"},
}


def _ambil_email_clerk(user_id: str) -> str:
    r = requests.get(
        f"{CLERK_BACKEND_API}/users/{user_id}",
        headers={
            "Authorization": f"Bearer {os.environ.get('CLERK_SECRET_KEY', '')}",
            "User-Agent": "emergent-clerk-auth",
        },
        timeout=10,
    )
    r.raise_for_status()
    data = r.json()
    utama = data.get("primary_email_address_id")
    for e in data.get("email_addresses", []):
        if e.get("id") == utama:
            return e.get("email_address", "").lower()
    alamat = data.get("email_addresses") or [{}]
    return (alamat[0].get("email_address") or "").lower()


async def principal(user: dict = Depends(require_user)) -> dict:
    clerk_id = user["user_id"]
    doc = await db.users.find_one({"clerk_user_id": clerk_id})
    if not doc:
        try:
            email = await run_in_threadpool(_ambil_email_clerk, clerk_id)
        except requests.RequestException:
            raise HTTPException(status_code=503, detail="Layanan akun sementara tidak tersedia")
        doc = await db.users.find_one({"email": email}) if email else None
        if not doc:
            raise HTTPException(status_code=403, detail="not_invited")
        await db.users.update_one({"id": doc["id"]}, {"$set": {"clerk_user_id": clerk_id}})
    if not doc.get("aktif", True):
        raise HTTPException(status_code=403, detail="not_invited")
    return {"user_id": doc["id"], "email": doc["email"], "nama": doc.get("nama", ""), "role": doc["role"]}


def require(aksi: str):
    async def _dep(p: dict = Depends(principal)) -> dict:
        if aksi not in PERMS.get(p["role"], set()):
            raise HTTPException(status_code=403, detail="Anda tidak memiliki izin untuk tindakan ini")
        return p

    return _dep


async def bootstrap_admin() -> None:
    """Pastikan email di ADMIN_EMAILS terdaftar sebagai admin (idempoten)."""
    for email in os.environ.get("ADMIN_EMAILS", "").split(","):
        email = email.strip().lower()
        if not email:
            continue
        if not await db.users.find_one({"email": email}):
            await db.users.insert_one({
                "id": id_baru(), "email": email, "nama": "", "role": "admin",
                "aktif": True, "clerk_user_id": None, "created_at": waktu_kini(),
            })
