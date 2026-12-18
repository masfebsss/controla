import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Pencil } from "lucide-react";

import { apiDelete, apiGet, apiPatch } from "@/lib/api";
import { pesanGalat, useIsAdmin } from "@/lib/me";
import { persen, rupiah, tanggal } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AppShell from "@/components/layout/AppShell";
import RabBuilder from "@/components/rab/RabBuilder";
import FormProyek from "@/components/projects/FormProyek";
import KpiGroups, { dariProyek } from "@/components/dashboard/KpiGroups";
import ProgressPanel from "@/components/panels/ProgressPanel";
import SchedulePanel from "@/components/panels/SchedulePanel";
import CostPanel from "@/components/panels/CostPanel";
import ForecastPanel, { HistoryPanel } from "@/components/panels/ForecastPanel";
import { SCurveChart } from "@/components/charts/Charts";
import { DemoBadge, Galat, JudulKartu, Kartu, ProgressTrack, Skeleton, StatusBadge, TombolHapus } from "@/components/shared/Bits";
import type { PayloadProyek, ProjectSummary } from "@/types/proyekhub";

const TABS = [["ringkasan", "Executive Summary"], ["rab", "BOQ / RAB"], ["progres", "Progress Fisik"], ["jadwal", "Schedule"], ["biaya", "Biaya Aktual"], ["forecast", "Forecast & Profitability"], ["riwayat", "Project History"]] as const;

export default function ProjectDetail() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get("tab") ?? "ringkasan";
  const qc = useQueryClient();
  const navigate = useNavigate();
  const admin = useIsAdmin();
  const [ubahOpen, setUbahOpen] = useState(false);

  const { data: s, isLoading, isError } = useQuery({
    queryKey: ["summary", projectId, "bulan"],
    queryFn: () => apiGet<ProjectSummary>(`/projects/${projectId}/summary`),
    enabled: !!projectId,
  });
  const segarkan = () => qc.invalidateQueries({ predicate: (q) => ["dashboard", "projects"].includes(String(q.queryKey[0])) || q.queryKey.includes(projectId) });

  const ubah = useMutation({
    mutationFn: (payload: PayloadProyek) => apiPatch(`/projects/${projectId}`, payload),
    onSuccess: () => { void segarkan(); toast.success("Proyek diperbarui"); setUbahOpen(false); },
    onError: (e) => toast.error(pesanGalat(e)),
  });
  const hapus = useMutation({
    mutationFn: () => apiDelete(`/projects/${projectId}`),
    onSuccess: () => { void segarkan(); toast.success("Proyek dihapus (tersimpan di arsip audit)"); navigate("/projects"); },
    onError: (e) => toast.error(pesanGalat(e)),
  });

  return (
    <AppShell>
      <Link to="/projects" data-testid="detail-back-link" className="text-xs text-muted-foreground hover:text-foreground">← Daftar Proyek</Link>
      {isLoading ? <Skeleton className="mt-4 h-40" testid="detail-skeleton" /> : isError || !s ? <div className="mt-4"><Galat /></div> : (
        <>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-blue-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-blue-300">{s.project.kode}</span>
                <StatusBadge status={s.project.status} /><DemoBadge show={s.project.is_demo} />
              </div>
              <h1 data-testid="detail-title" className="mt-2 max-w-4xl text-2xl font-bold tracking-tight">{s.project.nama}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {[s.project.klien, s.project.lokasi, s.project.sistem, s.project.project_manager && `PM ${s.project.project_manager}`].filter(Boolean).join(" · ")}
                {" · "}{tanggal(s.project.tanggal_mulai)} – {tanggal(s.project.tanggal_target)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" data-testid="detail-edit-button" onClick={() => setUbahOpen(true)}><Pencil className="size-4" /> Ubah</Button>
              {admin ? <TombolHapus ariaLabel={`Hapus proyek ${s.project.kode}`} testid="detail-delete-button" onConfirm={() => hapus.mutate()} /> : null}
            </div>
          </div>

          <Tabs value={tab} onValueChange={(v: string) => setSp({ tab: v }, { replace: true })} className="mt-6">
            <TabsList className="flex-wrap">
              {TABS.map(([v, l]) => <TabsTrigger key={v} value={v} data-testid={`tab-trigger-${v}`}>{l}</TabsTrigger>)}
            </TabsList>
            <TabsContent value="ringkasan" className="mt-4 space-y-6" data-testid="tab-ringkasan">
              <KpiGroups d={dariProyek(s.metrik)} />
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <Kartu><JudulKartu judul="S-Curve" /><SCurveChart data={s.s_curve} /></Kartu>
                <Kartu testid="detail-grup-card"><JudulKartu judul="Grup Pekerjaan" sub="Nilai, bobot, realisasi & progres" />
                  <div className="space-y-4">{s.groups.map((g) => (
                    <div key={g.id} data-testid={`detail-grup-${g.kode}`}>
                      <div className="flex justify-between gap-2 text-sm"><span><span className="mr-2 font-mono text-xs text-blue-300">{g.kode}</span>{g.nama}</span><span className="font-mono tabular-nums">{rupiah(g.total)}</span></div>
                      <p className="mb-1.5 font-mono text-[11px] text-muted-foreground">Bobot {persen(g.bobot)} · Realisasi {rupiah(g.realisasi)}</p>
                      <ProgressTrack plan={g.progres_plan} aktual={g.progres_aktual} testid={`detail-grup-progress-${g.kode}`} />
                    </div>))}</div>
                </Kartu>
              </div>
            </TabsContent>
            <TabsContent value="rab" className="mt-4"><RabBuilder projectId={projectId} /></TabsContent>
            <TabsContent value="progres" className="mt-4"><ProgressPanel projectId={projectId} /></TabsContent>
            <TabsContent value="jadwal" className="mt-4"><SchedulePanel projectId={projectId} /></TabsContent>
            <TabsContent value="biaya" className="mt-4"><CostPanel projectId={projectId} /></TabsContent>
            <TabsContent value="forecast" className="mt-4"><ForecastPanel projectId={projectId} /></TabsContent>
            <TabsContent value="riwayat" className="mt-4"><HistoryPanel projectId={projectId} /></TabsContent>
          </Tabs>
          <FormProyek open={ubahOpen} onOpenChange={setUbahOpen} initial={s.project} onSubmit={(p) => ubah.mutate(p)} pending={ubah.isPending} testid="project-edit-dialog" />
        </>
      )}
    </AppShell>
  );
}
