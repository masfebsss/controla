import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Check, ChevronDown, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  LABEL_LABA,
  LABEL_PROGRES,
  LABEL_STATUS,
  type StatusLaba,
  type StatusProgres,
  type StatusProyek,
} from "@/types/proyekhub";

// Semantik warna: biru = progres, hijau = positif, oranye = warning, merah = kritis.
export const WARNA = { biru: "#3B82F6", hijau: "#22C55E", oranye: "#F59E0B", merah: "#EF4444", abu: "#64748B" };

export function Kartu({ children, className, testid }: { children: ReactNode; className?: string; testid?: string }) {
  return (
    <div data-testid={testid} className={cn("rounded-xl border border-white/8 bg-card p-4", className)}>
      {children}
    </div>
  );
}

export function JudulKartu({ judul, sub, aksi }: { judul: string; sub?: string; aksi?: ReactNode }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold tracking-tight">{judul}</h2>
        {sub ? <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p> : null}
      </div>
      {aksi}
    </div>
  );
}

export function StatusBadge({ status }: { status: StatusProyek }) {
  const gaya: Record<StatusProyek, string> = {
    perencanaan: "border-slate-400/30 bg-slate-500/15 text-slate-300",
    berjalan: "border-blue-400/30 bg-blue-500/15 text-blue-300",
    selesai: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
  };
  return (
    <Badge variant="outline" data-testid={`status-badge-${status}`}
      className={cn("font-mono text-[10px] uppercase tracking-widest", gaya[status])}>
      {LABEL_STATUS[status] ?? status}
    </Badge>
  );
}

const GAYA_CHIP: Record<string, string> = {
  ON_TRACK: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  PROFIT_HEALTHY: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  WARNING: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  MARGIN_WARNING: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  CRITICAL: "bg-red-500/15 text-red-300 border-red-500/30",
  LOSS_RISK: "bg-red-500/15 text-red-300 border-red-500/30",
  BELUM_ADA_DATA: "bg-slate-500/15 text-slate-300 border-slate-500/30",
};

export function ChipProgres({ s }: { s: StatusProgres }) {
  return (
    <span data-testid={`chip-progres-${s}`} className={cn("inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium", GAYA_CHIP[s])}>
      {LABEL_PROGRES[s]}
    </span>
  );
}

export function ChipLaba({ s }: { s: StatusLaba | null }) {
  if (!s) return <span className="text-xs text-muted-foreground" data-testid="chip-laba-kosong">Forecast belum tersedia</span>;
  return (
    <span data-testid={`chip-laba-${s}`} className={cn("inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium", GAYA_CHIP[s])}>
      {LABEL_LABA[s]}
    </span>
  );
}

export function DemoBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span data-testid="demo-badge" className="rounded border border-amber-400/40 bg-amber-500/10 px-1.5 py-px font-mono text-[9px] font-bold tracking-widest text-amber-300">
      DEMO
    </span>
  );
}

export function warnaDeviasi(v: number | null | undefined) {
  if (v == null) return "text-muted-foreground";
  return v >= 0 ? "text-emerald-400" : v >= -5 ? "text-amber-400" : "text-red-400";
}

/** Rel progres: bar biru = aktual, garis putih = rencana. */
export function ProgressTrack({ label, plan, aktual, testid }: { label?: string; plan: number; aktual: number; testid: string }) {
  const b = (v: number) => Math.min(100, Math.max(0, v));
  return (
    <div data-testid={testid} className="space-y-1.5">
      {label ? (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{label}</span>
          <span className="font-mono tabular-nums">Rencana {plan}% · Aktual {aktual}%</span>
        </div>
      ) : null}
      <div className="relative h-2 w-full rounded-full bg-white/8">
        <div className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out",
          aktual >= plan ? "bg-blue-500" : aktual - plan >= -5 ? "bg-amber-500" : "bg-red-500")}
          style={{ width: `${b(aktual)}%` }} />
        <div className="absolute inset-y-[-2px] w-0.5 bg-slate-200" style={{ left: `calc(${b(plan)}% - 1px)` }} title={`Rencana ${plan}%`} />
      </div>
    </div>
  );
}

/** Hapus dua-tahap: klik pertama mengunci ("Yakin?"), klik kedua menjalankan. */
export function TombolHapus({ onConfirm, testid, ariaLabel }: { onConfirm: () => void; testid: string; ariaLabel: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button variant="ghost" size="icon-sm" aria-label={ariaLabel} data-testid={testid}
      className={cn("text-muted-foreground", armed && "w-auto px-2 text-xs text-red-400")}
      onClick={() => (armed ? onConfirm() : setArmed(true))}>
      {armed ? "Yakin?" : <Trash2 className="size-4" />}
    </Button>
  );
}

export function Kosong({ judul, deskripsi }: { judul: string; deskripsi?: string }) {
  return (
    <div data-testid="empty-state" className="rounded-lg border border-dashed border-white/10 p-8 text-center">
      <p className="text-sm font-medium">{judul}</p>
      {deskripsi ? <p className="mt-1 text-xs text-muted-foreground">{deskripsi}</p> : null}
    </div>
  );
}

export function Galat({ pesan = "Data tidak dapat dimuat — periksa koneksi ke server." }: { pesan?: string }) {
  return (
    <div data-testid="error-note" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
      {pesan}
    </div>
  );
}

export function Skeleton({ className, testid = "skeleton" }: { className?: string; testid?: string }) {
  return <div data-testid={testid} className={cn("animate-pulse rounded-xl bg-white/5", className)} />;
}

/** Filter multi-pilihan (dropdown dengan checkbox). */
export function MultiPilih({ label, opsi, nilai, onChange, testid }: {
  label: string;
  opsi: { value: string; label: string }[];
  nilai: string[];
  onChange: (v: string[]) => void;
  testid: string;
}) {
  const teks = nilai.length === 0 ? "Semua" : nilai.length === 1 ? (opsi.find((o) => o.value === nilai[0])?.label ?? "1") : `${nilai.length} dipilih`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-testid={testid}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "max-w-56 justify-between gap-2", nilai.length > 0 && "border-blue-500/50")}>
        <span className="text-muted-foreground">{label}:</span>
        <span className="truncate">{teks}</span>
        <ChevronDown className="size-3.5 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-72 min-w-56 overflow-y-auto">
        {opsi.length === 0 ? <p className="px-2 py-1.5 text-xs text-muted-foreground">Tidak ada opsi</p> : null}
        {opsi.map((o) => (
          <DropdownMenuCheckboxItem key={o.value} checked={nilai.includes(o.value)}
            data-testid={`${testid}-opsi-${o.value}`}
            onCheckedChange={(c: boolean) => onChange(c ? [...nilai, o.value] : nilai.filter((v) => v !== o.value))}>
            {o.label}
          </DropdownMenuCheckboxItem>
        ))}
        {nilai.length > 0 ? (
          <button type="button" className="mt-1 flex w-full items-center gap-1 border-t border-white/8 px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => onChange([])} data-testid={`${testid}-reset`}>
            <Check className="size-3" /> Hapus pilihan
          </button>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
