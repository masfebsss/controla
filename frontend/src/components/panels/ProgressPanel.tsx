import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";

import { apiDelete, apiGet, apiPost } from "@/lib/api";
import { pesanGalat, useIsAdmin } from "@/lib/me";
import { bertanda, persen, rupiah, tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SCurveChart } from "@/components/charts/Charts";
import { Galat, JudulKartu, Kartu, Kosong, ProgressTrack, Skeleton, TombolHapus, warnaDeviasi } from "@/components/shared/Bits";
import type { ProgressRecord, ProjectSummary, RabItem, RabTree } from "@/types/proyekhub";

export function useSegarkan(pid: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ predicate: (q) => q.queryKey[0] === "dashboard" || q.queryKey.includes(pid) });
}

export const hariIni = () => new Date().toLocaleDateString("en-CA");

export function semuaItem(tree: RabTree | undefined): RabItem[] {
  return tree ? tree.groups.flatMap((g) => g.subgroups.flatMap((s) => s.items)) : [];
}

export default function ProgressPanel({ projectId }: { projectId: string }) {
  const segarkan = useSegarkan(projectId);
  const admin = useIsAdmin();
  const [gran, setGran] = useState<"bulan" | "minggu">("bulan");
  const [dlg, setDlg] = useState<{ item: RabItem; tanggal: string; progres: string; catatan: string } | null>(null);

  const rab = useQuery({ queryKey: ["rab", projectId], queryFn: () => apiGet<RabTree>(`/projects/${projectId}/rab`) });
  const sum = useQuery({ queryKey: ["summary", projectId, gran], queryFn: () => apiGet<ProjectSummary>(`/projects/${projectId}/summary?granularitas=${gran}`) });
  const hist = useQuery({ queryKey: ["progress", projectId], queryFn: () => apiGet<ProgressRecord[]>(`/projects/${projectId}/progress`) });

  const simpan = useMutation({
    mutationFn: (d: NonNullable<typeof dlg>) => apiPost(`/rab/items/${d.item.id}/progress`, { tanggal: d.tanggal, progres: Number(d.progres), catatan: d.catatan }),
    onSuccess: () => { void segarkan(); toast.success("Progres tersimpan — dashboard diperbarui"); setDlg(null); },
    onError: (e) => toast.error(pesanGalat(e)),
  });
  const hapus = useMutation({
    mutationFn: (id: string) => apiDelete(`/progress/${id}`),
    onSuccess: () => { void segarkan(); toast.success("Record progres dihapus"); },
    onError: (e) => toast.error(pesanGalat(e)),
  });

  if (rab.isLoading) return <Skeleton className="h-60" />;
  if (rab.isError || !rab.data) return <Galat />;
  const items = semuaItem(rab.data);
  const namaItem = Object.fromEntries(items.map((i) => [i.id, `${i.kode} ${i.deskripsi}`]));

  return (
    <div className="space-y-6" data-testid="progress-panel">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Kartu className="xl:col-span-2">
          <JudulKartu judul="S-Curve Proyek" sub="Kumulatif rencana (dari jadwal item) vs aktual (histori survei), terbobot nilai RAB"
            aksi={<div className="flex gap-1">{(["bulan", "minggu"] as const).map((g) => (
              <Button key={g} size="xs" variant={gran === g ? "default" : "outline"} onClick={() => setGran(g)} data-testid={`progress-gran-${g}`}>{g === "bulan" ? "Bulanan" : "Mingguan"}</Button>))}</div>} />
          {sum.data ? <SCurveChart data={sum.data.s_curve} /> : <Skeleton className="h-64" />}
        </Kartu>
        <Kartu>
          <JudulKartu judul="Progres Terbobot" sub="Σ(bobot item × progres item)" />
          <ProgressTrack label="Proyek" plan={rab.data.progres_plan} aktual={rab.data.progres_aktual} testid="progress-proyek-track" />
          <div className="mt-4 space-y-3">
            {sum.data?.groups.map((g) => (
              <ProgressTrack key={g.id} label={`${g.kode} · ${g.nama} (bobot ${persen(g.bobot)})`} plan={g.progres_plan} aktual={g.progres_aktual} testid={`progress-grup-${g.kode}`} />
            ))}
          </div>
          <p className="mt-4 text-[11px] text-muted-foreground" data-testid="progress-total-bobot">Total bobot BOQ: {persen(rab.data.total_bobot, 2)}</p>
        </Kartu>
      </div>

      <Kartu testid="progress-item-table">
        <JudulKartu judul="Survei Progres per Item BOQ" sub="Setiap pembaruan disimpan sebagai histori — tidak menimpa data lama" />
        {items.length === 0 ? <Kosong judul="BOQ masih kosong" deskripsi="Susun BOQ/RAB terlebih dahulu." /> : (
          <Table>
            <TableHeader><TableRow>
              <TableHead>Kode</TableHead><TableHead>Pekerjaan</TableHead><TableHead className="text-right">Nilai</TableHead>
              <TableHead className="text-right">Bobot</TableHead><TableHead className="text-right">Rencana</TableHead><TableHead className="text-right">Aktual</TableHead>
              <TableHead className="text-right">Deviasi</TableHead><TableHead />
            </TableRow></TableHeader>
            <TableBody>
              {items.map((i) => {
                const dev = Math.round((i.progres_aktual - i.progres_plan) * 10) / 10;
                return (
                  <TableRow key={i.id} data-testid={`progress-row-${i.kode}`}>
                    <TableCell className="font-mono text-xs text-muted-foreground">{i.kode}</TableCell>
                    <TableCell className="max-w-80 text-sm">{i.deskripsi}</TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">{rupiah(i.total)}</TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">{persen(i.bobot, 2)}</TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">{persen(i.progres_plan)}</TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums text-blue-300">{persen(i.progres_aktual)}</TableCell>
                    <TableCell className={`text-right font-mono text-xs tabular-nums ${warnaDeviasi(dev)}`}>{bertanda(dev)}</TableCell>
                    <TableCell className="text-right">
                      <Button size="xs" variant="outline" data-testid={`progress-update-${i.kode}`}
                        onClick={() => setDlg({ item: i, tanggal: hariIni(), progres: String(i.progres_aktual), catatan: "" })}>
                        <Plus className="size-3" /> Catat
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Kartu>

      <Kartu testid="progress-history">
        <JudulKartu judul="Histori Progres" sub="Audit trail survei lapangan (terbaru di atas)" />
        {!hist.data?.length ? <Kosong judul="Belum ada histori progres" /> : (
          <div className="max-h-80 overflow-y-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Item</TableHead><TableHead className="text-right">Progres</TableHead><TableHead>Catatan</TableHead><TableHead>Oleh</TableHead>{admin ? <TableHead /> : null}</TableRow></TableHeader>
              <TableBody>
                {hist.data.slice(0, 200).map((r) => (
                  <TableRow key={r.id} data-testid={`progress-history-row-${r.id}`}>
                    <TableCell className="font-mono text-xs">{tanggal(r.tanggal)}</TableCell>
                    <TableCell className="max-w-72 truncate text-xs">{namaItem[r.item_id] ?? "—"}</TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">{persen(r.progres)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.catatan || "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.user_email}</TableCell>
                    {admin ? <TableCell><TombolHapus ariaLabel="Hapus record progres" testid={`progress-history-delete-${r.id}`} onConfirm={() => hapus.mutate(r.id)} /></TableCell> : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Kartu>

      <Dialog open={dlg !== null} onOpenChange={(v) => !v && setDlg(null)}>
        <DialogContent data-testid="progress-dialog">
          <DialogHeader><DialogTitle>Catat Progres — {dlg?.item.kode}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{dlg?.item.deskripsi}</p>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="space-y-1.5"><Label htmlFor="pg-tgl">Tanggal survei</Label>
              <Input id="pg-tgl" type="date" max={hariIni()} value={dlg?.tanggal ?? ""} data-testid="progress-dialog-tanggal" onChange={(e) => setDlg((d) => d && { ...d, tanggal: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="pg-val">Progres kumulatif (%)</Label>
              <Input id="pg-val" type="number" min="0" max="100" step="0.1" value={dlg?.progres ?? ""} data-testid="progress-dialog-progres" onChange={(e) => setDlg((d) => d && { ...d, progres: e.target.value })} /></div>
            <div className="col-span-2 space-y-1.5"><Label htmlFor="pg-cat">Catatan</Label>
              <Input id="pg-cat" value={dlg?.catatan ?? ""} placeholder="cth. Opname mingguan zona OK-2" data-testid="progress-dialog-catatan" onChange={(e) => setDlg((d) => d && { ...d, catatan: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button data-testid="progress-dialog-submit" disabled={!dlg || dlg.progres === "" || Number(dlg.progres) < 0 || Number(dlg.progres) > 100 || simpan.isPending}
              onClick={() => dlg && simpan.mutate(dlg)}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
