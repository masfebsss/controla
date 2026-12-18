import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";

import { apiDelete, apiGet, apiPost } from "@/lib/api";
import { pesanGalat, useIsAdmin } from "@/lib/me";
import { persen, rasio, rupiah, tanggal, waktu } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArusBiayaChart, MarginChart } from "@/components/charts/Charts";
import { ChipLaba, Galat, JudulKartu, Kartu, Kosong, Skeleton, TombolHapus } from "@/components/shared/Bits";
import { hariIni, useSegarkan } from "@/components/panels/ProgressPanel";
import { LABEL_ASUMSI, type Addendum, type AsumsiForecast, type AuditLog, type Forecast, type MetodeForecast, type ProjectSummary } from "@/types/proyekhub";

export default function ForecastPanel({ projectId }: { projectId: string }) {
  const segarkan = useSegarkan(projectId);
  const admin = useIsAdmin();
  const [metode, setMetode] = useState<MetodeForecast>("terhitung");
  const [asumsi, setAsumsi] = useState<AsumsiForecast>("cpi");
  const [etc, setEtc] = useState("");
  const [catatan, setCatatan] = useState("");
  const [dlgAdd, setDlgAdd] = useState<{ nomor: string; tanggal: string; uraian: string; nilai: string } | null>(null);

  const sum = useQuery({ queryKey: ["summary", projectId, "bulan"], queryFn: () => apiGet<ProjectSummary>(`/projects/${projectId}/summary`) });
  const fcs = useQuery({ queryKey: ["forecasts", projectId], queryFn: () => apiGet<Forecast[]>(`/projects/${projectId}/forecasts`) });
  const adds = useQuery({ queryKey: ["addendums", projectId], queryFn: () => apiGet<Addendum[]>(`/projects/${projectId}/addendums`) });

  const simpanFc = useMutation({
    mutationFn: () => apiPost(`/projects/${projectId}/forecasts`, { metode, asumsi, etc: metode === "manual" ? Math.round(Number(etc)) : null, catatan }),
    onSuccess: () => { void segarkan(); toast.success("Forecast disimpan — proyeksi laba diperbarui"); setCatatan(""); },
    onError: (e) => toast.error(pesanGalat(e)),
  });
  const simpanAdd = useMutation({
    mutationFn: (d: NonNullable<typeof dlgAdd>) => apiPost(`/projects/${projectId}/addendums`, { ...d, nilai: Math.round(Number(d.nilai)) }),
    onSuccess: () => { void segarkan(); toast.success("Addendum tercatat — nilai kontrak diperbarui"); setDlgAdd(null); },
    onError: (e) => toast.error(pesanGalat(e)),
  });
  const hapusAdd = useMutation({
    mutationFn: (id: string) => apiDelete(`/addendums/${id}`),
    onSuccess: () => { void segarkan(); toast.success("Addendum dihapus"); },
    onError: (e) => toast.error(pesanGalat(e)),
  });

  if (sum.isLoading) return <Skeleton className="h-60" />;
  if (!sum.data) return <Galat />;
  const m = sum.data.metrik;
  const baris: [string, string, string][] = [
    ["Nilai kontrak awal", rupiah(m.nilai_kontrak_awal), "fc-kontrak-awal"], ["Addendum", rupiah(m.nilai_addendum), "fc-addendum"],
    ["Nilai kontrak", rupiah(m.nilai_kontrak), "fc-kontrak"], ["BAC (Total RAB)", rupiah(m.bac), "fc-bac"],
    ["EV (Nilai hasil)", rupiah(m.ev), "fc-ev"], ["PV (Rencana)", rupiah(m.pv), "fc-pv"], ["AC (Biaya aktual)", rupiah(m.ac), "fc-ac"],
    ["CPI (EV/AC)", rasio(m.cpi), "fc-cpi"], ["SPI (EV/PV)", rasio(m.spi), "fc-spi"],
    ["EAC (Forecast cost)", m.eac == null ? "Forecast belum tersedia" : rupiah(m.eac), "fc-eac"],
    ["Forecast laba kotor", m.forecast_profit == null ? "—" : rupiah(m.forecast_profit), "fc-profit"],
    ["Forecast margin", persen(m.forecast_margin), "fc-margin"], ["Budget margin", persen(m.budget_margin), "fc-budget-margin"],
    ["Target margin", persen(m.target_margin), "fc-target"],
  ];

  return (
    <div className="space-y-6" data-testid="forecast-panel">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Kartu testid="fc-ringkasan">
          <JudulKartu judul="Forecast & Profitability" sub={m.eac == null ? m.forecast_alasan : m.forecast_metode === "manual" ? "Metode manual: EAC = AC + ETC" : `Metode terhitung: ${LABEL_ASUMSI[m.forecast_asumsi]}`} aksi={<ChipLaba s={m.status_laba} />} />
          <div className="space-y-1.5">
            {baris.map(([l, v, t]) => (
              <div key={t} className="flex justify-between gap-2 text-xs"><span className="text-muted-foreground">{l}</span><span data-testid={t} className="font-mono tabular-nums">{v}</span></div>
            ))}
          </div>
        </Kartu>
        <Kartu className="xl:col-span-2"><JudulKartu judul="Cost Performance" sub="PV · EV · AC kumulatif terhadap RAB dan Forecast EAC" />
          <ArusBiayaChart data={sum.data.s_curve} bac={m.bac} eac={m.eac} /></Kartu>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Kartu testid="fc-form">
          <JudulKartu judul="Perbarui Forecast" sub="Setiap perubahan disimpan sebagai histori" />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Metode</Label>
              <Select value={metode} onValueChange={(v: string) => setMetode(v as MetodeForecast)}>
                <SelectTrigger data-testid="fc-metode"><SelectValue>{(v: string | null) => (v === "manual" ? "Manual (input ETC)" : "Terhitung")}</SelectValue></SelectTrigger>
                <SelectContent><SelectItem value="terhitung">Terhitung</SelectItem><SelectItem value="manual">Manual (input ETC)</SelectItem></SelectContent>
              </Select></div>
            {metode === "manual" ? (
              <div className="space-y-1.5"><Label htmlFor="fc-etc">Estimasi biaya sisa / ETC (Rp)</Label>
                <Input id="fc-etc" type="number" min="0" value={etc} data-testid="fc-etc" onChange={(e) => setEtc(e.target.value)} /></div>
            ) : (
              <div className="space-y-1.5"><Label>Asumsi</Label>
                <Select value={asumsi} onValueChange={(v: string) => setAsumsi(v as AsumsiForecast)}>
                  <SelectTrigger data-testid="fc-asumsi"><SelectValue>{(v: string | null) => (v ?? "cpi").toUpperCase().replace("_", " × ")}</SelectValue></SelectTrigger>
                  <SelectContent>{(Object.keys(LABEL_ASUMSI) as AsumsiForecast[]).map((k) => <SelectItem key={k} value={k}>{LABEL_ASUMSI[k]}</SelectItem>)}</SelectContent>
                </Select></div>
            )}
            <div className="col-span-2 space-y-1.5"><Label htmlFor="fc-cat">Catatan / dasar estimasi</Label><Input id="fc-cat" value={catatan} data-testid="fc-catatan" onChange={(e) => setCatatan(e.target.value)} /></div>
          </div>
          {metode === "manual" && etc !== "" ? <p className="mt-2 font-mono text-xs text-muted-foreground" data-testid="fc-preview">EAC = AC {rupiah(m.ac)} + ETC {rupiah(Number(etc))} = {rupiah(m.ac + Number(etc))}</p> : null}
          <Button className="mt-3" data-testid="fc-submit" disabled={simpanFc.isPending || (metode === "manual" && !(Number(etc) >= 0 && etc !== ""))} onClick={() => simpanFc.mutate()}>Simpan Forecast</Button>
          <div className="mt-4 max-h-52 overflow-y-auto">
            {!fcs.data?.length ? <p className="text-xs text-muted-foreground">Belum ada forecast tersimpan — memakai metode terhitung bawaan.</p> : (
              <Table><TableHeader><TableRow><TableHead>Waktu</TableHead><TableHead>Metode</TableHead><TableHead className="text-right">ETC</TableHead><TableHead>Oleh</TableHead></TableRow></TableHeader>
                <TableBody>{fcs.data.map((f) => (
                  <TableRow key={f.id} data-testid={`fc-history-${f.id}`}><TableCell className="text-xs">{waktu(f.created_at)}</TableCell>
                    <TableCell className="text-xs">{f.metode === "manual" ? "Manual" : `Terhitung · ${f.asumsi}`}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{f.etc == null ? "—" : rupiah(f.etc)}</TableCell><TableCell className="text-xs text-muted-foreground">{f.user_email}</TableCell></TableRow>))}
                </TableBody></Table>
            )}
          </div>
        </Kartu>

        <Kartu testid="fc-addendum">
          <JudulKartu judul="Addendum Kontrak" sub="Mengubah nilai kontrak → memengaruhi margin & laba"
            aksi={<Button size="sm" variant="outline" data-testid="fc-add-addendum" onClick={() => setDlgAdd({ nomor: "", tanggal: hariIni(), uraian: "", nilai: "" })}><Plus className="size-4" /> Addendum</Button>} />
          {!adds.data?.length ? <Kosong judul="Belum ada addendum" /> : (
            <Table><TableHeader><TableRow><TableHead>Nomor</TableHead><TableHead>Tanggal</TableHead><TableHead>Uraian</TableHead><TableHead className="text-right">Nilai</TableHead>{admin ? <TableHead /> : null}</TableRow></TableHeader>
              <TableBody>{adds.data.map((a) => (
                <TableRow key={a.id} data-testid={`fc-addendum-row-${a.nomor}`}><TableCell className="font-mono text-xs">{a.nomor}</TableCell><TableCell className="text-xs">{tanggal(a.tanggal)}</TableCell>
                  <TableCell className="text-xs">{a.uraian || "—"}</TableCell><TableCell className={`text-right font-mono text-xs ${a.nilai < 0 ? "text-red-400" : "text-emerald-400"}`}>{rupiah(a.nilai)}</TableCell>
                  {admin ? <TableCell><TombolHapus ariaLabel="Hapus addendum" testid={`fc-addendum-delete-${a.nomor}`} onConfirm={() => hapusAdd.mutate(a.id)} /></TableCell> : null}</TableRow>))}
              </TableBody></Table>
          )}
          <div className="mt-4"><MarginChart rows={[m]} /></div>
        </Kartu>
      </div>

      <Dialog open={dlgAdd !== null} onOpenChange={(v) => !v && setDlgAdd(null)}>
        <DialogContent data-testid="fc-addendum-dialog">
          <DialogHeader><DialogTitle>Addendum Kontrak</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="space-y-1.5"><Label htmlFor="ad-no">Nomor</Label><Input id="ad-no" value={dlgAdd?.nomor ?? ""} data-testid="fc-addendum-nomor" onChange={(e) => setDlgAdd((d) => d && { ...d, nomor: e.target.value })} placeholder="ADD-01" /></div>
            <div className="space-y-1.5"><Label htmlFor="ad-tgl">Tanggal</Label><Input id="ad-tgl" type="date" value={dlgAdd?.tanggal ?? ""} data-testid="fc-addendum-tanggal" onChange={(e) => setDlgAdd((d) => d && { ...d, tanggal: e.target.value })} /></div>
            <div className="col-span-2 space-y-1.5"><Label htmlFor="ad-nil">Perubahan nilai kontrak (Rp, boleh negatif)</Label><Input id="ad-nil" type="number" step="1" value={dlgAdd?.nilai ?? ""} data-testid="fc-addendum-nilai" onChange={(e) => setDlgAdd((d) => d && { ...d, nilai: e.target.value })} /></div>
            <div className="col-span-2 space-y-1.5"><Label htmlFor="ad-ur">Uraian</Label><Input id="ad-ur" value={dlgAdd?.uraian ?? ""} data-testid="fc-addendum-uraian" onChange={(e) => setDlgAdd((d) => d && { ...d, uraian: e.target.value })} placeholder="cth. Tambah 40 outlet gas medis lantai 5" /></div>
          </div>
          <DialogFooter><Button data-testid="fc-addendum-submit" disabled={!dlgAdd?.nomor.trim() || !dlgAdd.nilai || simpanAdd.isPending} onClick={() => dlgAdd && simpanAdd.mutate(dlgAdd)}>Simpan</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const LABEL_AKSI: Record<string, string> = { buat: "Membuat", ubah: "Mengubah", hapus: "Menghapus", catat_progres: "Mencatat progres", hapus_progres: "Menghapus progres", undang: "Mengundang" };
const LABEL_ENTITAS: Record<string, string> = { proyek: "proyek", grup_rab: "grup RAB", subgrup_rab: "sub-grup RAB", item_rab: "item BOQ", biaya: "biaya aktual", forecast: "forecast", addendum: "addendum" };

function ringkas(o: Record<string, unknown> | null): string {
  if (!o) return "";
  return Object.entries(o).filter(([k]) => !["id", "project_id", "created_at", "subgroup_id", "group_id", "deleted_at"].includes(k))
    .slice(0, 6).map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.length}]` : String(v)}`).join(" · ");
}

