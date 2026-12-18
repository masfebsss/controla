import { useEffect, useState } from "react";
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
import { LABEL_STATUS, STATUS_PROYEK, type PayloadProyek, type Project, type StatusProyek } from "@/types/proyekhub";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: Project | null;
  onSubmit: (payload: PayloadProyek) => void;
  pending: boolean;
  testid: string;
}

const KOSONG: PayloadProyek = {
  nama: "",
  klien: "",
  lokasi: "",
  sistem: "",
  project_manager: "",
  nilai_kontrak: 0,
  target_margin: 15,
  tanggal_mulai: "",
  tanggal_target: "",
  status: "perencanaan",
};

/** Form buat/ubah proyek — dipakai halaman Daftar Proyek dan Detail Proyek. */
export default function FormProyek({ open, onOpenChange, initial, onSubmit, pending, testid }: Props) {
  const [form, setForm] = useState<PayloadProyek>(KOSONG);

  useEffect(() => {
    if (open) {
      setForm(
        initial
          ? {
              nama: initial.nama,
              klien: initial.klien,
              lokasi: initial.lokasi,
              sistem: initial.sistem,
              project_manager: initial.project_manager,
              nilai_kontrak: initial.nilai_kontrak,
              target_margin: initial.target_margin,
              tanggal_mulai: initial.tanggal_mulai,
              tanggal_target: initial.tanggal_target,
              status: initial.status,
            }
          : KOSONG,
      );
    }
  }, [open, initial]);

  const set = <K extends keyof PayloadProyek>(k: K, v: PayloadProyek[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const kirim = () => onSubmit({ ...form, nama: form.nama.trim() });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid={testid} className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Ubah Proyek" : "Proyek Baru"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="proyek-nama">Nama Proyek *</Label>
            <Input
              id="proyek-nama"
              data-testid="project-form-nama"
              value={form.nama}
              onChange={(e) => set("nama", e.target.value)}
              placeholder="cth. RSUD Graha Medika — HVAC Cleanroom & Gas Medis"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="proyek-klien">Klien / Pemilik</Label>
              <Input
                id="proyek-klien"
                data-testid="project-form-klien"
                value={form.klien}
                onChange={(e) => set("klien", e.target.value)}
                placeholder="cth. RS Hermina Group"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proyek-lokasi">Lokasi</Label>
              <Input
                id="proyek-lokasi"
                data-testid="project-form-lokasi"
                value={form.lokasi}
                onChange={(e) => set("lokasi", e.target.value)}
                placeholder="cth. Bekasi, Jawa Barat"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="proyek-sistem">Sistem Pekerjaan</Label>
            <Input
              id="proyek-sistem"
              data-testid="project-form-sistem"
              value={form.sistem}
              onChange={(e) => set("sistem", e.target.value)}
              placeholder="cth. HVAC, Gas Medis, Elektrikal, Plumbing"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="proyek-pm">Project Manager</Label>
              <Input id="proyek-pm" data-testid="project-form-pm" value={form.project_manager} onChange={(e) => set("project_manager", e.target.value)} placeholder="cth. Ir. Bagus Pratama" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proyek-target-margin">Target margin (%)</Label>
              <Input id="proyek-target-margin" type="number" step="0.1" data-testid="project-form-target-margin" value={form.target_margin} onChange={(e) => set("target_margin", Number(e.target.value))} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="proyek-nilai">Nilai Kontrak (Rp)</Label>
              <Input
                id="proyek-nilai"
                type="number"
                min="0"
                step="any"
                data-testid="project-form-nilai"
                value={form.nilai_kontrak || ""}
                onChange={(e) => set("nilai_kontrak", Number(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proyek-mulai">Tanggal Mulai</Label>
              <Input
                id="proyek-mulai"
                type="date"
                data-testid="project-form-mulai"
                value={form.tanggal_mulai}
                onChange={(e) => set("tanggal_mulai", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proyek-target">Target Selesai</Label>
              <Input
                id="proyek-target"
                type="date"
                data-testid="project-form-target"
                value={form.tanggal_target}
                onChange={(e) => set("tanggal_target", e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Status Proyek</Label>
            <Select
              value={form.status}
              onValueChange={(v: string) => set("status", v as StatusProyek)}
            >
              <SelectTrigger data-testid="project-form-status">
                <SelectValue>{(v: string | null) => LABEL_STATUS[(v ?? "perencanaan") as StatusProyek]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {STATUS_PROYEK.map((s) => (
                  <SelectItem key={s} value={s}>
                    {LABEL_STATUS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!initial ? (
            <p className="text-xs text-muted-foreground">Kode proyek (PH-…) dibuat otomatis.</p>
          ) : null}
        </div>
        <DialogFooter>
          <Button
            data-testid={`${testid}-submit`}
            disabled={!form.nama.trim() || pending}
            onClick={kirim}
          >
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
