"""Model Pydantic v2 untuk ProyekHub.

Cermin manual (interface TS) ada di frontend/src/types/proyekhub.ts — ubah
KEDUANYA dalam satu batch. Nilai uang disimpan sebagai rupiah bulat (int).
"""

from datetime import date, datetime, timezone
from uuid import uuid4

from pydantic import BaseModel, Field, computed_field, field_validator, model_validator

STATUS_PROYEK = ("perencanaan", "berjalan", "selesai")
ROLES = ("admin", "pengguna")
METODE_FORECAST = ("manual", "terhitung")
ASUMSI_FORECAST = ("cpi", "cpi_spi", "rab")


def id_baru() -> str:
    return str(uuid4())


def waktu_kini() -> datetime:
    return datetime.now(timezone.utc)


def _cek_tanggal(v: str | None) -> str | None:
    if v in (None, ""):
        return None
    try:
        date.fromisoformat(v[:10])
    except ValueError as e:
        raise ValueError("format tanggal harus YYYY-MM-DD") from e
    return v[:10]


def _cek_status(v: str | None) -> str | None:
    if v is not None and v not in STATUS_PROYEK:
        raise ValueError(f"status harus salah satu dari: {', '.join(STATUS_PROYEK)}")
    return v


# --- Proyek ------------------------------------------------------------------


class Project(BaseModel):
    id: str = Field(default_factory=id_baru)
    kode: str
    nama: str
    klien: str = ""
    lokasi: str = ""
    sistem: str = ""
    project_manager: str = ""
    nilai_kontrak: int = 0
    target_margin: float = 15.0
    tanggal_mulai: str
    tanggal_target: str
    status: str = "perencanaan"
    is_demo: bool = False
    created_at: datetime = Field(default_factory=waktu_kini)


class ProjectCreate(BaseModel):
    kode: str = ""
    nama: str = Field(min_length=1)
    klien: str = ""
    lokasi: str = ""
    sistem: str = ""
    project_manager: str = ""
    nilai_kontrak: int = Field(default=0, ge=0)
    target_margin: float = Field(default=15.0, ge=-100, le=100)
    tanggal_mulai: str
    tanggal_target: str
    status: str = "perencanaan"

    _s = field_validator("status")(classmethod(lambda cls, v: _cek_status(v)))

    @field_validator("tanggal_mulai", "tanggal_target")
    @classmethod
    def tgl(cls, v: str) -> str:
        r = _cek_tanggal(v)
        if r is None:
            raise ValueError("tanggal wajib diisi")
        return r

    @model_validator(mode="after")
    def urutan(self):
        if self.tanggal_target < self.tanggal_mulai:
            raise ValueError("target selesai tidak boleh sebelum tanggal mulai")
        return self


class ProjectUpdate(BaseModel):
    nama: str | None = Field(default=None, min_length=1)
    klien: str | None = None
    lokasi: str | None = None
    sistem: str | None = None
    project_manager: str | None = None
    nilai_kontrak: int | None = Field(default=None, ge=0)
    target_margin: float | None = Field(default=None, ge=-100, le=100)
    tanggal_mulai: str | None = None
    tanggal_target: str | None = None
    status: str | None = None

    _s = field_validator("status")(classmethod(lambda cls, v: _cek_status(v)))
    _t = field_validator("tanggal_mulai", "tanggal_target")(classmethod(lambda cls, v: _cek_tanggal(v)))


# --- RAB / BOQ ---------------------------------------------------------------


class RabGroup(BaseModel):
    id: str = Field(default_factory=id_baru)
    project_id: str
    kode: str
    nama: str
    urutan: int


class RabGroupCreate(BaseModel):
    nama: str = Field(min_length=1)
    kode: str = ""


class RabGroupUpdate(BaseModel):
    nama: str | None = Field(default=None, min_length=1)
    kode: str | None = None


class RabSubgroup(BaseModel):
    id: str = Field(default_factory=id_baru)
    project_id: str
    group_id: str
    kode: str
    nama: str
    urutan: int


