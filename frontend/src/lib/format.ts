// Pemformat angka & tanggal id-ID — selalu dipasangkan dengan `font-mono tabular-nums`.

const fmtRupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export function angka(n: number | null | undefined, digits = 0): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: digits }).format(n ?? 0);
}

export const rupiah = (n: number | null | undefined): string => fmtRupiah.format(n ?? 0);

/** Ringkas: Rp 7,95 M / Rp 850 jt / Rp 12,5 T. */
export function rupiahPendek(n: number | null | undefined): string {
  const v = n ?? 0;
  const tanda = v < 0 ? "-" : "";
  const a = Math.abs(v);
  if (a >= 1e12) return `${tanda}Rp ${angka(a / 1e12, 2)} T`;
  if (a >= 1e9) return `${tanda}Rp ${angka(a / 1e9, 2)} M`;
  if (a >= 1e6) return `${tanda}Rp ${angka(a / 1e6, 1)} jt`;
  return rupiah(v);
}

export const persen = (n: number | null | undefined, digits = 1): string => (n == null ? "—" : `${angka(n, digits)}%`);
export const bertanda = (n: number | null | undefined): string => (n == null ? "—" : `${n > 0 ? "+" : ""}${angka(n, 1)}%`);
export const rasio = (n: number | null | undefined): string => (n == null ? "—" : angka(n, 2));

export function tanggal(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export function waktu(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** "2026-03" → "Mar 26"; "2026-03-07" (minggu) → "7 Mar" */
export function labelPeriode(p: string): string {
  if (p.length === 7) {
    const d = new Date(`${p}-01T00:00:00`);
    return d.toLocaleDateString("id-ID", { month: "short", year: "2-digit" });
  }
  return new Date(`${p}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function selisihHari(a: string, b: string): number {
  return Math.round((new Date(`${b}T00:00:00`).getTime() - new Date(`${a}T00:00:00`).getTime()) / 86400000);
}
