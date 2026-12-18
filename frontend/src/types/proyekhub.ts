// Cermin manual dari model Pydantic di backend/models/proyekhub.py — ubah KEDUA sisi bersamaan.

export type StatusProyek = "perencanaan" | "berjalan" | "selesai";
export type StatusProgres = "ON_TRACK" | "WARNING" | "CRITICAL" | "BELUM_ADA_DATA";
export type StatusLaba = "PROFIT_HEALTHY" | "MARGIN_WARNING" | "LOSS_RISK";
export type Role = "admin" | "pengguna";
export type MetodeForecast = "manual" | "terhitung";
export type AsumsiForecast = "cpi" | "cpi_spi" | "rab";

export const STATUS_PROYEK: StatusProyek[] = ["perencanaan", "berjalan", "selesai"];
export const LABEL_STATUS: Record<StatusProyek, string> = {
  perencanaan: "Perencanaan",
  berjalan: "Berjalan",
  selesai: "Selesai",
};
export const LABEL_PROGRES: Record<StatusProgres, string> = {
  ON_TRACK: "On Track",
  WARNING: "Warning",
  CRITICAL: "Critical",
  BELUM_ADA_DATA: "Belum ada data",
};
export const LABEL_LABA: Record<StatusLaba, string> = {
  PROFIT_HEALTHY: "Profit Healthy",
  MARGIN_WARNING: "Margin Warning",
  LOSS_RISK: "Loss Risk",
};
export const LABEL_ASUMSI: Record<AsumsiForecast, string> = {
  cpi: "Sisa pekerjaan ÷ CPI (efisiensi biaya saat ini berlanjut)",
  cpi_spi: "Sisa pekerjaan ÷ (CPI × SPI) (efisiensi biaya & jadwal)",
  rab: "Sisa pekerjaan sesuai RAB (deviasi tidak berulang)",
};
export const SATUAN_PEKERJAAN = ["m", "m1", "m2", "m3", "unit", "set", "ls", "ttk", "pcs", "kg", "titik"];

export interface Project {
  id: string;
  kode: string;
  nama: string;
  klien: string;
  lokasi: string;
  sistem: string;
  project_manager: string;
  nilai_kontrak: number;
  target_margin: number;
  tanggal_mulai: string;
  tanggal_target: string;
  status: StatusProyek;
  is_demo: boolean;
  created_at: string;
}

export interface PayloadProyek {
  nama: string;
  klien: string;
  lokasi: string;
  sistem: string;
  project_manager: string;
  nilai_kontrak: number;
  target_margin: number;
  tanggal_mulai: string;
  tanggal_target: string;
  status: StatusProyek;
}

export interface RabGroup {
  id: string;
  project_id: string;
  kode: string;
  nama: string;
  urutan: number;
}

export interface RabSubgroup {
  id: string;
  project_id: string;
  group_id: string;
  kode: string;
  nama: string;
  urutan: number;
}

export interface RabItem {
  id: string;
  project_id: string;
  subgroup_id: string;
  kode: string;
  urutan: number;
  deskripsi: string;
  volume: number;
  satuan: string;
  harga_satuan: number;
  progres_aktual: number;
  planned_start: string | null;
  planned_finish: string | null;
  actual_start: string | null;
  forecast_finish: string | null;
  predecessors: string[];
  bobot: number;
  progres_plan: number;
  realisasi: number;
  total: number;
}

export interface RabSubgroupNode extends RabSubgroup {
  items: RabItem[];
  subtotal: number;
}

export interface RabGroupNode extends RabGroup {
  subgroups: RabSubgroupNode[];
  subtotal: number;
}

export interface RabTree {
  project_id: string;
  groups: RabGroupNode[];
  grand_total: number;
  total_bobot: number;
  progres_plan: number;
  progres_aktual: number;
}

export interface ProgressRecord {
  id: string;
  project_id: string;
  item_id: string;
  tanggal: string;
  progres: number;
  catatan: string;
  user_email: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  project_id: string;
  tanggal: string;
  kategori: string;
  deskripsi: string;
  jumlah: number;
  rab_item_id: string | null;
  no_bukti: string;
  created_by: string;
  created_at: string;
}

export interface KategoriTotal {
  kategori: string;
  label: string;
  warna: string;
  jumlah: number;
}