class RabSubgroupCreate(BaseModel):
    nama: str = Field(min_length=1)
    kode: str = ""


class RabSubgroupUpdate(BaseModel):
    nama: str | None = Field(default=None, min_length=1)
    kode: str | None = None


class _JadwalItem(BaseModel):
    planned_start: str | None = None
    planned_finish: str | None = None
    actual_start: str | None = None
    forecast_finish: str | None = None
    predecessors: list[str] | None = None

    _t = field_validator("planned_start", "planned_finish", "actual_start", "forecast_finish")(
        classmethod(lambda cls, v: _cek_tanggal(v))
    )

    @model_validator(mode="after")
    def urutan(self):
        if self.planned_start and self.planned_finish and self.planned_finish < self.planned_start:
            raise ValueError("tanggal selesai rencana tidak boleh sebelum tanggal mulai")
        return self


class RabItemCreate(_JadwalItem):
    deskripsi: str = Field(min_length=1)
    volume: float = Field(default=0, ge=0)
    satuan: str = "unit"
    harga_satuan: int = Field(default=0, ge=0)


class RabItemUpdate(_JadwalItem):
    deskripsi: str | None = Field(default=None, min_length=1)
    volume: float | None = Field(default=None, ge=0)
    satuan: str | None = None
    harga_satuan: int | None = Field(default=None, ge=0)


class RabItem(BaseModel):
    """Item BOQ sekaligus aktivitas jadwal. progres_aktual = record progres terakhir."""

    id: str
    project_id: str
    subgroup_id: str
    kode: str = ""
    urutan: int
    deskripsi: str
    volume: float = 0
    satuan: str = "unit"
    harga_satuan: int = 0
    progres_aktual: float = 0
    planned_start: str | None = None
    planned_finish: str | None = None
    actual_start: str | None = None
    forecast_finish: str | None = None
    predecessors: list[str] = Field(default_factory=list)
    # diturunkan saat dibaca (bukan disimpan)
    bobot: float = 0
    progres_plan: float = 0
    realisasi: int = 0

    @computed_field
    @property
    def total(self) -> int:
        return round(self.volume * self.harga_satuan)


class RabSubgroupNode(RabSubgroup):
    items: list[RabItem] = Field(default_factory=list)
    subtotal: int = 0


class RabGroupNode(RabGroup):
    subgroups: list[RabSubgroupNode] = Field(default_factory=list)
    subtotal: int = 0


class RabTree(BaseModel):
    project_id: str
    groups: list[RabGroupNode] = Field(default_factory=list)
    grand_total: int = 0
    total_bobot: float = 0
    progres_plan: float = 0
    progres_aktual: float = 0


# --- Progres -----------------------------------------------------------------


class ProgressCreate(BaseModel):
    tanggal: str
    progres: float = Field(ge=0, le=100)
    catatan: str = ""

    _t = field_validator("tanggal")(classmethod(lambda cls, v: _cek_tanggal(v)))


class ProgressRecord(BaseModel):
    id: str
    project_id: str
    item_id: str
    tanggal: str
    progres: float
    catatan: str = ""
    user_email: str = ""
    created_at: datetime


# --- Biaya aktual ------------------------------------------------------------


class TransactionCreate(BaseModel):
    tanggal: str
    kategori: str
    deskripsi: str = Field(min_length=1)
    jumlah: int = Field(gt=0)
    rab_item_id: str | None = None
    no_bukti: str = ""

    _t = field_validator("tanggal")(classmethod(lambda cls, v: _cek_tanggal(v)))


class TransactionUpdate(BaseModel):
    tanggal: str | None = None
    kategori: str | None = None
    deskripsi: str | None = Field(default=None, min_length=1)
    jumlah: int | None = Field(default=None, gt=0)
    rab_item_id: str | None = None
    no_bukti: str | None = None

    _t = field_validator("tanggal")(classmethod(lambda cls, v: _cek_tanggal(v)))


