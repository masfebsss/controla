import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { RotateCcw, Search } from "lucide-react";

import { apiGet } from "@/lib/api";
import { bertanda, persen, rasio, rupiah, rupiahPendek, tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import AppShell from "@/components/layout/AppShell";
import KpiGroups, { dariPortofolio } from "@/components/dashboard/KpiGroups";
import { ArusBiayaChart, BiayaProyekChart, BulananChart, KomposisiDonut, MarginChart, SCurveChart } from "@/components/charts/Charts";
import { ChipLaba, ChipProgres, DemoBadge, Galat, JudulKartu, Kartu, Kosong, MultiPilih, Skeleton, warnaDeviasi } from "@/components/shared/Bits";
import { cn } from "@/lib/utils";
import { LABEL_STATUS, STATUS_PROYEK, type DashboardData } from "@/types/proyekhub";

interface Filter { proyek: string[]; status: string[]; lokasi: string[]; pm: string[]; q: string; granularitas: "bulan" | "minggu"; dari: string; sampai: string }
const KOSONG: Filter = { proyek: [], status: [], lokasi: [], pm: [], q: "", granularitas: "bulan", dari: "", sampai: "" };

function qs(f: Filter): string {
  const p = new URLSearchParams();
  if (f.proyek.length) p.set("proyek", f.proyek.join(","));
  if (f.status.length) p.set("status", f.status.join(","));
  if (f.lokasi.length) p.set("lokasi", f.lokasi.join(","));
  if (f.pm.length) p.set("pm", f.pm.join(","));
  if (f.q.trim()) p.set("q", f.q.trim());
  p.set("granularitas", f.granularitas);
  if (f.dari) p.set("dari", f.dari);
  if (f.sampai) p.set("sampai", f.sampai);
  return p.toString();
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [f, setF] = useState<Filter>(KOSONG);
  const set = <K extends keyof Filter>(k: K, v: Filter[K]) => setF((s) => ({ ...s, [k]: v }));
  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ["dashboard", qs(f)],
    queryFn: () => apiGet<DashboardData>(`/dashboard?${qs(f)}`),
    placeholderData: keepPreviousData,
  });
  const p = data?.portofolio;
  const eacPorto = p && p.forecast_tersedia === p.total_proyek ? p.eac : null;

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard Eksekutif</h1>
          <p className="mt-1 text-sm text-muted-foreground">Kinerja proyek MEP rumah sakit dari data aktual — per {tanggal(data?.tanggal_acuan)}{isFetching ? " · memperbarui…" : ""}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-white/8 bg-card/60 p-2.5" data-testid="dashboard-filters">
        <MultiPilih label="Proyek" testid="filter-proyek" nilai={f.proyek} onChange={(v) => set("proyek", v)} opsi={(data?.opsi.proyek ?? []).map((x) => ({ value: x.id, label: `${x.kode} · ${x.nama.slice(0, 32)}` }))} />
        <MultiPilih label="Status" testid="filter-status" nilai={f.status} onChange={(v) => set("status", v)} opsi={STATUS_PROYEK.map((s) => ({ value: s, label: LABEL_STATUS[s] }))} />
        <MultiPilih label="Lokasi" testid="filter-lokasi" nilai={f.lokasi} onChange={(v) => set("lokasi", v)} opsi={(data?.opsi.lokasi ?? []).map((x) => ({ value: x, label: x }))} />
        <MultiPilih label="PM" testid="filter-pm" nilai={f.pm} onChange={(v) => set("pm", v)} opsi={(data?.opsi.project_manager ?? []).map((x) => ({ value: x, label: x }))} />
        <div className="relative"><Search className="absolute left-2 top-2 size-3.5 text-muted-foreground" />
          <Input className="h-8 w-44 pl-7 text-xs" placeholder="Cari nama/kode proyek" value={f.q} data-testid="filter-q" onChange={(e) => set("q", e.target.value)} /></div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">Periode
          <Input type="month" className="h-8 w-36 text-xs" value={f.dari} data-testid="filter-dari" onChange={(e) => set("dari", e.target.value)} />–
          <Input type="month" className="h-8 w-36 text-xs" value={f.sampai} data-testid="filter-sampai" onChange={(e) => set("sampai", e.target.value)} /></div>
        <div className="flex gap-1">{(["bulan", "minggu"] as const).map((g) => (
          <Button key={g} size="sm" variant={f.granularitas === g ? "default" : "outline"} data-testid={`filter-gran-${g}`} onClick={() => set("granularitas", g)}>{g === "bulan" ? "Bulanan" : "Mingguan"}</Button>))}</div>
        <Button size="sm" variant="ghost" data-testid="filter-reset" onClick={() => setF(KOSONG)}><RotateCcw className="size-3.5" /> Reset</Button>
      </div>

      <div className="mt-5 space-y-6">
        {isLoading ? <div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-56" /><Skeleton className="h-56" /><Skeleton className="h-56" /></div>
          : isError || !data || !p ? <Galat /> : p.total_proyek === 0 ? <Kosong judul="Tidak ada proyek sesuai filter" deskripsi="Ubah atau reset filter." /> : (
          <>
            <KpiGroups d={dariPortofolio(p)} />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <Kartu className="xl:col-span-5" testid="dashboard-s-curve"><JudulKartu judul="S-Curve Proyek" sub="Kumulatif rencana vs aktual, terbobot nilai RAB" /><SCurveChart data={data.s_curve} /></Kartu>
              <Kartu className="xl:col-span-4" testid="dashboard-arus-biaya"><JudulKartu judul="Arus Biaya Proyek" sub="PV · EV · AC kumulatif vs RAB & Forecast" /><ArusBiayaChart data={data.s_curve} bac={p.bac} eac={eacPorto} /></Kartu>
              <Kartu className="xl:col-span-3" testid="dashboard-ringkasan-kinerja">
                <JudulKartu judul="Ringkasan Kinerja" />
                <div className="space-y-2 text-xs">
                  {([["Nilai kontrak", rupiahPendek(p.nilai_kontrak)], ["Total RAB", rupiahPendek(p.bac)], ["Realisasi biaya", rupiahPendek(p.ac)], ["Forecast EAC", p.eac == null ? "Belum tersedia" : rupiahPendek(p.eac)],
                    ["Forecast laba", p.forecast_profit == null ? "—" : rupiahPendek(p.forecast_profit)], ["Forecast margin", persen(p.forecast_margin)]] as const).map(([l, v]) => (
                    <div key={l} className="flex justify-between"><span className="text-muted-foreground">{l}</span><span className="font-mono tabular-nums">{v}</span></div>))}
                  <div className="border-t border-white/8 pt-2" />
                  <div className="flex justify-between"><span className="text-muted-foreground">SPI (Schedule)</span><span data-testid="dashboard-spi" className={cn("font-mono font-semibold", p.spi == null ? "" : p.spi >= 1 ? "text-emerald-400" : "text-red-400")}>{rasio(p.spi)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">CPI (Cost)</span><span data-testid="dashboard-cpi" className={cn("font-mono font-semibold", p.cpi == null ? "" : p.cpi >= 1 ? "text-emerald-400" : "text-red-400")}>{rasio(p.cpi)}</span></div>
                  {p.forecast_tersedia < p.total_proyek ? <p className="pt-1 text-[11px] text-amber-300/90">Forecast tersedia untuk {p.forecast_tersedia} dari {p.total_proyek} proyek.</p> : null}
                </div>
              </Kartu>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <Kartu className="xl:col-span-5" testid="dashboard-biaya-proyek"><JudulKartu judul="RAB vs Realisasi vs Forecast per Proyek" /><BiayaProyekChart rows={data.projects} /></Kartu>
              <Kartu className="xl:col-span-4" testid="dashboard-biaya-bulanan"><JudulKartu judul="Realisasi Biaya per Bulan" /><BulananChart data={data.per_bulan} /></Kartu>
              <Kartu className="xl:col-span-3" testid="dashboard-komposisi"><JudulKartu judul="Komposisi Biaya" /><KomposisiDonut data={data.per_kategori} /></Kartu>
            </div>

            <Kartu testid="dashboard-margin"><JudulKartu judul="Budget vs Forecast vs Target Margin" sub="Budget = (Kontrak − RAB)/Kontrak · Forecast = (Kontrak − EAC)/Kontrak" /><MarginChart rows={data.projects} /></Kartu>

            <Kartu className="p-0" testid="dashboard-performance-table">
              <div className="px-4 pt-4"><JudulKartu judul="Project Performance" sub="Klik baris untuk membuka detail proyek" /></div>
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Kode</TableHead><TableHead>Nama Proyek</TableHead><TableHead className="text-right">Kontrak</TableHead><TableHead className="text-right">RAB</TableHead>
                  <TableHead className="text-right">Aktual</TableHead><TableHead className="text-right">Rencana</TableHead><TableHead className="text-right">Deviasi</TableHead>
                  <TableHead className="text-right">Biaya Aktual</TableHead><TableHead className="text-right">Forecast Cost</TableHead><TableHead className="text-right">Forecast Profit</TableHead>
                  <TableHead>Status Progres</TableHead><TableHead>Status Laba</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {data.projects.map((r) => (
                    <TableRow key={r.id} data-testid={`perf-row-${r.kode}`} className="cursor-pointer" onClick={() => navigate(`/projects/${r.id}`)}>
                      <TableCell className="font-mono text-xs"><span className="flex items-center gap-1.5">{r.kode}<DemoBadge show={r.is_demo} /></span></TableCell>
                      <TableCell className="max-w-64"><p className="truncate text-sm">{r.nama}</p><p className="truncate text-[11px] text-muted-foreground">{r.lokasi}{r.project_manager ? ` · PM ${r.project_manager}` : ""}</p></TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">{rupiahPendek(r.nilai_kontrak)}</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">{rupiahPendek(r.bac)}</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums text-blue-300">{persen(r.progres_aktual)}</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">{persen(r.progres_plan)}</TableCell>
                      <TableCell className={`text-right font-mono text-xs tabular-nums ${warnaDeviasi(r.deviasi_progres)}`}>{bertanda(r.deviasi_progres)}</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums" title={rupiah(r.ac)}>{rupiahPendek(r.ac)}</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums" title={r.forecast_alasan}>{r.eac == null ? "—" : rupiahPendek(r.eac)}</TableCell>
                      <TableCell className={cn("text-right font-mono text-xs tabular-nums", (r.forecast_profit ?? 0) < 0 && "text-red-400")}>{r.forecast_profit == null ? "—" : rupiahPendek(r.forecast_profit)}</TableCell>
                      <TableCell><ChipProgres s={r.status_progres} /></TableCell>
                      <TableCell><ChipLaba s={r.status_laba} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Kartu>
          </>
        )}
      </div>
    </AppShell>
  );
}
