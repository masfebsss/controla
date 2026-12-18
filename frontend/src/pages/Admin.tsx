import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";

import { apiGet, apiPatch, apiPost, apiPut } from "@/lib/api";
import { pesanGalat, useMe } from "@/lib/me";
import { tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AppShell from "@/components/layout/AppShell";
import { Galat, JudulKartu, Kartu, Skeleton } from "@/components/shared/Bits";
import { LABEL_ASUMSI, type AppUser, type AsumsiForecast, type CostCategory, type Role, type Settings } from "@/types/proyekhub";

function Pengguna() {
  const qc = useQueryClient();
  const me = useMe();
  const [form, setForm] = useState({ email: "", nama: "", role: "pengguna" as Role });
  const q = useQuery({ queryKey: ["admin-users"], queryFn: () => apiGet<AppUser[]>("/admin/users") });
  const undang = useMutation({
    mutationFn: () => apiPost("/admin/users", form),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin-users"] }); toast.success(`${form.email} diundang — minta ia masuk dengan email ini`); setForm({ email: "", nama: "", role: "pengguna" }); },
    onError: (e) => toast.error(pesanGalat(e)),
  });
  const ubah = useMutation({
    mutationFn: ({ id, ...body }: { id: string; role?: Role; aktif?: boolean }) => apiPatch(`/admin/users/${id}`, body),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin-users"] }); toast.success("Akses pengguna diperbarui"); },
    onError: (e) => toast.error(pesanGalat(e)),
  });
  return (
    <Kartu testid="admin-users">
      <JudulKartu judul="Pengguna & Hak Akses" sub="Hanya email yang diundang yang dapat membuka ProyekHub. Admin: kelola pengguna, kategori, pengaturan, hapus data. Pengguna: kelola proyek, BOQ, progres, biaya, forecast." />
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <div className="space-y-1"><Label htmlFor="u-email">Email</Label><Input id="u-email" className="w-64" value={form.email} data-testid="admin-invite-email" onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="nama@perusahaan.co.id" /></div>
        <div className="space-y-1"><Label htmlFor="u-nama">Nama</Label><Input id="u-nama" className="w-48" value={form.nama} data-testid="admin-invite-nama" onChange={(e) => setForm({ ...form, nama: e.target.value })} /></div>
        <div className="space-y-1"><Label>Peran</Label>
          <Select value={form.role} onValueChange={(v: string) => setForm({ ...form, role: v as Role })}>
            <SelectTrigger className="w-36" data-testid="admin-invite-role"><SelectValue>{(v: string | null) => (v === "admin" ? "Admin" : "Pengguna")}</SelectValue></SelectTrigger>
            <SelectContent><SelectItem value="pengguna">Pengguna</SelectItem><SelectItem value="admin">Admin</SelectItem></SelectContent>
          </Select></div>
        <Button data-testid="admin-invite-submit" disabled={!form.email.includes("@") || undang.isPending} onClick={() => undang.mutate()}><Plus className="size-4" /> Undang</Button>
      </div>
      {q.isLoading ? <Skeleton className="h-32" /> : !q.data ? <Galat /> : (
        <Table>
          <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Nama</TableHead><TableHead>Peran</TableHead><TableHead>Status login</TableHead><TableHead>Diundang</TableHead><TableHead>Aktif</TableHead></TableRow></TableHeader>
          <TableBody>{q.data.map((u) => (
            <TableRow key={u.id} data-testid={`admin-user-row-${u.email}`}>
              <TableCell className="text-sm">{u.email}{u.email === me.email ? <span className="ml-2 text-[10px] text-muted-foreground">(Anda)</span> : null}</TableCell>
              <TableCell className="text-xs">{u.nama || "—"}</TableCell>
              <TableCell>
                <Select value={u.role} onValueChange={(v: string) => ubah.mutate({ id: u.id, role: v as Role })}>
                  <SelectTrigger size="sm" className="w-32" data-testid={`admin-user-role-${u.email}`}><SelectValue>{(v: string | null) => (v === "admin" ? "Admin" : "Pengguna")}</SelectValue></SelectTrigger>
                  <SelectContent><SelectItem value="pengguna">Pengguna</SelectItem><SelectItem value="admin">Admin</SelectItem></SelectContent>
                </Select>
              </TableCell>
              <TableCell className="text-xs">{u.terhubung ? <span className="text-emerald-400">Sudah masuk</span> : <span className="text-muted-foreground">Menunggu login pertama</span>}</TableCell>
              <TableCell className="text-xs text-muted-foreground">{tanggal(u.created_at)}</TableCell>
              <TableCell><Checkbox checked={u.aktif} data-testid={`admin-user-aktif-${u.email}`} onCheckedChange={(c: boolean) => ubah.mutate({ id: u.id, aktif: c })} /></TableCell>
            </TableRow>))}
          </TableBody>
        </Table>
      )}
    </Kartu>
  );
}

function Kategori() {
  const qc = useQueryClient();
  const [label, setLabel] = useState("");
  const [warna, setWarna] = useState("#06B6D4");
  const q = useQuery({ queryKey: ["cost-categories"], queryFn: () => apiGet<CostCategory[]>("/cost-categories") });
  const segar = () => qc.invalidateQueries({ predicate: (x) => ["cost-categories", "dashboard", "transaksi", "summary"].includes(String(x.queryKey[0])) });
  const tambah = useMutation({ mutationFn: () => apiPost("/admin/cost-categories", { label, warna }), onSuccess: () => { void segar(); toast.success("Kategori ditambahkan"); setLabel(""); }, onError: (e) => toast.error(pesanGalat(e)) });
  const ubah = useMutation({ mutationFn: ({ id, ...b }: { id: string; label?: string; aktif?: boolean; warna?: string }) => apiPatch(`/admin/cost-categories/${id}`, b), onSuccess: () => { void segar(); toast.success("Kategori diperbarui"); }, onError: (e) => toast.error(pesanGalat(e)) });
  return (
    <Kartu testid="admin-categories">
      <JudulKartu judul="Kategori Biaya" sub="Kategori nonaktif tidak bisa dipilih untuk transaksi baru; transaksi lama tetap terhitung." />
      <div className="mb-4 flex items-end gap-2">
        <div className="space-y-1"><Label htmlFor="k-label">Nama kategori</Label><Input id="k-label" className="w-64" value={label} data-testid="admin-cat-label" onChange={(e) => setLabel(e.target.value)} placeholder="cth. Testing & Commissioning" /></div>
        <div className="space-y-1"><Label htmlFor="k-warna">Warna</Label><Input id="k-warna" type="color" className="h-9 w-14 p-1" value={warna} data-testid="admin-cat-warna" onChange={(e) => setWarna(e.target.value)} /></div>
        <Button data-testid="admin-cat-submit" disabled={!label.trim() || tambah.isPending} onClick={() => tambah.mutate()}><Plus className="size-4" /> Tambah</Button>
      </div>
      {!q.data ? <Skeleton className="h-24" /> : (
        <Table><TableHeader><TableRow><TableHead>Warna</TableHead><TableHead>Nama</TableHead><TableHead>Kode</TableHead><TableHead>Aktif</TableHead></TableRow></TableHeader>
          <TableBody>{q.data.map((c) => (
            <TableRow key={c.id} data-testid={`admin-cat-row-${c.kode}`}>
              <TableCell><input type="color" aria-label={`Warna ${c.label}`} defaultValue={c.warna} className="h-6 w-8 cursor-pointer rounded bg-transparent" data-testid={`admin-cat-color-${c.kode}`} onBlur={(e) => e.target.value !== c.warna && ubah.mutate({ id: c.id, warna: e.target.value })} /></TableCell>
              <TableCell><Input defaultValue={c.label} className="h-8 w-64" data-testid={`admin-cat-name-${c.kode}`} onBlur={(e) => e.target.value.trim() && e.target.value !== c.label && ubah.mutate({ id: c.id, label: e.target.value.trim() })} /></TableCell>
              <TableCell className="font-mono text-xs text-muted-foreground">{c.kode}</TableCell>
              <TableCell><Checkbox checked={c.aktif} data-testid={`admin-cat-aktif-${c.kode}`} onCheckedChange={(v: boolean) => ubah.mutate({ id: c.id, aktif: v })} /></TableCell>
            </TableRow>))}</TableBody></Table>
      )}
    </Kartu>
  );
}

function Pengaturan() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["settings"], queryFn: () => apiGet<Settings>("/settings") });
  const [f, setF] = useState<Settings | null>(null);
  useEffect(() => { if (q.data) setF(q.data); }, [q.data]);
  const simpan = useMutation({
    mutationFn: (s: Settings) => apiPut("/admin/settings", s),
    onSuccess: () => { void qc.invalidateQueries({ predicate: (x) => ["settings", "dashboard", "summary"].includes(String(x.queryKey[0])) }); toast.success("Pengaturan disimpan — status proyek dihitung ulang"); },
    onError: (e) => toast.error(pesanGalat(e)),
  });
  if (!f) return <Skeleton className="h-40" />;
  return (
    <Kartu testid="admin-settings">
      <JudulKartu judul="Threshold & Asumsi" sub="ON TRACK: deviasi ≥ batas warning · WARNING: batas critical ≤ deviasi < batas warning · CRITICAL: deviasi < batas critical" />
      <div className="grid max-w-2xl grid-cols-2 gap-4">
        <div className="space-y-1"><Label htmlFor="s-w">Batas warning (deviasi %, default 0)</Label><Input id="s-w" type="number" step="0.1" value={f.batas_warning} data-testid="admin-set-warning" onChange={(e) => setF({ ...f, batas_warning: Number(e.target.value) })} /></div>
        <div className="space-y-1"><Label htmlFor="s-c">Batas critical (deviasi %, default −5)</Label><Input id="s-c" type="number" step="0.1" value={f.batas_critical} data-testid="admin-set-critical" onChange={(e) => setF({ ...f, batas_critical: Number(e.target.value) })} /></div>
        <div className="space-y-1"><Label htmlFor="s-t">Target margin default proyek baru (%)</Label><Input id="s-t" type="number" step="0.1" value={f.target_margin_default} data-testid="admin-set-target" onChange={(e) => setF({ ...f, target_margin_default: Number(e.target.value) })} /></div>
        <div className="space-y-1"><Label>Asumsi forecast terhitung bawaan</Label>
          <Select value={f.asumsi_forecast} onValueChange={(v: string) => setF({ ...f, asumsi_forecast: v as AsumsiForecast })}>
            <SelectTrigger data-testid="admin-set-asumsi"><SelectValue>{(v: string | null) => (v ?? "cpi").toUpperCase().replace("_", " × ")}</SelectValue></SelectTrigger>
            <SelectContent>{(Object.keys(LABEL_ASUMSI) as AsumsiForecast[]).map((k) => <SelectItem key={k} value={k}>{LABEL_ASUMSI[k]}</SelectItem>)}</SelectContent>
          </Select></div>
      </div>
      <Button className="mt-4" data-testid="admin-set-submit" disabled={simpan.isPending} onClick={() => simpan.mutate(f)}>Simpan Pengaturan</Button>
    </Kartu>
  );
}

export default function AdminPage() {
  return (
    <AppShell>
      <h1 className="text-2xl font-bold tracking-tight">Admin</h1>
      <p className="mt-1 text-sm text-muted-foreground">Pengguna undangan, kategori biaya, dan threshold pengendalian.</p>
      <Tabs defaultValue="pengguna" className="mt-5">
        <TabsList><TabsTrigger value="pengguna" data-testid="admin-tab-pengguna">Pengguna</TabsTrigger><TabsTrigger value="kategori" data-testid="admin-tab-kategori">Kategori Biaya</TabsTrigger><TabsTrigger value="pengaturan" data-testid="admin-tab-pengaturan">Pengaturan</TabsTrigger></TabsList>
        <TabsContent value="pengguna" className="mt-4"><Pengguna /></TabsContent>
        <TabsContent value="kategori" className="mt-4"><Kategori /></TabsContent>
        <TabsContent value="pengaturan" className="mt-4"><Pengaturan /></TabsContent>
      </Tabs>
    </AppShell>
  );
}
