import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Pencil, Plus } from "lucide-react";

import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { angka, rupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { pesanGalat } from "@/lib/me";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Galat, Kosong, TombolHapus } from "@/components/shared/Bits";
import {
  SATUAN_PEKERJAAN,
  type RabItem,
  type RabTree,
} from "@/types/proyekhub";

const angkaAtau0 = (v: string) => (v.trim() === "" ? 0 : Number(v) || 0);

interface FormItem {
  deskripsi: string;
  volume: string;
  satuan: string;
  harga: string;
  mulai: string;
  selesai: string;
}

const FORM_ITEM_KOSONG: FormItem = {
  deskripsi: "",
  volume: "1",
  satuan: "unit",
  harga: "0",
  mulai: "",
  selesai: "",
};

export default function RabBuilder({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const [terbuka, setTerbuka] = useState<Record<string, boolean>>({});

  // Dialog: null = tertutup
  const [dlgGrup, setDlgGrup] = useState<{ id?: string; nama: string } | null>(null);
  const [dlgSubgrup, setDlgSubgrup] = useState<{ groupId: string; id?: string; nama: string } | null>(null);
  const [dlgItem, setDlgItem] = useState<{ subgroupId: string; id?: string; form: FormItem } | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["rab", projectId],
    queryFn: () => apiGet<RabTree>(`/projects/${projectId}/rab`),
  });

  const invalidasi = () => {
    void qc.invalidateQueries({ queryKey: ["rab", projectId] });
    void qc.invalidateQueries({ queryKey: ["summary", projectId] });
    void qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  // --- Mutations -------------------------------------------------------------
  const simpanGrup = useMutation({
    mutationFn: (v: { id?: string; nama: string }) =>
      v.id
        ? apiPatch(`/rab/groups/${v.id}`, { nama: v.nama })
        : apiPost(`/projects/${projectId}/rab/groups`, { nama: v.nama }),
    onSuccess: (_, v) => {
      invalidasi();
      toast.success(v.id ? "Grup pekerjaan diperbarui" : "Grup pekerjaan ditambahkan");
      setDlgGrup(null);
    },
    onError: (e) => toast.error(`Gagal menyimpan grup: ${String(e)}`),
  });
  const hapusGrup = useMutation({
    mutationFn: (id: string) => apiDelete(`/rab/groups/${id}`),
    onSuccess: () => {
      invalidasi();
      toast.success("Grup pekerjaan dihapus (beserta isinya)");
    },
    onError: (e) => toast.error(`Gagal menghapus grup: ${String(e)}`),
  });
  const simpanSubgrup = useMutation({
    mutationFn: (v: { groupId: string; id?: string; nama: string }) =>
      v.id
        ? apiPatch(`/rab/subgroups/${v.id}`, { nama: v.nama })
        : apiPost(`/rab/groups/${v.groupId}/subgroups`, { nama: v.nama }),
    onSuccess: (_, v) => {
      invalidasi();
      toast.success(v.id ? "Sub-grup diperbarui" : "Sub-grup ditambahkan");
      setDlgSubgrup(null);
    },
    onError: (e) => toast.error(`Gagal menyimpan sub-grup: ${String(e)}`),
  });
  const hapusSubgrup = useMutation({
    mutationFn: (id: string) => apiDelete(`/rab/subgroups/${id}`),
    onSuccess: () => {
      invalidasi();
      toast.success("Sub-grup dihapus (beserta itemnya)");
    },
    onError: (e) => toast.error(`Gagal menghapus sub-grup: ${String(e)}`),
  });
  const simpanItem = useMutation({
    mutationFn: (v: { subgroupId: string; id?: string; form: FormItem }) => {
      const payload = {
        deskripsi: v.form.deskripsi.trim(),
        volume: angkaAtau0(v.form.volume),
        satuan: v.form.satuan,
        harga_satuan: Math.round(angkaAtau0(v.form.harga)),
        planned_start: v.form.mulai || null,
        planned_finish: v.form.selesai || null,
      };
      return v.id
        ? apiPatch<RabItem>(`/rab/items/${v.id}`, payload)
        : apiPost<RabItem>(`/rab/subgroups/${v.subgroupId}/items`, payload);
    },
    onSuccess: (_, v) => {
      invalidasi();
      toast.success(v.id ? "Item pekerjaan diperbarui" : "Item pekerjaan ditambahkan");
      setDlgItem(null);
    },
    onError: (e) => toast.error(pesanGalat(e)),
  });
  const hapusItem = useMutation({
    mutationFn: (id: string) => apiDelete(`/rab/items/${id}`),
    onSuccess: () => {
      invalidasi();
      toast.success("Item pekerjaan dihapus");
    },
    onError: (e) => toast.error(`Gagal menghapus item: ${String(e)}`),
  });

  if (isLoading) {
    return <div className="h-48 animate-pulse rounded-lg bg-white/5" data-testid="rab-skeleton" />;
  }
  if (isError || !data) {
    return <Galat pesan="RAB tidak dapat dimuat — coba muat ulang halaman." />;
  }

  const totalLive = dlgItem ? angkaAtau0(dlgItem.form.volume) * angkaAtau0(dlgItem.form.harga) : 0;

  return (
    <div className="space-y-4" data-testid="rab-builder">
      {/* Toolbar ringkasan */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-white/8 bg-card px-4 py-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Grand Total RAB</p>
          <p data-testid="rab-grand-total" className="font-mono text-lg font-semibold tabular-nums">
            {rupiah(data.grand_total)}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-4 font-mono text-sm tabular-nums">
          <span className="text-muted-foreground">
            Bobot <span className="font-semibold text-foreground">{angka(data.total_bobot, 2)}%</span></span>
          <span className="text-muted-foreground">
            Progres Rencana <span className="font-semibold text-foreground">{data.progres_plan}%</span>
          </span>
          <span className="text-muted-foreground">
            Progres Aktual <span data-testid="rab-progres-aktual" className="font-semibold text-blue-400">{data.progres_aktual}%</span>
          </span>
          <Button
            size="sm"
            data-testid="rab-add-group-button"
            onClick={() => setDlgGrup({ nama: "" })}
          >
            <Plus className="size-4" /> Grup Pekerjaan
          </Button>
        </div>
      </div>

      {data.groups.length === 0 ? (
        <Kosong
          judul="RAB masih kosong"
          deskripsi="Mulai dengan menambahkan Grup Pekerjaan, lalu Sub-grup dan Item Pekerjaan di dalamnya."
        />
      ) : null}

      {data.groups.map((g) => {
        const buka = terbuka[g.id] !== false;
        return (
          <div key={g.id} className="overflow-hidden rounded-lg border border-white/8 bg-card">
            {/* Baris grup */}
            <div className="flex flex-wrap items-center gap-2 bg-[#1E293B]/70 px-3 py-2.5">
              <button
                type="button"
                aria-label={buka ? "Tutup grup" : "Buka grup"}
                data-testid={`rab-toggle-group-${g.kode}`}
                className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => setTerbuka((s) => ({ ...s, [g.id]: !buka }))}
              >
                {buka ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              </button>
              <span className="rounded bg-primary/15 px-2 py-0.5 font-mono text-xs font-semibold text-blue-300">
                {g.kode}
              </span>
              <span data-testid={`rab-group-name-${g.kode}`} className="text-sm font-semibold tracking-tight">
                {g.nama}
              </span>
              <span className="ml-auto flex items-center gap-2">
                <span className="font-mono text-sm font-semibold tabular-nums">{rupiah(g.subtotal)}</span>
                <Button
                  size="sm"
                  variant="outline"
                  data-testid={`rab-add-subgroup-${g.kode}`}
                  onClick={() => setDlgSubgrup({ groupId: g.id, nama: "" })}
                >
                  <Plus className="size-3.5" /> Sub-grup
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Ubah grup ${g.kode}`}
                  data-testid={`rab-edit-group-${g.kode}`}
                  onClick={() => setDlgGrup({ id: g.id, nama: g.nama })}
                >
                  <Pencil className="size-4" />
                </Button>
                <TombolHapus
                  ariaLabel={`Hapus grup ${g.kode}`}
                  testid={`rab-delete-group-${g.kode}`}
                  onConfirm={() => hapusGrup.mutate(g.id)}
                />
              </span>
            </div>

            {buka ? (
              <div className="divide-y divide-white/5">
                {g.subgroups.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-muted-foreground">
                    Belum ada sub-grup pada pekerjaan ini.
                  </p>
                ) : null}

                {g.subgroups.map((s) => (
                  <div key={s.id} className="bg-[#151F30]/40">
                    {/* Baris sub-grup */}
                    <div className="flex flex-wrap items-center gap-2 px-4 py-2">
                      <span className="rounded bg-white/8 px-2 py-0.5 font-mono text-xs text-slate-300">
                        {s.kode}
                      </span>
                      <span
                        data-testid={`rab-subgroup-name-${s.kode.replace(".", "-")}`}
                        className="text-sm font-medium"
                      >
                        {s.nama}
                      </span>
                      <span className="ml-auto flex items-center gap-2">
                        <span className="font-mono text-sm tabular-nums text-muted-foreground">
                          {rupiah(s.subtotal)}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          data-testid={`rab-add-item-${s.kode.replace(".", "-")}`}
                          onClick={() => setDlgItem({ subgroupId: s.id, form: { ...FORM_ITEM_KOSONG } })}
                        >
                          <Plus className="size-3.5" /> Item
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Ubah sub-grup ${s.kode}`}
                          data-testid={`rab-edit-subgroup-${s.kode.replace(".", "-")}`}
                          onClick={() => setDlgSubgrup({ groupId: s.group_id, id: s.id, nama: s.nama })}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <TombolHapus
                          ariaLabel={`Hapus sub-grup ${s.kode}`}
                          testid={`rab-delete-subgroup-${s.kode.replace(".", "-")}`}
                          onConfirm={() => hapusSubgrup.mutate(s.id)}
                        />
                      </span>
                    </div>

                    {/* Tabel item pekerjaan */}
                    {s.items.length > 0 ? (
                      <div className="px-2 pb-3">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-20">No.</TableHead>
                              <TableHead>Deskripsi Pekerjaan</TableHead>
                              <TableHead className="text-right">Volume</TableHead>
                              <TableHead>Satuan</TableHead>
                              <TableHead className="text-right">Harga Satuan</TableHead>
                              <TableHead className="text-right">Total Biaya</TableHead>
                              <TableHead className="text-right">Bobot</TableHead>
                              <TableHead className="text-right">Realisasi</TableHead>
                              <TableHead className="text-right">Progres A / R</TableHead>
                              <TableHead className="w-24" />
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {s.items.map((it, idxItem) => (
                              <TableRow
                                key={it.id}
                                data-testid={`rab-item-row-${g.kode}-${s.urutan}-${idxItem + 1}`}
                              >
                                <TableCell className="font-mono text-xs text-muted-foreground">
                                  {it.kode || `${g.kode}.${s.urutan}.${idxItem + 1}`}
                                </TableCell>
                                <TableCell className="text-sm">{it.deskripsi}</TableCell>
                                <TableCell className="text-right font-mono tabular-nums">
                                  {angka(it.volume, 2)}
                                </TableCell>
                                <TableCell className="font-mono text-xs">{it.satuan}</TableCell>
                                <TableCell className="text-right font-mono tabular-nums">
                                  {rupiah(it.harga_satuan)}
                                </TableCell>
                                <TableCell className="text-right font-mono font-semibold tabular-nums">
                                  {rupiah(it.total)}
                                </TableCell>
                                <TableCell className="text-right font-mono text-xs tabular-nums">{angka(it.bobot, 2)}%</TableCell>
                                <TableCell className={cn("text-right font-mono text-xs tabular-nums", it.realisasi > it.total ? "text-red-400" : "text-muted-foreground")}>{rupiah(it.realisasi)}</TableCell>
                                <TableCell className="text-right font-mono text-xs tabular-nums">
                                  <span className={cn(it.progres_aktual >= it.progres_plan ? "text-emerald-400" : "text-amber-400")}>
                                    {angka(it.progres_aktual, 0)}%
                                  </span>
                                  <span className="text-muted-foreground"> / {angka(it.progres_plan, 0)}%</span>
                                </TableCell>
                                <TableCell>
                                  <span className="flex justify-end gap-1">
                                    <Button
                                      size="icon-sm"
                                      variant="ghost"
                                      aria-label={`Ubah item ${it.deskripsi}`}
                                      data-testid={`rab-edit-item-${g.kode}-${s.urutan}-${idxItem + 1}`}
                                      onClick={() =>
                                        setDlgItem({
                                          subgroupId: s.id,
                                          id: it.id,
                                          form: {
                                            deskripsi: it.deskripsi,
                                            volume: String(it.volume),
                                            satuan: it.satuan,
                                            harga: String(it.harga_satuan),
                                            mulai: it.planned_start ?? "",
                                            selesai: it.planned_finish ?? "",
                                          },
                                        })
                                      }
                                    >
                                      <Pencil className="size-4" />
                                    </Button>
                                    <TombolHapus
                                      ariaLabel={`Hapus item ${it.deskripsi}`}
                                      testid={`rab-delete-item-${g.kode}-${s.urutan}-${idxItem + 1}`}
                                      onConfirm={() => hapusItem.mutate(it.id)}
                                    />
                                  </span>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}

      {/* Dialog Grup Pekerjaan */}
      <Dialog open={dlgGrup !== null} onOpenChange={(v) => !v && setDlgGrup(null)}>
        <DialogContent data-testid="rab-dialog-group">
          <DialogHeader>
            <DialogTitle>{dlgGrup?.id ? "Ubah Grup Pekerjaan" : "Grup Pekerjaan Baru"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="grup-nama">Nama Grup</Label>
              <Input
                id="grup-nama"
                data-testid="rab-group-name-input"
                value={dlgGrup?.nama ?? ""}
                onChange={(e) => setDlgGrup((d) => (d ? { ...d, nama: e.target.value } : d))}
                placeholder="cth. PEKERJAAN MEKANIKAL HVAC"
              />
            </div>
            {!dlgGrup?.id ? (
              <p className="text-xs text-muted-foreground">Kode grup (A, B, C, …) dibuat otomatis.</p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              data-testid="rab-dialog-group-submit"
              disabled={!dlgGrup?.nama.trim() || simpanGrup.isPending}
              onClick={() => dlgGrup && simpanGrup.mutate(dlgGrup)}
            >
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Sub-grup */}
      <Dialog open={dlgSubgrup !== null} onOpenChange={(v) => !v && setDlgSubgrup(null)}>
        <DialogContent data-testid="rab-dialog-subgroup">
          <DialogHeader>
            <DialogTitle>{dlgSubgrup?.id ? "Ubah Sub-grup" : "Sub-grup Baru"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="subgrup-nama">Nama Sub-grup</Label>
              <Input
                id="subgrup-nama"
                data-testid="rab-subgroup-name-input"
                value={dlgSubgrup?.nama ?? ""}
                onChange={(e) => setDlgSubgrup((d) => (d ? { ...d, nama: e.target.value } : d))}
                placeholder="cth. Chiller & Ducting Ruang Operasi"
              />
            </div>
            {!dlgSubgrup?.id ? (
              <p className="text-xs text-muted-foreground">Kode sub-grup mengikuti grup (A.1, A.2, …).</p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              data-testid="rab-dialog-subgroup-submit"
              disabled={!dlgSubgrup?.nama.trim() || simpanSubgrup.isPending}
              onClick={() => dlgSubgrup && simpanSubgrup.mutate(dlgSubgrup)}
            >
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Item Pekerjaan */}
      <Dialog open={dlgItem !== null} onOpenChange={(v) => !v && setDlgItem(null)}>
        <DialogContent data-testid="rab-dialog-item" className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{dlgItem?.id ? "Ubah Item Pekerjaan" : "Item Pekerjaan Baru"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-deskripsi">Deskripsi Pekerjaan</Label>
              <Input
                id="item-deskripsi"
                data-testid="rab-item-deskripsi-input"
                value={dlgItem?.form.deskripsi ?? ""}
                onChange={(e) =>
                  setDlgItem((d) =>
                    d ? { ...d, form: { ...d.form, deskripsi: e.target.value } } : d,
                  )
                }
                placeholder="cth. Chiller air-cooled 120 TR + instalasi"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="item-volume">Volume</Label>
                <Input
                  id="item-volume"
                  type="number"
                  min="0"
                  step="any"
                  data-testid="rab-item-volume-input"
                  value={dlgItem?.form.volume ?? ""}
                  onChange={(e) =>
                    setDlgItem((d) => (d ? { ...d, form: { ...d.form, volume: e.target.value } } : d))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Satuan</Label>
                <Select
                  value={dlgItem?.form.satuan ?? "unit"}
                  onValueChange={(v: string) =>
                    setDlgItem((d) => (d ? { ...d, form: { ...d.form, satuan: v } } : d))
                  }
                >
                  <SelectTrigger data-testid="rab-item-satuan-select">
                    <SelectValue>{(v: string | null) => (v ?? "unit").toUpperCase()}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {SATUAN_PEKERJAAN.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="item-harga">Harga Satuan</Label>
                <Input
                  id="item-harga"
                  type="number"
                  min="0"
                  step="any"
                  data-testid="rab-item-harga-input"
                  value={dlgItem?.form.harga ?? ""}
                  onChange={(e) =>
                    setDlgItem((d) => (d ? { ...d, form: { ...d.form, harga: e.target.value } } : d))
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="item-mulai">Mulai rencana</Label>
                <Input id="item-mulai" type="date" data-testid="rab-item-mulai-input" value={dlgItem?.form.mulai ?? ""}
                  onChange={(e) => setDlgItem((d) => (d ? { ...d, form: { ...d.form, mulai: e.target.value } } : d))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="item-selesai">Selesai rencana</Label>
                <Input id="item-selesai" type="date" data-testid="rab-item-selesai-input" value={dlgItem?.form.selesai ?? ""}
                  onChange={(e) => setDlgItem((d) => (d ? { ...d, form: { ...d.form, selesai: e.target.value } } : d))} />
              </div>
              <p className="col-span-2 text-xs text-muted-foreground">Kosong = mengikuti tanggal proyek. Progres aktual dicatat lewat tab Progress Fisik (tersimpan sebagai histori).</p>
            </div>
            <p className="text-right font-mono text-sm tabular-nums">
              Total Biaya: <span data-testid="rab-item-total-preview" className="font-semibold">{rupiah(totalLive)}</span>
            </p>
          </div>
          <DialogFooter>
            <Button
              data-testid="rab-dialog-item-submit"
              disabled={!dlgItem?.form.deskripsi.trim() || simpanItem.isPending}
              onClick={() => dlgItem && simpanItem.mutate(dlgItem)}
            >
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