export interface TransactionList {
  items: Transaction[];
  per_kategori: KategoriTotal[];
  total: number;
}

export interface Forecast {
  id: string;
  project_id: string;
  metode: MetodeForecast;
  etc: number | null;
  asumsi: AsumsiForecast;
  catatan: string;
  user_email: string;
  created_at: string;
}

export interface Addendum {
  id: string;
  project_id: string;
  nomor: string;
  tanggal: string;
  uraian: string;
  nilai: number;
  user_email: string;
  created_at: string;
}

export interface ProjectMetrics {
  id: string;
  kode: string;
  nama: string;
  klien: string;
  lokasi: string;
  project_manager: string;
  status: StatusProyek;
  is_demo: boolean;
  nilai_kontrak_awal: number;
  nilai_addendum: number;
  nilai_kontrak: number;
  bac: number;
  total_bobot: number;
  progres_plan: number;
  progres_aktual: number;
  deviasi_progres: number;
  status_progres: StatusProgres;
  ac: number;
  cost_absorption: number | null;
  sisa_anggaran: number;
  ev: number;
  pv: number;
  spi: number | null;
  cpi: number | null;
  forecast_metode: MetodeForecast;
  forecast_asumsi: AsumsiForecast;
  eac: number | null;
  forecast_alasan: string;
  forecast_profit: number | null;
  forecast_margin: number | null;
  budget_margin: number | null;
  target_margin: number;
  status_laba: StatusLaba | null;
  finish_rencana: string;
  finish_forecast: string;
  keterlambatan_hari: number;
  last_progress: string | null;
  last_cost: string | null;
}

export interface SCurvePoint {
  periode: string;
  plan: number;
  aktual: number | null;
  pv: number;
  ev: number | null;
  ac: number | null;
}

export interface BulanTotal {
  bulan: string;
  jumlah: number;
}

export interface GroupSummary {
  id: string;
  kode: string;
  nama: string;
  total: number;
  bobot: number;
  realisasi: number;
  progres_plan: number;
  progres_aktual: number;
}

export interface ProjectSummary {
  project: Project;
  metrik: ProjectMetrics;
  groups: GroupSummary[];
  s_curve: SCurvePoint[];
  per_kategori: KategoriTotal[];
  per_bulan: BulanTotal[];
}

export interface Portofolio {
  total_proyek: number;
  progres_plan: number;
  progres_aktual: number;
  deviasi_progres: number;
  on_track: number;
  warning: number;
  critical: number;
  tanpa_data: number;
  nilai_kontrak: number;
  bac: number;
  ac: number;
  cost_absorption: number | null;
  sisa_anggaran: number;
  eac: number | null;
  forecast_tersedia: number;
  kontrak_dengan_forecast: number;
  forecast_profit: number | null;
  forecast_margin: number | null;
  budget_margin: number | null;
  target_margin: number | null;
  status_laba: StatusLaba | null;
  spi: number | null;
  cpi: number | null;
}

export interface FilterOpsi {
  lokasi: string[];
  project_manager: string[];
  proyek: { id: string; kode: string; nama: string }[];
}

export interface DashboardData {
  portofolio: Portofolio;
  projects: ProjectMetrics[];
  s_curve: SCurvePoint[];
  per_kategori: KategoriTotal[];
  per_bulan: BulanTotal[];
  opsi: FilterOpsi;
  tanggal_acuan: string;
}

export interface AppUser {
  id: string;
  email: string;
  nama: string;
  role: Role;
  aktif: boolean;
  terhubung: boolean;
  created_at: string;
}

export interface Me {
  email: string;
  nama: string;
  role: Role;
}

export interface CostCategory {
  id: string;
  kode: string;
  label: string;
  warna: string;
  aktif: boolean;
  urutan: number;
}

export interface Settings {
  batas_warning: number;
  batas_critical: number;
  asumsi_forecast: AsumsiForecast;
  target_margin_default: number;
}

export interface AuditLog {
  id: string;
  waktu: string;
  user_email: string;
  aksi: string;
  entitas: string;
  entitas_id: string;
  project_id: string | null;
  keterangan: string;
  sebelum: Record<string, unknown> | null;
  sesudah: Record<string, unknown> | null;
}