class Transaction(BaseModel):
    id: str
    project_id: str
    tanggal: str
    kategori: str
    deskripsi: str
    jumlah: int
    rab_item_id: str | None = None
    no_bukti: str = ""
    created_by: str = ""
    created_at: datetime


class KategoriTotal(BaseModel):
    kategori: str
    label: str
    warna: str = "#94A3B8"
    jumlah: int


class TransactionList(BaseModel):
    items: list[Transaction] = Field(default_factory=list)
    per_kategori: list[KategoriTotal] = Field(default_factory=list)
    total: int = 0


# --- Forecast & addendum -----------------------------------------------------


class ForecastCreate(BaseModel):
    metode: str
    etc: int | None = Field(default=None, ge=0)  # biaya sisa (manual)
    asumsi: str = "cpi"  # terhitung
    catatan: str = ""

    @model_validator(mode="after")
    def cek(self):
        if self.metode not in METODE_FORECAST:
            raise ValueError("metode harus manual atau terhitung")
        if self.asumsi not in ASUMSI_FORECAST:
            raise ValueError("asumsi harus cpi, cpi_spi, atau rab")
        if self.metode == "manual" and self.etc is None:
            raise ValueError("forecast manual membutuhkan estimasi biaya sisa (etc)")
        return self


class Forecast(BaseModel):
    id: str
    project_id: str
    metode: str
    etc: int | None = None
    asumsi: str = "cpi"
    catatan: str = ""
    user_email: str = ""
    created_at: datetime


class AddendumCreate(BaseModel):
    nomor: str = Field(min_length=1)
    tanggal: str
    uraian: str = ""
    nilai: int  # perubahan nilai kontrak (boleh negatif)

    _t = field_validator("tanggal")(classmethod(lambda cls, v: _cek_tanggal(v)))


class Addendum(BaseModel):
    id: str
    project_id: str
    nomor: str
    tanggal: str
    uraian: str = ""
    nilai: int
    user_email: str = ""
    created_at: datetime


# --- Metrik (respons ringkasan & dashboard) ---------------------------------


class ProjectMetrics(BaseModel):
    id: str
    kode: str
    nama: str
    klien: str = ""
    lokasi: str = ""
    project_manager: str = ""
    status: str
    is_demo: bool = False
    nilai_kontrak_awal: int = 0
    nilai_addendum: int = 0
    nilai_kontrak: int = 0
    bac: int = 0
    total_bobot: float = 0
    progres_plan: float = 0
    progres_aktual: float = 0
    deviasi_progres: float = 0
    status_progres: str = "BELUM_ADA_DATA"
    ac: int = 0
    cost_absorption: float | None = None
    sisa_anggaran: int = 0
    ev: int = 0
    pv: int = 0
    spi: float | None = None
    cpi: float | None = None
    forecast_metode: str = "terhitung"
    forecast_asumsi: str = "cpi"
    eac: int | None = None
    forecast_alasan: str = ""
    forecast_profit: int | None = None
    forecast_margin: float | None = None
    budget_margin: float | None = None
    target_margin: float = 15.0
    status_laba: str | None = None
    finish_rencana: str = ""
    finish_forecast: str = ""
    keterlambatan_hari: int = 0
    last_progress: str | None = None
    last_cost: str | None = None


class SCurvePoint(BaseModel):
    periode: str
    plan: float
    aktual: float | None = None
    pv: int = 0
    ev: int | None = None
    ac: int | None = None


class BulanTotal(BaseModel):
    bulan: str
    jumlah: int


class GroupSummary(BaseModel):
    id: str
    kode: str
    nama: str
    total: int = 0
    bobot: float = 0
    realisasi: int = 0
    progres_plan: float = 0
    progres_aktual: float = 0


