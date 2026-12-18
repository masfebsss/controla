"""Mesin metrik ProyekHub — semua formula progres, biaya, forecast, dan laba.

Fungsi murni (tanpa DB) agar dapat diuji otomatis: lihat tests/test_formulas.py.
Rumus (lihat memory/AUDIT_SPRINT1.md §4):
  bobot item        = total item / BAC (total RAB)
  progres terbobot  = Σ(total item × progres item) / BAC
  progres rencana   = linear antara planned_start..planned_finish item (berbasis waktu)
  EV = aktual% × BAC · PV = rencana% × BAC · AC = Σ biaya aktual
  SPI = EV / PV · CPI = EV / AC (hanya bila nilainya tersedia)
  EAC manual = AC + ETC · EAC terhitung: cpi → AC + (BAC−EV)/CPI,
     cpi_spi → AC + (BAC−EV)/(CPI×SPI), rab → AC + (BAC−EV)
  Forecast profit = Kontrak(+addendum) − EAC · margin = profit / kontrak
"""

from calendar import monthrange
from collections import defaultdict
from datetime import date, timedelta

LABEL_STATUS_LABA = ("PROFIT_HEALTHY", "MARGIN_WARNING", "LOSS_RISK")


def tgl(s: str) -> date:
    return date.fromisoformat(s[:10])


def total_item(i: dict) -> int:
    return round((i.get("volume") or 0) * (i.get("harga_satuan") or 0))


def plan_item(item: dict, proj: dict, t: date) -> float:
    s = tgl(item.get("planned_start") or proj["tanggal_mulai"])
    f = tgl(item.get("planned_finish") or proj["tanggal_target"])
    if t < s:
        return 0.0
    if t >= f:
        return 100.0
    return (t - s).days / max((f - s).days, 1) * 100


def aktual_item(records: list[dict], t: date) -> float:
    """records terurut (tanggal, created_at) naik; nilai = record terakhir ≤ t."""
    v = 0.0
    for r in records:
        if tgl(r["tanggal"]) <= t:
            v = r["progres"]
        else:
            break
    return v


def status_progres(deviasi: float, ada_data: bool, settings: dict) -> str:
    if not ada_data:
        return "BELUM_ADA_DATA"
    if deviasi >= settings.get("batas_warning", 0.0):
        return "ON_TRACK"
    if deviasi >= settings.get("batas_critical", -5.0):
        return "WARNING"
    return "CRITICAL"


def hitung_eac(metode: str, asumsi: str, etc: int | None, bac: int, ev: float, ac: int,
               spi: float | None, cpi: float | None) -> tuple[int | None, str]:
    if bac <= 0:
        return None, "RAB belum disusun"
    if metode == "manual":
        if etc is None:
            return None, "Estimasi biaya sisa belum diisi"
        return round(ac + etc), ""
    sisa = max(bac - ev, 0)
    if asumsi == "rab":
        return round(ac + sisa), ""
    if cpi is None:
        return None, "Butuh progres aktual dan biaya aktual untuk menghitung CPI"
    if asumsi == "cpi_spi":
        if spi is None:
            return None, "Butuh progres rencana untuk menghitung SPI"
        return round(ac + sisa / (cpi * spi)), ""
    return round(ac + sisa / cpi), ""


def status_laba(margin: float | None, target: float) -> str | None:
    if margin is None:
        return None
    if margin < 0:
        return "LOSS_RISK"
    if margin < target:
        return "MARGIN_WARNING"
    return "PROFIT_HEALTHY"


def _r1(v: float | None) -> float | None:
    return None if v is None else round(v, 1)


