# ProyekHub — Laporan Sprint 1: Audit & Foundation

Tanggal audit: Des 2026 · Basis: source code + database preview (bukan asumsi).

## 1. Kondisi aktual

### Stack
FastAPI + MongoDB (motor) · React 19 + Vite + Tailwind v4 + shadcn/ui + TanStack Query + Recharts ·
Login Clerk (email/sandi + Google). Teknologi utama dipertahankan; tidak ada alasan teknis untuk mengganti.

### Fitur yang sudah berjalan (teruji end-to-end)
| Fitur | Status |
|---|---|
| Daftar/buat/ubah/hapus proyek, filter status | Berjalan |
| RAB hierarkis Grup → Sub-grup → Item, total = volume × harga (server) | Berjalan |
| Progres rencana/aktual per item (satu angka terkini), progres proyek terbobot nilai | Berjalan |
| Dashboard: KPI, RAB vs realisasi per proyek, donat kategori, tabel portofolio | Berjalan |
| Ledger biaya aktual | **Baca saja** — belum ada input |
| Login + proteksi semua API (401 tanpa sesi) | Berjalan |

### Database (preview)
| Koleksi | Dok | Catatan |
|---|---|---|
| projects | 4 | tanpa PM, target margin, kontrak addendum |
| rab_groups / rab_subgroups / rab_items | 9 / 12 / 26 | item tanpa kode tetap, tanpa histori |
| transactions | 27 | 10 tidak terhubung ke item RAB; nominal float/int |
| materials | 8 | tanpa UI |

**Semua data di preview adalah data DEMO dari seed.py.** seed.py tidak berjalan otomatis, jadi
database produksi hanya berisi data yang dimasukkan pengguna sendiri — data itu tidak akan disentuh.

## 2. Kekurangan terhadap instruksi (gap)

| # | Temuan | Dampak | Bagian instruksi |
|---|---|---|---|
| G1 | Proyeksi laba = Kontrak − RAB | **Salah secara bisnis**: belum memakai Forecast Cost at Completion | §5C |
| G2 | Progres item hanya angka terakhir, tanpa histori | S-Curve aktual tidak bisa dibuat; tidak ada audit progres | §5A, §10.4 |
| G3 | Progres rencana statis, tidak berbasis waktu | S-Curve rencana & Planned Value (SPI) tidak bisa dihitung | §5A, §9 |
| G4 | Tidak ada jadwal/aktivitas/dependency/Gantt | Schedule Control belum ada | §9 |
| G5 | Tidak ada forecast (manual/terhitung) | EAC, laba realistis, alert forecast belum ada | §5B |
| G6 | Biaya aktual tidak bisa diinput; 10/27 tanpa item | Cost control item-level tidak lengkap | §5B, §8 |
| G7 | Kategori biaya di-hardcode | Admin tidak bisa mengelola | §5B |
| G8 | Tidak ada role; **siapa pun yang mendaftar melihat semua data** | Risiko keamanan & isolasi data | §10.8–9 |
| G9 | Tidak ada audit log; hapus = hapus permanen | Perubahan tidak tertelusur | §8, §10.10 |
| G10 | Tidak ada addendum, dokumen, histori | — | §8, §10 |
| G11 | Tidak ada alert, threshold, laporan, ekspor | — | §7, §11 |
| G12 | Nominal disimpan float | Risiko pembulatan | §10.3 |
| G13 | mongod preview standalone (tanpa replica set) | Transaksi multi-dokumen tidak tersedia di preview | §10.6 |
| G14 | Sisa file template tak terpakai (pages/Home.tsx) | Kebersihan kode | — |

## 3. Rencana model data (migration aditif — tidak menghapus/membuat ulang)

- `projects` + `project_manager`, `target_margin` (%), `nilai_kontrak_addendum`, `deleted_at` (soft delete).
- `rab_items` + `kode` tetap, `planned_start`, `planned_finish` (untuk distribusi rencana per periode).
- **Baru** `progress_records` (item_id, tanggal, progres_aktual, oleh) — progres item = record terakhir;
  migration membuat 1 record awal dari nilai item yang ada.
- **Baru** `schedule_activities` (start/finish rencana, actual start, forecast finish, predecessor[]).
- **Baru** `forecasts` (project_id, metode manual|terhitung, ETC, tanggal, oleh) — histori, terbaru dipakai.
- **Baru** `cost_categories` (dikelola admin; migration menyalin 4 kategori lama — transaksi lama tetap valid).
- **Baru** `addendums` (project_id, nilai, item terdampak, disetujui).
- **Baru** `documents` (memakai penyimpanan file), `audit_logs` (siapa, apa, sebelum→sesudah, kapan), `settings` (threshold).
- `users` + `role` (membership per proyek untuk isolasi data).
- Nominal: dibulatkan rupiah integer di API + Decimal di perhitungan (tidak ada nilai pecahan sen).

## 4. Formula yang akan dipakai

- Bobot item = Total item / Total RAB proyek (Σ bobot = 100%, divalidasi).
- Progres terbobot aktual/rencana = Σ(bobot × progres item).
- Deviasi progres = Aktual − Rencana → ON TRACK ≥ 0 · WARNING −5..<0 · CRITICAL < −5 (bisa diatur admin).
- Cost Absorption = AC / RAB × 100%. Sisa anggaran = RAB − AC.
- EV = progres aktual × BAC(RAB); PV = progres rencana per tanggal × BAC.
- CPI = EV / AC; SPI = EV / PV — **hanya tampil bila EV, PV, AC tersedia**.
- EAC terhitung = AC + (BAC − EV) / CPI (asumsi bisa diatur: CPI, atau CPI×SPI, atau sisa sesuai RAB).
- EAC manual = AC + ETC yang diinput.
- Forecast Gross Profit = Kontrak (+addendum) − EAC; Margin = Profit / Kontrak.
  HEALTHY ≥ target · WARNING 0..<target · LOSS RISK < 0.
- Tanpa data yang cukup (mis. AC = 0 atau progres = 0) → "Forecast belum tersedia".

## 5. Urutan sprint

Sprint 2 Dashboard → 3 Project Control → 4 Financial Control → 5 Alert & Reporting → 6 Testing & Hardening,
masing-masing dengan laporan (fitur, file, migration, formula, hasil uji, bug, sisa pekerjaan).
Catatan: G1, G2, G5, G8 adalah fondasi dan perlu dikerjakan di awal Sprint 2 agar KPI dashboard tidak menyesatkan.
