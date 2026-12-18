import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus } from "lucide-react";

import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { pesanGalat } from "@/lib/me";
import { persen, rupiah, tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KomposisiDonut } from "@/components/charts/Charts";
import { Galat, JudulKartu, Kartu, Kosong, Skeleton, TombolHapus } from "@/components/shared/Bits";
import { hariIni, semuaItem, useSegarkan } from "@/components/panels/ProgressPanel";
import type { CostCategory, ProjectSummary, RabTree, Transaction, TransactionList } from "@/types/proyekhub";

interface FormBiaya { id?: string; tanggal: string; kategori: string; deskripsi: string; jumlah: string; rab_item_id: string; no_bukti: string }
const TANPA = "__tanpa__";

export default function CostPanel({ projectId }: { projectId: string }) {
  const segarkan = useSegarkan(projectId);
  const [dlg, setDlg] = useState<FormBiaya | null>(null);
  const txq = useQuery({ queryKey: ["transaksi", projectId], queryFn: () => apiGet<TransactionList>(`/projects/${projectId}/transactions`) });
  const cats = useQuery({ queryKey: ["cost-categories"], queryFn: () => apiGet<CostCategory[]>("/cost-categories") });
  const rab = useQuery({ queryKey: ["rab", projectId], queryFn: () => apiGet<RabTree>(`/projects/${projectId}/rab`) });
  const sum = useQuery({ queryKey: ["summary", projectId, "bulan"], queryFn: () => apiGet<ProjectSummary>(`/projects/${projectId}/summary`) });

  const simpan = useMutation({
    mutationFn: (f: FormBiaya) => {
      const body = { tanggal: f.tanggal, kategori: f.kategori, deskripsi: f.deskripsi, jumlah: Math.round(Number(f.jumlah)), rab_item_id: f.rab_item_id || null, no_bukti: f.no_bukti };
      return f.id ? apiPatch(`/transactions/${f.id}`, body) : apiPost(`/projects/${projectId}/transactions`, body);
    },
    onSuccess: (_, f) => { void segarkan(); toast.success(f.id ? "Biaya diperbarui" : "Biaya aktual tercatat"); setDlg(null); },
    onError: (e) => toast.error(pesanGalat(e)),
  });
  const hapus = useMutation({
    mutationFn: (id: string) => apiDelete(`/transactions/${id}`),
    onSuccess: () => { void segarkan(); toast.success("Transaksi dihapus (tercatat di riwayat)"); },
    onError: (e) => toast.error(pesanGalat(e)),
  });

  if (txq.isLoading) return <Skeleton className="h-60" />;
  if (!txq.data) return <Galat />;
  const items = semuaItem(rab.data);
  const namaItem = Object.fromEntries(items.map((i) => [i.id, `${i.kode} ${i.deskripsi}`]));
  const labelKat = Object.fromEntries((cats.data ?? []).map((c) => [c.kode, c.label]));
  const aktifCats = (cats.data ?? []).filter((c) => c.aktif);
  const m = sum.data?.metrik;
  const ubah = (t: Transaction) => setDlg({ id: t.id, tanggal: t.tanggal, kategori: t.kategori, deskripsi: t.deskripsi, jumlah: String(t.jumlah), rab_item_id: t.rab_item_id ?? "", no_bukti: t.no_bukti });

  return (
    <div className="space-y-6" data-testid="cost-panel">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Kartu className="xl:col-span-2" testid="cost-budget-monitor">
          <JudulKartu judul="Budget Monitoring per Grup" sub="RAB vs realisasi yang terhubung ke item BOQ" />
          {m ? <p className="mb-3 font-mono text-xs tabular-nums text-muted-foreground" data-testid="cost-ringkas">
            RAB {rupiah(m.bac)} · Realisasi {rupiah(m.ac)} · Cost absorption {persen(m.cost_absorption)} · Sisa {rupiah(m.sisa_anggaran)}</p> : null}
          <div className="space-y-3">
            {sum.data?.groups.map((g) => {
              const pct = g.total ? (g.realisasi / g.total) * 100 : 0;
              return (
                <div key={g.id} data-testid={`cost-grup-${g.kode}`}>
                  <div className="flex justify-between text-xs"><span><span className="mr-2 font-mono text-blue-300">{g.kode}</span>{g.nama}</span>
                    <span className="font-mono tabular-nums">{rupiah(g.realisasi)} / {rupiah(g.total)}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-white/8"><div className={`h-1.5 rounded-full ${pct > 100 ? "bg-red-500" : pct > 90 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
                </div>
              );
            })}
          </div>
          {txq.data.items.some((t) => !t.rab_item_id) ? <p className="mt-3 text-[11px] text-muted-foreground">Biaya tanpa item BOQ (umum/overhead) tetap masuk total realisasi proyek.</p> : null}
        </Kartu>
        <Kartu><JudulKartu judul="Komposisi Biaya" /><KomposisiDonut data={txq.data.per_kategori} /></Kartu>
      </div>

      <Kartu testid="cost-table">
        <JudulKartu judul="Ledger Biaya Aktual" sub={`${txq.data.items.length} transaksi · total ${rupiah(txq.data.total)}`}
          aksi={<Button size="sm" data-testid="cost-add-button" onClick={() => setDlg({ tanggal: hariIni(), kategori: aktifCats[0]?.kode ?? "", deskripsi: "", jumlah: "", rab_item_id: "", no_bukti: "" })}><Plus className="size-4" /> Catat Biaya</Button>} />
        {txq.data.items.length === 0 ? <Kosong judul="Belum ada transaksi biaya" /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>No. Bukti</TableHead><TableHead>Kategori</TableHead><TableHead>Uraian</TableHead><TableHead>Item BOQ</TableHead><TableHead className="text-right">Jumlah</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {txq.data.items.map((t) => (
                <TableRow key={t.id} data-testid={`cost-row-${t.id}`}>
                  <TableCell className="font-mono text-xs">{tanggal(t.tanggal)}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{t.no_bukti || "—"}</TableCell>
                  <TableCell className="text-xs">{labelKat[t.kategori] ?? t.kategori}</TableCell>
                  <TableCell className="text-sm">{t.deskripsi}</TableCell>
                  <TableCell className="max-w-56 truncate text-xs text-muted-foreground">{t.rab_item_id ? namaItem[t.rab_item_id] ?? "—" : "Umum"}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{rupiah(t.jumlah)}</TableCell>
                  <TableCell><span className="flex justify-end gap-1">
                    <Button size="icon-sm" variant="ghost" aria-label="Ubah transaksi" data-testid={`cost-edit-${t.id}`} onClick={() => ubah(t)}><Pencil className="size-4" /></Button>
                    <TombolHapus ariaLabel="Hapus transaksi" testid={`cost-delete-${t.id}`} onConfirm={() => hapus.mutate(t.id)} />
                  </span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Kartu>

      <Dialog open={dlg !== null} onOpenChange={(v) => !v && setDlg(null)}>
        <DialogContent data-testid="cost-dialog" className="max-w-lg">
          <DialogHeader><DialogTitle>{dlg?.id ? "Ubah Biaya Aktual" : "Catat Biaya Aktual"}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="space-y-1.5"><Label htmlFor="by-tgl">Tanggal</Label><Input id="by-tgl" type="date" value={dlg?.tanggal ?? ""} data-testid="cost-dialog-tanggal" onChange={(e) => setDlg((d) => d && { ...d, tanggal: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="by-no">No. Bukti (opsional)</Label><Input id="by-no" value={dlg?.no_bukti ?? ""} data-testid="cost-dialog-no-bukti" onChange={(e) => setDlg((d) => d && { ...d, no_bukti: e.target.value })} placeholder="cth. INV-0912" /></div>
            <div className="space-y-1.5"><Label>Kategori</Label>
              <Select value={dlg?.kategori ?? ""} onValueChange={(v: string) => setDlg((d) => d && { ...d, kategori: v })}>
                <SelectTrigger data-testid="cost-dialog-kategori"><SelectValue>{(v: string | null) => (v ? labelKat[v] ?? v : "Pilih")}</SelectValue></SelectTrigger>
                <SelectContent>{aktifCats.map((c) => <SelectItem key={c.kode} value={c.kode}>{c.label}</SelectItem>)}</SelectContent>
              </Select></div>
            <div className="space-y-1.5"><Label htmlFor="by-jml">Jumlah (Rp)</Label><Input id="by-jml" type="number" min="1" step="1" value={dlg?.jumlah ?? ""} data-testid="cost-dialog-jumlah" onChange={(e) => setDlg((d) => d && { ...d, jumlah: e.target.value })} /></div>
            <div className="col-span-2 space-y-1.5"><Label htmlFor="by-des">Uraian</Label><Input id="by-des" value={dlg?.deskripsi ?? ""} data-testid="cost-dialog-deskripsi" onChange={(e) => setDlg((d) => d && { ...d, deskripsi: e.target.value })} placeholder="cth. Pembelian pipa tembaga MGIS" /></div>
            <div className="col-span-2 space-y-1.5"><Label>Item BOQ terkait</Label>
              <Select value={dlg?.rab_item_id || TANPA} onValueChange={(v: string) => setDlg((d) => d && { ...d, rab_item_id: v === TANPA ? "" : v })}>
                <SelectTrigger data-testid="cost-dialog-item"><SelectValue>{(v: string | null) => (!v || v === TANPA ? "Umum / overhead proyek" : namaItem[v] ?? v)}</SelectValue></SelectTrigger>
                <SelectContent><SelectItem value={TANPA}>Umum / overhead proyek</SelectItem>{items.map((i) => <SelectItem key={i.id} value={i.id}>{i.kode} {i.deskripsi}</SelectItem>)}</SelectContent>
              </Select></div>
          </div>
          <DialogFooter><Button data-testid="cost-dialog-submit" disabled={!dlg || !dlg.deskripsi.trim() || !(Number(dlg.jumlah) > 0) || !dlg.kategori || simpan.isPending} onClick={() => dlg && simpan.mutate(dlg)}>Simpan</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