def metrik_proyek(p: dict, items: list[dict], txns: list[dict], recs_by_item: dict[str, list[dict]],
                  forecast: dict | None, addendums: list[dict], settings: dict, today: date) -> dict:
    bac = sum(total_item(i) for i in items)
    ada = bac > 0
    plan = sum(total_item(i) * plan_item(i, p, today) for i in items) / bac if ada else 0.0
    akt = sum(total_item(i) * (i.get("progres_aktual") or 0) for i in items) / bac if ada else 0.0
    total_bobot = sum(total_item(i) / bac * 100 for i in items) if ada else 0.0

    ac = sum(int(t["jumlah"]) for t in txns)
    ev = akt / 100 * bac
    pv = plan / 100 * bac
    spi = ev / pv if pv > 0 else None
    cpi = ev / ac if ac > 0 and ev > 0 else None

    metode = (forecast or {}).get("metode", "terhitung")
    asumsi = (forecast or {}).get("asumsi") or settings.get("asumsi_forecast", "cpi")
    eac, alasan = hitung_eac(metode, asumsi, (forecast or {}).get("etc"), bac, ev, ac, spi, cpi)

    nilai_add = sum(int(a["nilai"]) for a in addendums)
    kontrak = int(p.get("nilai_kontrak") or 0) + nilai_add
    profit = kontrak - eac if eac is not None else None
    margin = profit / kontrak * 100 if profit is not None and kontrak > 0 else None
    budget_margin = (kontrak - bac) / kontrak * 100 if kontrak > 0 and ada else None
    target = float(p.get("target_margin", settings.get("target_margin_default", 15.0)))

    fr = max([tgl(i.get("planned_finish") or p["tanggal_target"]) for i in items] or [tgl(p["tanggal_target"])])
    ff = max([tgl(i.get("forecast_finish") or i.get("planned_finish") or p["tanggal_target"]) for i in items]
             or [fr])
    if akt < 100 and today > fr and today > ff:
        ff = today
    semua_rec = [r for rs in recs_by_item.values() for r in rs]

    return {
        "id": p["id"], "kode": p["kode"], "nama": p["nama"], "klien": p.get("klien", ""),
        "lokasi": p.get("lokasi", ""), "project_manager": p.get("project_manager", ""),
        "status": p.get("status", "perencanaan"), "is_demo": bool(p.get("is_demo")),
        "nilai_kontrak_awal": int(p.get("nilai_kontrak") or 0), "nilai_addendum": nilai_add,
        "nilai_kontrak": kontrak, "bac": bac, "total_bobot": round(total_bobot, 2),
        "progres_plan": round(plan, 1), "progres_aktual": round(akt, 1),
        "deviasi_progres": round(akt - plan, 1),
        "status_progres": status_progres(round(akt - plan, 1), ada, settings),
        "ac": ac, "cost_absorption": _r1(ac / bac * 100) if ada else None, "sisa_anggaran": bac - ac,
        "ev": round(ev), "pv": round(pv),
        "spi": round(spi, 2) if spi is not None else None, "cpi": round(cpi, 2) if cpi is not None else None,
        "forecast_metode": metode, "forecast_asumsi": asumsi, "eac": eac, "forecast_alasan": alasan,
        "forecast_profit": profit, "forecast_margin": _r1(margin), "budget_margin": _r1(budget_margin),
        "target_margin": target, "status_laba": status_laba(margin, target),
        "finish_rencana": fr.isoformat(), "finish_forecast": ff.isoformat(),
        "keterlambatan_hari": max((ff - fr).days, 0),
        "last_progress": max((r["tanggal"] for r in semua_rec), default=None),
        "last_cost": max((t["tanggal"] for t in txns), default=None),
    }


def portofolio(rows: list[dict], settings: dict) -> dict:
    """Agregasi lintas proyek — progres terbobot BAC; forecast hanya dari proyek yang tersedia."""
    bac = sum(r["bac"] for r in rows)
    kontrak = sum(r["nilai_kontrak"] for r in rows)
    ac = sum(r["ac"] for r in rows)
    ev = sum(r["ev"] for r in rows)
    pv = sum(r["pv"] for r in rows)
    plan = sum(r["progres_plan"] * r["bac"] for r in rows) / bac if bac else 0.0
    akt = sum(r["progres_aktual"] * r["bac"] for r in rows) / bac if bac else 0.0
    dgn = [r for r in rows if r["eac"] is not None]
    kontrak_f = sum(r["nilai_kontrak"] for r in dgn)
    eac = sum(r["eac"] for r in dgn) if dgn else None
    profit = kontrak_f - eac if eac is not None else None
    margin = profit / kontrak_f * 100 if profit is not None and kontrak_f > 0 else None
    target = sum(r["target_margin"] * r["nilai_kontrak"] for r in rows) / kontrak if kontrak else None
    hitung = defaultdict(int)
    for r in rows:
        hitung[r["status_progres"]] += 1
    return {
        "total_proyek": len(rows), "progres_plan": round(plan, 1), "progres_aktual": round(akt, 1),
        "deviasi_progres": round(akt - plan, 1), "on_track": hitung["ON_TRACK"], "warning": hitung["WARNING"],
        "critical": hitung["CRITICAL"], "tanpa_data": hitung["BELUM_ADA_DATA"],
        "nilai_kontrak": kontrak, "bac": bac, "ac": ac,
        "cost_absorption": _r1(ac / bac * 100) if bac else None, "sisa_anggaran": bac - ac,
        "eac": eac, "forecast_tersedia": len(dgn), "kontrak_dengan_forecast": kontrak_f,
        "forecast_profit": profit, "forecast_margin": _r1(margin),
        "budget_margin": _r1((kontrak - bac) / kontrak * 100) if kontrak and bac else None,
        "target_margin": _r1(target), "status_laba": status_laba(margin, target or 0.0),
        "spi": round(ev / pv, 2) if pv > 0 else None,
        "cpi": round(ev / ac, 2) if ac > 0 and ev > 0 else None,
    }


