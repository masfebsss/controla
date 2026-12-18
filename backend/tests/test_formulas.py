"""Uji otomatis formula ProyekHub — fungsi murni, data uji sintetis (tanpa database)."""

from datetime import date

from lib import metrics as M

S = {"batas_warning": 0.0, "batas_critical": -5.0, "asumsi_forecast": "cpi", "target_margin_default": 15.0}
P = {"id": "p", "kode": "T-1", "nama": "Uji", "nilai_kontrak": 1_000_000, "target_margin": 15.0,
     "tanggal_mulai": "2026-01-01", "tanggal_target": "2026-12-31", "status": "berjalan"}


def _item(id_, vol, harga, akt, s="2026-01-01", f="2026-12-31"):
    return {"id": id_, "volume": vol, "harga_satuan": harga, "progres_aktual": akt,
            "planned_start": s, "planned_finish": f}


def test_bobot_dan_progres_terbobot_bukan_rata_rata():
    items = [_item("a", 1, 600_000, 100), _item("b", 1, 200_000, 0)]
    m = M.metrik_proyek(P, items, [], {}, None, [], S, date(2026, 7, 1))
    assert m["bac"] == 800_000
    assert m["total_bobot"] == 100.0
    assert m["progres_aktual"] == 75.0  # 600/800 × 100 — rata-rata biasa akan 50


def test_progres_rencana_berbasis_waktu():
    i = _item("a", 1, 100, 0, "2026-01-01", "2026-01-11")
    assert M.plan_item(i, P, date(2025, 12, 31)) == 0
    assert M.plan_item(i, P, date(2026, 1, 6)) == 50
    assert M.plan_item(i, P, date(2026, 2, 1)) == 100


def test_aktual_dari_record_terakhir_sebelum_tanggal():
    recs = [{"tanggal": "2026-02-01", "progres": 10}, {"tanggal": "2026-03-01", "progres": 40}]
    assert M.aktual_item(recs, date(2026, 1, 15)) == 0
    assert M.aktual_item(recs, date(2026, 2, 15)) == 10
    assert M.aktual_item(recs, date(2026, 3, 1)) == 40


def test_status_progres_threshold():
    assert M.status_progres(0.0, True, S) == "ON_TRACK"
    assert M.status_progres(-5.0, True, S) == "WARNING"
    assert M.status_progres(-5.1, True, S) == "CRITICAL"
    assert M.status_progres(-3, False, S) == "BELUM_ADA_DATA"
    assert M.status_progres(-3, True, {**S, "batas_warning": -4.0}) == "ON_TRACK"


def test_eac_semua_metode():
    # BAC 1000, EV 400, AC 500 → CPI 0.8; PV 500 → SPI 0.8
    assert M.hitung_eac("manual", "cpi", 700, 1000, 400, 500, 0.8, 0.8) == (1200, "")
    assert M.hitung_eac("terhitung", "rab", None, 1000, 400, 500, 0.8, 0.8) == (1100, "")
    assert M.hitung_eac("terhitung", "cpi", None, 1000, 400, 500, 0.8, 0.8) == (1250, "")
    assert M.hitung_eac("terhitung", "cpi_spi", None, 1000, 400, 500, 0.8, 0.8) == (1437, "")  # 1437,5 → rupiah


def test_forecast_tidak_tersedia_bila_data_kurang():
    eac, alasan = M.hitung_eac("terhitung", "cpi", None, 1000, 0, 0, None, None)
    assert eac is None and alasan
    assert M.hitung_eac("terhitung", "cpi", None, 0, 0, 0, None, None)[0] is None
    assert M.hitung_eac("manual", "cpi", None, 1000, 0, 0, None, None)[0] is None


def test_laba_memakai_eac_dan_addendum():
    items = [_item("a", 1, 800_000, 50)]
    txns = [{"tanggal": "2026-06-01", "jumlah": 500_000, "kategori": "material"}]
    add = [{"nilai": 200_000}]
    m = M.metrik_proyek(P, items, txns, {}, {"metode": "manual", "etc": 450_000}, add, S, date(2026, 7, 1))
    assert m["nilai_kontrak"] == 1_200_000
    assert m["eac"] == 950_000
    assert m["forecast_profit"] == 250_000  # bukan kontrak − RAB (400.000)
    assert m["forecast_margin"] == 20.8
    assert m["budget_margin"] == 33.3
    assert m["status_laba"] == "PROFIT_HEALTHY"
    assert m["cost_absorption"] == 62.5
    assert m["sisa_anggaran"] == 300_000
    assert m["cpi"] == 0.8  # EV 400.000 / AC 500.000


def test_status_laba():
    assert M.status_laba(None, 15) is None
    assert M.status_laba(-0.1, 15) == "LOSS_RISK"
    assert M.status_laba(10, 15) == "MARGIN_WARNING"
    assert M.status_laba(15, 15) == "PROFIT_HEALTHY"


def test_spi_cpi_hanya_bila_dasar_tersedia():
    m = M.metrik_proyek(P, [_item("a", 1, 100, 0)], [], {}, None, [], S, date(2025, 12, 1))
    assert m["spi"] is None and m["cpi"] is None  # PV = 0, AC = 0


def test_portofolio_terbobot_dan_forecast_parsial():
    a = {"bac": 300, "nilai_kontrak": 400, "ac": 100, "ev": 150, "pv": 150, "progres_plan": 50,
         "progres_aktual": 50, "eac": 300, "target_margin": 15, "status_progres": "ON_TRACK"}
    b = {"bac": 100, "nilai_kontrak": 100, "ac": 0, "ev": 0, "pv": 10, "progres_plan": 10,
         "progres_aktual": 0, "eac": None, "target_margin": 15, "status_progres": "CRITICAL"}
    p = M.portofolio([a, b], S)
    assert p["progres_plan"] == 40.0 and p["progres_aktual"] == 37.5
    assert p["forecast_tersedia"] == 1 and p["eac"] == 300 and p["forecast_profit"] == 100
    assert p["critical"] == 1 and p["on_track"] == 1


def test_s_curve_kumulatif_dan_berhenti_di_hari_ini():
    b = {"project": P, "items": [_item("a", 1, 1000, 50)],
         "recs_by_item": {"a": [{"tanggal": "2026-03-15", "progres": 50}]},
         "txns": [{"tanggal": "2026-02-10", "jumlah": 300}]}
    kurva = M.s_curve([b], "bulan", None, None, date(2026, 4, 10))
    assert kurva[0]["periode"] == "2026-01" and kurva[-1]["periode"] == "2026-12"
    assert kurva[-1]["plan"] == 100
    maret = next(k for k in kurva if k["periode"] == "2026-03")
    assert maret["aktual"] == 50 and maret["ac"] == 300
    assert next(k for k in kurva if k["periode"] == "2026-05")["aktual"] is None
    planned = [k["plan"] for k in kurva]
    assert planned == sorted(planned)
