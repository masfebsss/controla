"""Router BOQ/RAB hierarkis — Grup → Sub-grup → Item (item = aktivitas jadwal).

Total, bobot, progres rencana (berbasis tanggal) dan realisasi per item dihitung saat dibaca.
Setiap perubahan dicatat di audit trail.
"""

from fastapi import APIRouter, Depends, HTTPException, Response

from lib import metrics as M
from lib.audit import catat
from lib.authz import require
from lib.db import db
from lib.loader import hari_ini
from models.proyekhub import (
    RabGroup,
    RabGroupCreate,
    RabGroupNode,
    RabGroupUpdate,
    RabItem,
    RabItemCreate,
    RabItemUpdate,
    RabSubgroup,
    RabSubgroupCreate,
    RabSubgroupNode,
    RabSubgroupUpdate,
    RabTree,
    id_baru,
)
from routers.projects import proyek_atau_404

router = APIRouter(dependencies=[Depends(require("read"))])


def _huruf_grup(n: int) -> str:
    return chr(ord("A") + n) if n < 26 else f"G{n + 1}"


async def _urutan_berikut(koleksi, filt: dict) -> int:
    doc = await db[koleksi].find_one(filt, sort=[("urutan", -1)])
    return (doc["urutan"] if doc else 0) + 1


async def _ambil(koleksi: str, id_: str, label: str) -> dict:
    doc = await db[koleksi].find_one({"id": id_}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail=f"{label} tidak ditemukan")
    await proyek_atau_404(doc["project_id"])
    return doc


@router.get("/projects/{project_id}/rab", response_model=RabTree)
async def baca_rab(project_id: str):
    proj = await proyek_atau_404(project_id)
    groups = await db.rab_groups.find({"project_id": project_id}, {"_id": 0}).sort("urutan", 1).to_list(500)
    subs = await db.rab_subgroups.find({"project_id": project_id}, {"_id": 0}).sort("urutan", 1).to_list(2000)
    items = await db.rab_items.find({"project_id": project_id}, {"_id": 0}).sort("urutan", 1).to_list(20000)
    txns = await db.transactions.find({"project_id": project_id, "rab_item_id": {"$ne": None}},
                                      {"_id": 0, "rab_item_id": 1, "jumlah": 1}).to_list(100000)
    real: dict[str, int] = {}
    for t in txns:
        real[t["rab_item_id"]] = real.get(t["rab_item_id"], 0) + int(t["jumlah"])

    today = hari_ini()
    bac = sum(M.total_item(i) for i in items)
    g_nodes = {g["id"]: RabGroupNode(**g) for g in groups}
    semua: list[RabItem] = []
    for s in subs:
        node = RabSubgroupNode(**s)
        for i in (x for x in items if x["subgroup_id"] == s["id"]):
            it = RabItem(**i, bobot=round(M.total_item(i) / bac * 100, 3) if bac else 0,
                         progres_plan=round(M.plan_item(i, proj, today), 1), realisasi=real.get(i["id"], 0))
            node.items.append(it)
            semua.append(it)
        node.subtotal = sum(it.total for it in node.items)
        if s["group_id"] in g_nodes:
            g_nodes[s["group_id"]].subgroups.append(node)
    for g in g_nodes.values():
        g.subtotal = sum(s.subtotal for s in g.subgroups)
    return RabTree(
        project_id=project_id, groups=list(g_nodes.values()), grand_total=bac,
        total_bobot=round(sum(it.bobot for it in semua), 2),
        progres_plan=round(sum(it.total * it.progres_plan for it in semua) / bac, 1) if bac else 0,
        progres_aktual=round(sum(it.total * it.progres_aktual for it in semua) / bac, 1) if bac else 0,
    )


# --- Grup --------------------------------------------------------------------


