# ProyekHub — SPEC

Hybrid Project Control & Executive Cockpit untuk kontraktor instalasi MEP (proyek rumah sakit).
UI Bahasa Indonesia penuh, tema kokpit gelap (Plus Jakarta Sans + JetBrains Mono untuk angka).

## Cakupan MVP
- **Dashboard Eksekutif** (`/`): KPI nilai kontrak, total RAB, realisasi, proyeksi laba kotor + margin;
  grafik RAB vs Realisasi per proyek; donat realisasi per kategori; tabel portofolio (deviasi + progres); panduan 6 langkah.
- **Proyek** (`/projects`): daftar + filter status (perencanaan/berjalan/selesai), buat proyek (kode PH-<tahun>-<urut> otomatis).
- **Detail Proyek** (`/projects/:id`): tab Ringkasan Eksekutif, RAB (builder hierarkis), Biaya Aktual (ledger baca-saja); ubah/hapus proyek (hapus dua klik).
- **RAB**: Grup (kode A, B, …) → Sub-grup (A.1, …) → Item (deskripsi, volume, satuan, harga satuan, progres rencana/aktual). Total = volume × harga, dihitung ulang server-side.

## Rumus
- Total RAB = Σ volume × harga_satuan; Realisasi = Σ transaksi; Deviasi = RAB − Realisasi.
- Proyeksi Laba Kotor = Nilai Kontrak − Total RAB; Margin = laba / kontrak × 100.
- Progres terbobot = Σ(total item × progres) / Σ total item.

## Data model (Mongo, id = uuid4 string)
projects, rab_groups(project_id), rab_subgroups(group_id, project_id), rab_items(subgroup_id, project_id),
transactions(project_id, kategori ∈ material|tenaga_kerja|alat_subkon|operasional, rab_item_id?), materials(project_id) — materials hanya seed (belum ada UI).

## API (semua di /api, semua butuh sesi Clerk kecuali /api/clerk/config)
GET /dashboard · GET/POST /projects · GET/PATCH/DELETE /projects/{id} · GET /projects/{id}/summary ·
GET /projects/{id}/rab · POST /projects/{id}/rab/groups · PATCH/DELETE /rab/groups/{id} ·
POST /rab/groups/{id}/subgroups · PATCH/DELETE /rab/subgroups/{id} · POST /rab/subgroups/{id}/items ·
PATCH/DELETE /rab/items/{id} · GET /projects/{id}/transactions

## Auth
Clerk terkelola Emergent (email+password & Google), 1 jenis akun tanpa peran — setiap pengguna yang masuk melihat semua data (perusahaan tunggal).
Pengguna tanpa sesi diarahkan ke /sign-in. Tidak ada admin.

## Seed (backend/seed.py, idempoten — skip jika projects tidak kosong)
4 proyek: PH-2026-001 RSUD Graha Medika (HVAC & Gas Medis, berjalan, kontrak 7,95 M),
PH-2026-002 RS Hermina Tower 8 (Genset & Trafo, berjalan, 3,95 M), PH-2026-003 RSUP Siloam Cikarang (Plumbing & IPAL, perencanaan, 2,25 M),
PH-2025-014 RS Ibu & Anak Permata (Fire & Nurse Call, selesai, 2,25 M, realisasi melampaui RAB → deviasi negatif).
Dashboard: total kontrak Rp 16,4 M, RAB Rp 13,84 M, realisasi Rp 7,83 M, laba Rp 2,56 M (15,6%).

## Belum dibangun (langkah berikutnya)
Pencatatan transaksi biaya baru, UI alokasi bahan, survei progres terpisah, ekspor PDF/Excel.
