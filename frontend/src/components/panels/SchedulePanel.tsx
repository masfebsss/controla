import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Pencil } from "lucide-react";

import { apiGet, apiPatch } from "@/lib/api";
import { pesanGalat } from "@/lib/me";
import { bertanda, persen, rasio, selisihHari, tanggal } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Galat, JudulKartu, Kartu, Kosong, Skeleton, warnaDeviasi } from "@/components/shared/Bits";
import { hariIni, semuaItem, useSegarkan } from "@/components/panels/ProgressPanel";
import type { ProjectSummary, RabItem, RabTree } from "@/types/proyekhub";

interface FormJadwal { item: RabItem; planned_start: string; planned_finish: string; actual_start: string; forecast_finish: string; predecessors: string[] }

export default function SchedulePanel({ projectId }: { projectId: string }) {
  const segarkan = useSegarkan(projectId);
  const [dlg, setDlg] = useState<FormJadwal | null>(null);
  const rab = useQuery({ queryKey: ["rab", projectId], queryFn: () => apiGet<RabTree>(`/projects/${projectId}/rab`) });
  const sum = useQuery({ queryKey: ["summary", projectId, "bulan"], queryFn: () => apiGet<ProjectSummary>(`/projects/${projectId}/summary`) });

  const simpan = useMutation({
    mutationFn: (f: FormJadwal) => apiPatch(`/rab/items/${f.item.id}`, {
      planned_start: f.planned_start || null, planned_finish: f.planned_finish || null,
      actual_start: f.actual_start || null, forecast_finish: f.forecast_finish || null, predecessors: f.predecessors,
    }),
    onSuccess: () => { void segarkan(); toast.success("Jadwal item diperbarui"); setDlg(null); },
    onError: (e) => toast.error(pesanGalat(e)),
  });

  if (rab.isLoading || sum.isLoading) return <Skeleton className="h-60" />;
  if (!rab.data || !sum.data) return <Galat />;
  const p = sum.data.project, m = sum.data.metrik;
  const items = semuaItem(rab.data);
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  const mulai = (i: RabItem) => i.planned_start ?? p.tanggal_mulai;
  const selesai = (i: RabItem) => i.planned_finish ?? p.tanggal_target;
  const awal = [p.tanggal_mulai, ...items.map(mulai)].sort()[0];
  const akhir = [p.tanggal_target, ...items.map(selesai), ...items.map((i) => i.forecast_finish ?? "")].sort().at(-1)!;
  const span = Math.max(selisihHari(awal, akhir), 1);
  const pos = (d: string) => `${(selisihHari(awal, d) / span) * 100}%`;
  const today = hariIni();
  const bulan: string[] = [];
  for (let d = new Date(`${awal.slice(0, 7)}-01T00:00:00`); d.toLocaleDateString("en-CA") <= akhir; d.setMonth(d.getMonth() + 1)) bulan.push(d.toLocaleDateString("en-CA"));

  return (
    <div className="space-y-6" data-testid="schedule-panel">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[["Selesai rencana", tanggal(m.finish_rencana), "schedule-finish-rencana"], ["Forecast selesai", tanggal(m.finish_forecast), "schedule-finish-forecast"],
          ["Keterlambatan", `${m.keterlambatan_hari} hari`, "schedule-delay"], ["Deviasi progres", bertanda(m.deviasi_progres), "schedule-deviasi"],
          ["SPI (EV/PV)", m.spi == null ? "Belum tersedia" : rasio(m.spi), "schedule-spi"]].map(([l, v, t]) => (
          <Kartu key={t} className="p-3"><p className="text-[11px] uppercase tracking-wider text-muted-foreground">{l}</p>
            <p data-testid={t} className={cn("mt-1 font-mono text-lg font-semibold tabular-nums", t === "schedule-delay" && m.keterlambatan_hari > 0 && "text-red-400", t === "schedule-deviasi" && warnaDeviasi(m.deviasi_progres))}>{v}</p></Kartu>
        ))}
      </div>

      <Kartu testid="gantt-chart">
        <JudulKartu judul="Gantt Chart" sub="Batang = rencana · isi biru = progres aktual · garis oranye = forecast selesai · garis merah = hari ini" />
        {items.length === 0 ? <Kosong judul="BOQ masih kosong" /> : (
          <div className="overflow-x-auto">
            <div className="min-w-[900px]">
              <div className="grid grid-cols-[300px_1fr] border-b border-white/8 pb-1 text-[10px] text-muted-foreground">
                <span>Aktivitas (item BOQ)</span>
                <div className="relative h-4">{bulan.map((b) => <span key={b} className="absolute font-mono" style={{ left: pos(b) }}>{b.slice(2, 7)}</span>)}</div>
              </div>
              {items.map((i) => {
                const s = mulai(i), f = selesai(i);
                const telat = i.forecast_finish && i.forecast_finish > f;
                const konflik = i.predecessors.some((pid) => byId[pid] && selesai(byId[pid]) > s);
                const dev = i.progres_aktual - i.progres_plan;
                return (
                  <div key={i.id} className="grid grid-cols-[300px_1fr] items-center border-b border-white/5 py-1.5" data-testid={`gantt-row-${i.kode}`}>
                    <div className="flex min-w-0 items-center gap-2 pr-3">
                      <Button size="icon-xs" variant="ghost" aria-label={`Ubah jadwal ${i.kode}`} data-testid={`gantt-edit-${i.kode}`}
                        onClick={() => setDlg({ item: i, planned_start: i.planned_start ?? "", planned_finish: i.planned_finish ?? "", actual_start: i.actual_start ?? "", forecast_finish: i.forecast_finish ?? "", predecessors: i.predecessors })}>
                        <Pencil className="size-3" /></Button>
                      <span className="font-mono text-[10px] text-muted-foreground">{i.kode}</span>
                      <span className="truncate text-xs">{i.deskripsi}</span>
                      {konflik ? <span title="Mulai sebelum predecessor selesai"><AlertTriangle className="size-3.5 shrink-0 text-amber-400" data-testid={`gantt-konflik-${i.kode}`} /></span> : null}
                    </div>
                    <div className="relative h-6">
                      <div className="absolute inset-y-0 w-px bg-red-500/70" style={{ left: pos(today) }} />
                      <div className="absolute top-1 h-4 overflow-hidden rounded bg-slate-600/60" style={{ left: pos(s), width: `max(${(Math.max(selisihHari(s, f), 1) / span) * 100}%, 4px)` }}
                        title={`${tanggal(s)} – ${tanggal(f)} · rencana ${persen(i.progres_plan)} · aktual ${persen(i.progres_aktual)}`}>
                        <div className={cn("h-full", dev >= 0 ? "bg-blue-500" : dev >= -5 ? "bg-amber-500" : "bg-red-500")} style={{ width: `${i.progres_aktual}%` }} />
                      </div>
                      {telat ? <div className="absolute top-0 h-6 w-0.5 bg-orange-400" style={{ left: pos(i.forecast_finish!) }} /> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Kartu>

      <Dialog open={dlg !== null} onOpenChange={(v) => !v && setDlg(null)}>
        <DialogContent data-testid="schedule-dialog" className="max-w-lg">
          <DialogHeader><DialogTitle>Jadwal — {dlg?.item.kode}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{dlg?.item.deskripsi}</p>
          <div className="grid grid-cols-2 gap-3 py-2">
            {([["planned_start", "Mulai rencana"], ["planned_finish", "Selesai rencana"], ["actual_start", "Mulai aktual"], ["forecast_finish", "Forecast selesai"]] as const).map(([k, l]) => (
              <div key={k} className="space-y-1.5"><Label htmlFor={`jd-${k}`}>{l}</Label>
                <Input id={`jd-${k}`} type="date" value={dlg?.[k] ?? ""} data-testid={`schedule-dialog-${k}`} onChange={(e) => setDlg((d) => d && { ...d, [k]: e.target.value })} /></div>
            ))}
            {dlg?.planned_start && dlg.planned_finish ? <p className="col-span-2 text-xs text-muted-foreground">Durasi rencana: {selisihHari(dlg.planned_start, dlg.planned_finish)} hari</p> : null}
            <div className="col-span-2 space-y-1.5">
              <Label>Predecessor (harus selesai sebelum item ini dimulai)</Label>
              <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-white/8 p-2">
                {items.filter((x) => x.id !== dlg?.item.id).map((x) => (
                  <label key={x.id} className="flex items-center gap-2 text-xs">
                    <Checkbox checked={dlg?.predecessors.includes(x.id) ?? false} data-testid={`schedule-pred-${x.kode}`}
                      onCheckedChange={(c: boolean) => setDlg((d) => d && { ...d, predecessors: c ? [...d.predecessors, x.id] : d.predecessors.filter((v) => v !== x.id) })} />
                    <span className="font-mono text-muted-foreground">{x.kode}</span><span className="truncate">{x.deskripsi}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter><Button data-testid="schedule-dialog-submit" disabled={simpan.isPending} onClick={() => dlg && simpan.mutate(dlg)}>Simpan</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