class ProjectSummary(BaseModel):
    project: Project
    metrik: ProjectMetrics
    groups: list[GroupSummary] = Field(default_factory=list)
    s_curve: list[SCurvePoint] = Field(default_factory=list)
    per_kategori: list[KategoriTotal] = Field(default_factory=list)
    per_bulan: list[BulanTotal] = Field(default_factory=list)


class Portofolio(BaseModel):
    total_proyek: int = 0
    progres_plan: float = 0
    progres_aktual: float = 0
    deviasi_progres: float = 0
    on_track: int = 0
    warning: int = 0
    critical: int = 0
    tanpa_data: int = 0
    nilai_kontrak: int = 0
    bac: int = 0
    ac: int = 0
    cost_absorption: float | None = None
    sisa_anggaran: int = 0
    eac: int | None = None
    forecast_tersedia: int = 0
    kontrak_dengan_forecast: int = 0
    forecast_profit: int | None = None
    forecast_margin: float | None = None
    budget_margin: float | None = None
    target_margin: float | None = None
    status_laba: str | None = None
    spi: float | None = None
    cpi: float | None = None


class FilterOpsi(BaseModel):
    lokasi: list[str] = Field(default_factory=list)
    project_manager: list[str] = Field(default_factory=list)
    proyek: list[dict] = Field(default_factory=list)


class DashboardData(BaseModel):
    portofolio: Portofolio
    projects: list[ProjectMetrics] = Field(default_factory=list)
    s_curve: list[SCurvePoint] = Field(default_factory=list)
    per_kategori: list[KategoriTotal] = Field(default_factory=list)
    per_bulan: list[BulanTotal] = Field(default_factory=list)
    opsi: FilterOpsi
    tanggal_acuan: str


# --- Admin -------------------------------------------------------------------


class AppUser(BaseModel):
    id: str
    email: str
    nama: str = ""
    role: str
    aktif: bool = True
    terhubung: bool = False
    created_at: datetime


class UserInvite(BaseModel):
    email: str = Field(min_length=3)
    nama: str = ""
    role: str = "pengguna"

    @field_validator("role")
    @classmethod
    def r(cls, v: str) -> str:
        if v not in ROLES:
            raise ValueError("role harus admin atau pengguna")
        return v

    @field_validator("email")
    @classmethod
    def e(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v:
            raise ValueError("email tidak valid")
        return v


class UserUpdate(BaseModel):
    nama: str | None = None
    role: str | None = None
    aktif: bool | None = None

    @field_validator("role")
    @classmethod
    def r(cls, v: str | None) -> str | None:
        if v is not None and v not in ROLES:
            raise ValueError("role harus admin atau pengguna")
        return v


class Me(BaseModel):
    email: str
    nama: str = ""
    role: str


class CostCategory(BaseModel):
    id: str
    kode: str
    label: str
    warna: str = "#94A3B8"
    aktif: bool = True
    urutan: int = 0


class CostCategoryCreate(BaseModel):
    label: str = Field(min_length=1)
    warna: str = "#94A3B8"


class CostCategoryUpdate(BaseModel):
    label: str | None = Field(default=None, min_length=1)
    warna: str | None = None
    aktif: bool | None = None


class Settings(BaseModel):
    batas_warning: float = 0.0  # deviasi < ini → WARNING
    batas_critical: float = -5.0  # deviasi < ini → CRITICAL
    asumsi_forecast: str = "cpi"
    target_margin_default: float = 15.0

    @model_validator(mode="after")
    def cek(self):
        if self.batas_critical > self.batas_warning:
            raise ValueError("batas critical harus lebih kecil atau sama dengan batas warning")
        if self.asumsi_forecast not in ASUMSI_FORECAST:
            raise ValueError("asumsi harus cpi, cpi_spi, atau rab")
        return self


class AuditLog(BaseModel):
    id: str
    waktu: datetime
    user_email: str = ""
    aksi: str
    entitas: str
    entitas_id: str = ""
    project_id: str | None = None
    keterangan: str = ""
    sebelum: dict | None = None
    sesudah: dict | None = None
