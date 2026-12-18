import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { labelPeriode, persen, rupiah, rupiahPendek } from "@/lib/format";
import { Kosong, WARNA } from "@/components/shared/Bits";
import type { BulanTotal, KategoriTotal, ProjectMetrics, SCurvePoint } from "@/types/proyekhub";

const TT = { background: "#111827", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, color: "#F8FAFC", fontSize: 12 };
const SUMBU = { fontSize: 11, fill: "#94A3B8" };
const GRID = <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />;
const legenda = (v: string) => <span style={{ color: "#CBD5E1", fontSize: 12 }}>{v}</span>;

export function SCurveChart({ data, tinggi = 260 }: { data: SCurvePoint[]; tinggi?: number }) {
  if (!data.length) return <Kosong judul="S-Curve belum tersedia" deskripsi="Susun RAB dan tanggal rencana item untuk membentuk kurva." />;
  return (
    <div style={{ height: tinggi }} data-testid="s-curve-chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
          {GRID}
          <XAxis dataKey="periode" tickFormatter={labelPeriode} tick={SUMBU} axisLine={false} tickLine={false} minTickGap={16} />
          <YAxis domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} tick={SUMBU} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={TT} labelFormatter={(l: string) => `Periode ${labelPeriode(l)}`}
            formatter={(v: number, n: string) => [persen(v), n]} />
          <Legend formatter={legenda} />
          <Line type="monotone" dataKey="plan" name="Rencana" stroke={WARNA.biru} strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="aktual" name="Aktual" stroke={WARNA.hijau} strokeWidth={2.5} dot={{ r: 2 }} connectNulls={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ArusBiayaChart({ data, bac, eac, tinggi = 260 }: { data: SCurvePoint[]; bac: number; eac: number | null; tinggi?: number }) {
  if (!data.length) return <Kosong judul="Arus biaya belum tersedia" />;
  return (
    <div style={{ height: tinggi }} data-testid="arus-biaya-chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          {GRID}
          <XAxis dataKey="periode" tickFormatter={labelPeriode} tick={SUMBU} axisLine={false} tickLine={false} minTickGap={16} />
          <YAxis tickFormatter={(v: number) => rupiahPendek(v).replace("Rp ", "")} tick={SUMBU} axisLine={false} tickLine={false} width={56} />
          <Tooltip contentStyle={TT} labelFormatter={(l: string) => `Periode ${labelPeriode(l)}`} formatter={(v: number, n: string) => [rupiah(v), n]} />
          <Legend formatter={legenda} />
          <ReferenceLine y={bac} stroke={WARNA.abu} strokeDasharray="4 4" label={{ value: "RAB", fill: "#94A3B8", fontSize: 10, position: "insideTopLeft" }} />
          {eac != null ? <ReferenceLine y={eac} stroke={WARNA.oranye} strokeDasharray="4 4" label={{ value: "Forecast EAC", fill: WARNA.oranye, fontSize: 10, position: "insideBottomLeft" }} /> : null}
          <Line type="monotone" dataKey="pv" name="Rencana (PV)" stroke={WARNA.biru} strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="ev" name="Nilai hasil (EV)" stroke="#A78BFA" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="ac" name="Realisasi (AC)" stroke={WARNA.hijau} strokeWidth={2.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BiayaProyekChart({ rows }: { rows: ProjectMetrics[] }) {
  if (!rows.length) return <Kosong judul="Tidak ada proyek" />;
  const data = rows.map((r) => ({ kode: r.kode, RAB: r.bac, Realisasi: r.ac, Forecast: r.eac }));
  return (
    <div className="h-64" data-testid="biaya-proyek-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          {GRID}
          <XAxis dataKey="kode" tick={{ ...SUMBU, fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v: number) => rupiahPendek(v).replace("Rp ", "")} tick={SUMBU} axisLine={false} tickLine={false} width={56} />
          <Tooltip contentStyle={TT} formatter={(v: number, n: string) => [v == null ? "Forecast belum tersedia" : rupiah(v), n]} />
          <Legend formatter={legenda} />
          <Bar dataKey="RAB" fill="#3E4C63" radius={[3, 3, 0, 0]} />
          <Bar dataKey="Realisasi" fill={WARNA.hijau} radius={[3, 3, 0, 0]} />
          <Bar dataKey="Forecast" fill={WARNA.oranye} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BulananChart({ data }: { data: BulanTotal[] }) {
  if (!data.length) return <Kosong judul="Belum ada biaya pada periode ini" />;
  return (
    <div className="h-64" data-testid="bulanan-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          {GRID}
          <XAxis dataKey="bulan" tickFormatter={labelPeriode} tick={SUMBU} axisLine={false} tickLine={false} minTickGap={8} />
          <YAxis tickFormatter={(v: number) => rupiahPendek(v).replace("Rp ", "")} tick={SUMBU} axisLine={false} tickLine={false} width={56} />
          <Tooltip contentStyle={TT} labelFormatter={(l: string) => labelPeriode(l)} formatter={(v: number) => [rupiah(v), "Realisasi"]} />
          <Bar dataKey="jumlah" fill={WARNA.biru} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function KomposisiDonut({ data }: { data: KategoriTotal[] }) {
  const isi = data.filter((d) => d.jumlah > 0);
  const total = isi.reduce((s, d) => s + d.jumlah, 0);
  if (!isi.length) return <Kosong judul="Belum ada biaya tercatat" />;
  return (
    <div className="flex items-center gap-4" data-testid="komposisi-donut">
      <div className="relative h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={isi} dataKey="jumlah" nameKey="label" innerRadius={52} outerRadius={78} paddingAngle={2} stroke="none">
              {isi.map((k) => <Cell key={k.kategori} fill={k.warna} />)}
            </Pie>
            <Tooltip contentStyle={TT} formatter={(v: number, n: string) => [rupiah(v), n]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <span className="font-mono text-sm font-semibold tabular-nums">{rupiahPendek(total)}</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2 text-xs">
        {isi.map((k) => (
          <li key={k.kategori} className="flex items-center justify-between gap-2" data-testid={`komposisi-${k.kategori}`}>
            <span className="flex min-w-0 items-center gap-2"><span className="size-2.5 shrink-0 rounded-sm" style={{ background: k.warna }} /><span className="truncate">{k.label}</span></span>
            <span className="font-mono tabular-nums text-muted-foreground">{persen((k.jumlah / total) * 100)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MarginChart({ rows }: { rows: ProjectMetrics[] }) {
  if (!rows.length) return <Kosong judul="Tidak ada proyek" />;
  const data = rows.map((r) => ({ kode: r.kode, "Budget Margin": r.budget_margin, "Forecast Margin": r.forecast_margin, "Target Margin": r.target_margin }));
  return (
    <div className="h-64" data-testid="margin-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
          {GRID}
          <XAxis dataKey="kode" tick={{ ...SUMBU, fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v: number) => `${v}%`} tick={SUMBU} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={TT} formatter={(v: number, n: string) => [v == null ? "Belum tersedia" : persen(v), n]} />
          <Legend formatter={legenda} />
          <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
          <Bar dataKey="Budget Margin" fill="#3E4C63" radius={[3, 3, 0, 0]} />
          <Bar dataKey="Forecast Margin" fill={WARNA.hijau} radius={[3, 3, 0, 0]} />
          <Bar dataKey="Target Margin" fill={WARNA.oranye} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