@router.post("/projects/{project_id}/rab/groups", response_model=RabGroup, status_code=201)
async def buat_grup(project_id: str, input: RabGroupCreate, p: dict = Depends(require("write"))):
    await proyek_atau_404(project_id)
    urut = await _urutan_berikut("rab_groups", {"project_id": project_id})
    doc = {"id": id_baru(), "project_id": project_id, "kode": input.kode.strip() or _huruf_grup(urut - 1),
           "nama": input.nama.strip(), "urutan": urut}
    await db.rab_groups.insert_one(doc.copy())
    await catat(p, "buat", "grup_rab", doc["id"], project_id, sesudah=doc)
    return RabGroup(**doc)


@router.patch("/rab/groups/{group_id}", response_model=RabGroup)
async def ubah_grup(group_id: str, input: RabGroupUpdate, p: dict = Depends(require("write"))):
    lama = await _ambil("rab_groups", group_id, "Grup pekerjaan")
    ubah = input.model_dump(exclude_unset=True)
    if ubah:
        await db.rab_groups.update_one({"id": group_id}, {"$set": ubah})
        await catat(p, "ubah", "grup_rab", group_id, lama["project_id"], sebelum=lama, sesudah=ubah)
    return RabGroup(**{**lama, **ubah})


@router.delete("/rab/groups/{group_id}", status_code=204)
async def hapus_grup(group_id: str, p: dict = Depends(require("write"))):
    lama = await _ambil("rab_groups", group_id, "Grup pekerjaan")
    sub_ids = [s["id"] for s in await db.rab_subgroups.find({"group_id": group_id}, {"id": 1}).to_list(2000)]
    item_ids = [i["id"] for i in await db.rab_items.find({"subgroup_id": {"$in": sub_ids}}, {"id": 1}).to_list(20000)]
    await db.transactions.update_many({"rab_item_id": {"$in": item_ids}}, {"$set": {"rab_item_id": None}})
    await db.rab_items.delete_many({"id": {"$in": item_ids}})
    await db.rab_subgroups.delete_many({"id": {"$in": sub_ids}})
    await db.rab_groups.delete_one({"id": group_id})
    await catat(p, "hapus", "grup_rab", group_id, lama["project_id"], sebelum=lama,
                keterangan=f"{len(sub_ids)} sub-grup, {len(item_ids)} item ikut terhapus")
    return Response(status_code=204)


# --- Sub-grup ----------------------------------------------------------------


@router.post("/rab/groups/{group_id}/subgroups", response_model=RabSubgroup, status_code=201)
async def buat_subgrup(group_id: str, input: RabSubgroupCreate, p: dict = Depends(require("write"))):
    grup = await _ambil("rab_groups", group_id, "Grup pekerjaan")
    urut = await _urutan_berikut("rab_subgroups", {"group_id": group_id})
    doc = {"id": id_baru(), "project_id": grup["project_id"], "group_id": group_id,
           "kode": input.kode.strip() or f"{grup['kode']}.{urut}", "nama": input.nama.strip(), "urutan": urut}
    await db.rab_subgroups.insert_one(doc.copy())
    await catat(p, "buat", "subgrup_rab", doc["id"], grup["project_id"], sesudah=doc)
    return RabSubgroup(**doc)


@router.patch("/rab/subgroups/{subgroup_id}", response_model=RabSubgroup)
async def ubah_subgrup(subgroup_id: str, input: RabSubgroupUpdate, p: dict = Depends(require("write"))):
    lama = await _ambil("rab_subgroups", subgroup_id, "Sub-grup")
    ubah = input.model_dump(exclude_unset=True)
    if ubah:
        await db.rab_subgroups.update_one({"id": subgroup_id}, {"$set": ubah})
        await catat(p, "ubah", "subgrup_rab", subgroup_id, lama["project_id"], sebelum=lama, sesudah=ubah)
    return RabSubgroup(**{**lama, **ubah})