def _akhir_bulan(d: date) -> date:
    return d.replace(day=monthrange(d.year, d.month)[1])


def periode_titik(mulai: date, selesai: date, granularitas: str) -> list[tuple[str, date]]:
    titik: list[tuple[str, date]] = []
    if granularitas == "minggu":
        t = mulai + timedelta(days=6)
        while len(titik) < 260:
            titik.append((t.isoformat(), t))
            if t >= selesai:
                break
            t += timedelta(days=7)
        return titik
    t = _akhir_bulan(mulai)
    while len(titik) < 120:
        titik.append((t.strftime("%Y-%m"), t))
        if t >= selesai:
            break
        t = _akhir_bulan(t + timedelta(days=1))
    return titik


def s_curve(bundles: list[dict], granularitas: str, dari: str | None, sampai: str | None,
            today: date) -> list[dict]:
    """bundles: [{project, items, recs_by_item, txns}] → kurva kumulatif rencana vs aktual."""
    semua_item = [(b["project"], i, b["recs_by_item"].get(i["id"], [])) for b in bundles for i in b["items"]]
    bac = sum(total_item(i) for _, i, _ in semua_item)
    if not bac:
        return []
    mulai = min(tgl(i.get("planned_start") or p["tanggal_mulai"]) for p, i, _ in semua_item)
    selesai = max(tgl(i.get("planned_finish") or p["tanggal_target"]) for p, i, _ in semua_item)
    selesai = max(selesai, min(today, selesai + timedelta(days=366)))
    if dari:
        mulai = max(mulai, tgl(f"{dari[:7]}-01"))
    if sampai:
        selesai = min(selesai, _akhir_bulan(tgl(f"{sampai[:7]}-01")))
    if selesai < mulai:
        return []
    txns = sorted((t for b in bundles for t in b["txns"]), key=lambda t: t["tanggal"])

    hasil = []
    sebelumnya = None
    for label, t in periode_titik(mulai, selesai, granularitas):
        plan = sum(total_item(i) * plan_item(i, p, t) for p, i, _ in semua_item) / bac
        awal_periode = (sebelumnya + timedelta(days=1)) if sebelumnya else mulai
        titik = {"periode": label, "plan": round(plan, 1), "pv": round(plan / 100 * bac),
                 "aktual": None, "ev": None, "ac": None}
        if awal_periode <= today:
            te = min(t, today)
            akt = sum(total_item(i) * aktual_item(rs, te) for _, i, rs in semua_item) / bac
            titik.update(aktual=round(akt, 1), ev=round(akt / 100 * bac),
                         ac=sum(int(x["jumlah"]) for x in txns if tgl(x["tanggal"]) <= te))
        hasil.append(titik)
        sebelumnya = t
    return hasil


def per_bulan(txns: list[dict], dari: str | None, sampai: str | None) -> list[dict]:
    agg: dict[str, int] = defaultdict(int)
    for t in txns:
        b = t["tanggal"][:7]
        if (dari and b < dari[:7]) or (sampai and b > sampai[:7]):
            continue
        agg[b] += int(t["jumlah"])
    return [{"bulan": b, "jumlah": v} for b, v in sorted(agg.items())]


def per_kategori(txns: list[dict], kategori: list[dict]) -> list[dict]:
    agg: dict[str, int] = defaultdict(int)
    for t in txns:
        agg[t.get("kategori", "")] += int(t["jumlah"])
    hasil = [{"kategori": k["kode"], "label": k["label"], "warna": k.get("warna", "#94A3B8"),
              "jumlah": agg.pop(k["kode"], 0)} for k in kategori if k.get("aktif", True) or agg.get(k["kode"])]
    hasil += [{"kategori": kode, "label": kode or "Tanpa kategori", "warna": "#94A3B8", "jumlah": v}
              for kode, v in agg.items()]
    return hasil
