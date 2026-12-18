import type { ReactNode } from "react";
import { Coins, Gauge, TrendingUp } from "lucide-react";

import { bertanda, persen, rasio, rupiahPendek } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ChipLaba, ChipProgres, warnaDeviasi } from "@/components/shared/Bits";
import type { Portofolio, ProjectMetrics, StatusLaba, StatusProgres } from "@/types/proyekhub";

/** Bentuk seragam untuk 3 kelompok KPI — dipakai dashboard (portofolio) & detail proyek. */
export interface KpiData {
  plan: number;
  aktual: number;
  deviasi: number;
  statusProgres?: StatusProgres;
  hitung?: { on: number; warn: number; crit: number; kosong: number; total: number };
  kontrak: number;
  bac: number;
  ac: number;
  absorption: number | null;
  sisa: number;
  eac: number | null;
  eacKet: string;
  profit: number | null;
  margin: number | null;
  budgetMargin: number | null;
  target: number | null;
  statusLaba: StatusLaba | null;
  spi: number | null;
  cpi: number | null;
}

export const dariPortofolio = (p: Portofolio): KpiData => ({
  plan: p.progres_plan, aktual: p.progres_aktual, deviasi: p.deviasi_progres,
  hitung: { on: p.on_track, warn: p.warning, crit: p.critical, kosong: p.tanpa_data, total: p.total_proyek },
  kontrak: p.nilai_kontrak, bac: p.bac, ac: p.ac, absorption: p.cost_absorption, sisa: p.sisa_anggaran,
  eac: p.eac, profit: p.forecast_profit, margin: p.forecast_margin, budgetMargin: p.budget_margin,
  eacKet: p.eac == null ? "Forecast belum tersedia" : p.forecast_tersedia < p.total_proyek
    ? `Dari ${p.forecast_tersedia} dari ${p.total_proyek} proyek yang forecast-nya tersedia` : "Semua proyek",
  target: p.target_margin, statusLaba: p.status_laba, spi: p.spi, cpi: p.cpi,
});

export const dariProyek = (m: ProjectMetrics): KpiData => ({
  plan: m.progres_plan, aktual: m.progres_aktual, deviasi: m.deviasi_progres, statusProgres: m.status_progres,
  kontrak: m.nilai_kontrak, bac: m.bac, ac: m.ac, absorption: m.cost_absorption, sisa: m.sisa_anggaran,
  eac: m.eac, eacKet: m.eac == null ? m.forecast_alasan : m.forecast_metode === "manual" ? "Forecast manual (AC + ETC)" : `Forecast terhitung (${m.forecast_asumsi.toUpperCase()})`,
  profit: m.forecast_profit, margin: m.forecast_margin, budgetMargin: m.budget_margin, target: m.target_margin,
  statusLaba: m.status_laba, spi: m.spi, cpi: m.cpi,
});

function Ring({ nilai, warna }: { nilai: number; warna: string }) {
  const r = 34, c = 2 * Math.PI * r, v = Math.min(100, Math.max(0, nilai));
  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 84 84" className="size-24 -rotate-90">
        <circle cx="42" cy="42" r={r} stroke="rgba(255,255,255,0.08)" strokeWidth="8" fill="none" />
        <circle cx="42" cy="42" r={r} stroke={warna} strokeWidth="8" fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: "stroke-dashoffset 600ms ease-out" }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-base font-bold tabular-nums">{persen(nilai)}</span>
    </div>
  );
}