@router.delete("/rab/subgroups/{subgroup_id}", status_code=204)
async def hapus_subgrup(subgroup_id: str, p: dict = Depends(require("write"))):
    lama = await _ambil("rab_subgroups", subgroup_id, "Sub-grup")
    item_ids = [i["id"] for i in await db.rab_items.find({"subgroup_id": subgroup_id}, {"id": 1}).to_list(20000)]
    await db.transactions.update_many({"rab_item_id": {"$in": item_ids}}, {"$set": {"rab_item_id": None}})
    await db.rab_items.delete_many({"subgroup_id": subgroup_id})
    await db.rab_subgroups.delete_one({"id": subgroup_id})
    await catat(p, "hapus", "subgrup_rab", subgroup_id, lama["project_id"], sebelum=lama,
                keterangan=f"{len(item_ids)} item ikut terhapus")
    return Response(status_code=204)


# --- Item --------------------------------------------------------------------


async def _cek_predecessor(project_id: str, item_id: str | None, pred: list[str] | None) -> None:
    if not pred:
        return
    if item_id and item_id in pred:
        raise HTTPException(status_code=422, detail="Item tidak boleh bergantung pada dirinya sendiri")
    n = await db.rab_items.count_documents({"id": {"$in": pred}, "project_id": project_id})
    if n != len(set(pred)):
        raise HTTPException(status_code=422, detail="Predecessor harus item dari proyek yang sama")


@router.post("/rab/subgroups/{subgroup_id}/items", response_model=RabItem, status_code=201)
async def buat_item(subgroup_id: str, input: RabItemCreate, p: dict = Depends(require("write"))):
    sub = await _ambil("rab_subgroups", subgroup_id, "Sub-grup")
    await _cek_predecessor(sub["project_id"], None, input.predecessors)
    urut = await _urutan_berikut("rab_items", {"subgroup_id": subgroup_id})
    doc = input.model_dump() | {
        "id": id_baru(), "project_id": sub["project_id"], "subgroup_id": subgroup_id,
        "kode": f"{sub['kode']}.{urut}", "urutan": urut, "progres_aktual": 0.0,
        "predecessors": input.predecessors or [],
    }
    await db.rab_items.insert_one(doc.copy())
    await catat(p, "buat", "item_rab", doc["id"], sub["project_id"], sesudah=doc)
    return RabItem(**doc)


@router.patch("/rab/items/{item_id}", response_model=RabItem)
async def ubah_item(item_id: str, input: RabItemUpdate, p: dict = Depends(require("write"))):
    lama = await _ambil("rab_items", item_id, "Item pekerjaan")
    ubah = input.model_dump(exclude_unset=True)
    await _cek_predecessor(lama["project_id"], item_id, ubah.get("predecessors"))
    baru = {**lama, **ubah}
    if baru.get("planned_start") and baru.get("planned_finish") and baru["planned_finish"] < baru["planned_start"]:
        raise HTTPException(status_code=422, detail="Tanggal selesai rencana tidak boleh sebelum tanggal mulai")
    if ubah:
        await db.rab_items.update_one({"id": item_id}, {"$set": ubah})
        await catat(p, "ubah", "item_rab", item_id, lama["project_id"],
                    sebelum={k: lama.get(k) for k in ubah}, sesudah=ubah,
                    keterangan=f"{lama.get('kode', '')} {lama['deskripsi']}")
    return RabItem(**baru)


@router.delete("/rab/items/{item_id}", status_code=204)
async def hapus_item(item_id: str, p: dict = Depends(require("write"))):
    lama = await _ambil("rab_items", item_id, "Item pekerjaan")
    await db.transactions.update_many({"rab_item_id": item_id}, {"$set": {"rab_item_id": None}})
    await db.rab_items.update_many({"predecessors": item_id}, {"$pull": {"predecessors": item_id}})
    await db.rab_items.delete_one({"id": item_id})
    await catat(p, "hapus", "item_rab", item_id, lama["project_id"], sebelum=lama)
    return Response(status_code=204)