export function HistoryPanel({ projectId }: { projectId: string }) {
  const q = useQuery({ queryKey: ["history", projectId], queryFn: () => apiGet<AuditLog[]>(`/projects/${projectId}/history`) });
  if (q.isLoading) return <Skeleton className="h-40" />;
  if (!q.data) return <Galat />;
  return (
    <Kartu testid="history-panel">
      <JudulKartu judul="Project History" sub="Audit trail perubahan: siapa, kapan, sebelum → sesudah" />
      {!q.data.length ? <Kosong judul="Belum ada perubahan tercatat" deskripsi="Perubahan sejak audit trail aktif akan muncul di sini." /> : (
        <ul className="divide-y divide-white/5">
          {q.data.map((l) => (
            <li key={l.id} className="py-2.5 text-xs" data-testid={`history-row-${l.id}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-muted-foreground">{waktu(l.waktu)}</span>
                <span className="font-medium">{l.user_email}</span>
                <span>{LABEL_AKSI[l.aksi] ?? l.aksi} {LABEL_ENTITAS[l.entitas] ?? l.entitas}</span>
                {l.keterangan ? <span className="text-muted-foreground">— {l.keterangan}</span> : null}
              </div>
              {l.sebelum && l.aksi === "ubah" ? <p className="mt-1 font-mono text-[11px] text-red-300/80">− {ringkas(l.sebelum)}</p> : null}
              {l.sesudah ? <p className="mt-0.5 font-mono text-[11px] text-emerald-300/80">+ {ringkas(l.sesudah)}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </Kartu>
  );
}