function Grup({ no, judul, tone, ikon, children, testid }: { no: number; judul: string; tone: string; ikon: ReactNode; children: ReactNode; testid: string }) {
  return (
    <section data-testid={testid} className={cn("overflow-hidden rounded-xl border bg-card", tone)}>
      <header className="flex items-center gap-2.5 border-b border-white/8 px-4 py-2.5">
        <span className="grid size-6 place-items-center rounded-full bg-white/10 font-mono text-xs font-bold">{no}</span>
        <h2 className="text-sm font-semibold">{judul}</h2>
        <span className="ml-auto opacity-70">{ikon}</span>
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Baris({ label, nilai, testid, kelas }: { label: string; nilai: ReactNode; testid: string; kelas?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span data-testid={testid} className={cn("font-mono tabular-nums", kelas)}>{nilai}</span>
    </div>
  );
}

export default function KpiGroups({ d }: { d: KpiData }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3" data-testid="kpi-groups">
      <Grup no={1} judul="Berapa progres pekerjaan?" tone="border-blue-500/30" ikon={<Gauge className="size-4 text-blue-400" />} testid="kpi-grup-progres">
        <div className="flex items-center gap-4">
          <Ring nilai={d.aktual} warna={d.deviasi >= 0 ? "#3B82F6" : d.deviasi >= -5 ? "#F59E0B" : "#EF4444"} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Bobot progres aktual</p>
            <p className="font-mono text-2xl font-bold tabular-nums" data-testid="kpi-progres-aktual">{persen(d.aktual)}</p>
            <Baris label="Rencana" nilai={persen(d.plan)} testid="kpi-progres-plan" />
            <Baris label="Deviasi" nilai={bertanda(d.deviasi)} testid="kpi-progres-deviasi" kelas={warnaDeviasi(d.deviasi)} />
          </div>
        </div>
        <div className="mt-3 border-t border-white/8 pt-3">
          {d.hitung ? (
            <div className="grid grid-cols-3 gap-2 text-center" data-testid="kpi-hitung-status">
              {[["On Track", d.hitung.on, "text-emerald-400"], ["Warning", d.hitung.warn, "text-amber-400"], ["Critical", d.hitung.crit, "text-red-400"]].map(([l, n, k]) => (
                <div key={l as string} className="rounded-lg bg-white/4 py-1.5">
                  <p className={cn("font-mono text-lg font-bold tabular-nums", k as string)}>{n as number}</p>
                  <p className="text-[10px] text-muted-foreground">{l as string}</p>
                </div>
              ))}
            </div>
          ) : d.statusProgres ? <ChipProgres s={d.statusProgres} /> : null}
          {d.hitung ? <p className="mt-2 text-[11px] text-muted-foreground">{d.hitung.total} proyek{d.hitung.kosong ? ` · ${d.hitung.kosong} belum ada RAB` : ""} · SPI {rasio(d.spi)}</p> : <p className="mt-2 text-[11px] text-muted-foreground">SPI {rasio(d.spi)}</p>}
        </div>
      </Grup>

      <Grup no={2} judul="Berapa biaya yang sudah terserap?" tone="border-emerald-500/30" ikon={<Coins className="size-4 text-emerald-400" />} testid="kpi-grup-biaya">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Realisasi biaya</p>
            <p className="font-mono text-2xl font-bold tabular-nums" data-testid="kpi-biaya-ac">{rupiahPendek(d.ac)}</p>
            <p className="text-[11px] text-muted-foreground"><span data-testid="kpi-biaya-absorption">{persen(d.absorption)}</span> dari RAB</p>
          </div>
          <div className="border-l border-white/8 pl-3">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Forecast cost (EAC)</p>
            {d.eac == null ? (
              <p className="mt-1 text-sm font-medium text-amber-300" data-testid="kpi-biaya-eac">Forecast belum tersedia</p>
            ) : (
              <p className="font-mono text-2xl font-bold tabular-nums" data-testid="kpi-biaya-eac">{rupiahPendek(d.eac)}</p>
            )}
            <p className="text-[11px] text-muted-foreground">{d.eacKet}</p>
          </div>
        </div>
        <div className="mt-3 space-y-1.5 border-t border-white/8 pt-3">
          <Baris label="Nilai kontrak" nilai={rupiahPendek(d.kontrak)} testid="kpi-biaya-kontrak" />
          <Baris label="Total RAB" nilai={rupiahPendek(d.bac)} testid="kpi-biaya-rab" />
          <Baris label="Sisa anggaran (RAB − AC)" nilai={rupiahPendek(d.sisa)} testid="kpi-biaya-sisa" kelas={d.sisa < 0 ? "text-red-400" : ""} />
          <Baris label="CPI" nilai={rasio(d.cpi)} testid="kpi-biaya-cpi" kelas={d.cpi == null ? "" : d.cpi >= 1 ? "text-emerald-400" : "text-red-400"} />
        </div>
      </Grup>

      <Grup no={3} judul="Berapa laba yang realistis?" tone="border-amber-500/30" ikon={<TrendingUp className="size-4 text-amber-400" />} testid="kpi-grup-laba">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Forecast laba kotor</p>
        {d.profit == null ? (
          <p className="mt-1 text-sm font-medium text-amber-300" data-testid="kpi-laba-profit">Forecast belum tersedia</p>
        ) : (
          <p className={cn("font-mono text-2xl font-bold tabular-nums", d.profit < 0 && "text-red-400")} data-testid="kpi-laba-profit">{rupiahPendek(d.profit)}</p>
        )}
        <div className="mt-1"><ChipLaba s={d.statusLaba} /></div>
        <div className="mt-3 space-y-1.5 border-t border-white/8 pt-3">
          <Baris label="Forecast margin" nilai={persen(d.margin)} testid="kpi-laba-margin" />
          <Baris label="Target margin" nilai={persen(d.target)} testid="kpi-laba-target" />
          <Baris label="vs target" nilai={d.margin == null || d.target == null ? "—" : bertanda(Math.round((d.margin - d.target) * 10) / 10)} testid="kpi-laba-vs-target"
            kelas={d.margin != null && d.target != null ? (d.margin >= d.target ? "text-emerald-400" : "text-amber-400") : ""} />
          <Baris label="Budget margin (Kontrak − RAB)" nilai={persen(d.budgetMargin)} testid="kpi-laba-budget" />
        </div>
      </Grup>
    </div>
  );
}
