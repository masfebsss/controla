import { useEffect } from "react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

import { apiGet } from "@/lib/api";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AppShell from "@/components/layout/AppShell";
import { Galat, Kosong, Skeleton } from "@/components/shared/Bits";
import type { Project } from "@/types/proyekhub";

/** Halaman modul (Progress, Schedule, BOQ/RAB, Biaya, Forecast): pilih proyek → panel terintegrasi. */
export default function ModulPage({ judul, deskripsi, tab, render }: {
  judul: string;
  deskripsi: string;
  tab: string;
  render: (projectId: string) => ReactNode;
}) {
  const [sp, setSp] = useSearchParams();
  const { data: projects, isLoading, isError } = useQuery({ queryKey: ["projects"], queryFn: () => apiGet<Project[]>("/projects") });
  const dipilih = sp.get("project");
  const aktif = projects?.find((p) => p.id === dipilih) ?? projects?.[0];

  useEffect(() => {
    if (aktif && aktif.id !== dipilih) setSp({ project: aktif.id }, { replace: true });
  }, [aktif, dipilih, setSp]);

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{judul}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{deskripsi}</p>
        </div>
        {projects && projects.length > 0 ? (
          <div className="flex items-center gap-2">
            <Select value={aktif?.id ?? ""} onValueChange={(v: string) => setSp({ project: v })}>
              <SelectTrigger className="w-80 max-w-[80vw]" data-testid="modul-project-picker">
                <SelectValue>{() => (aktif ? `${aktif.kode} · ${aktif.nama}` : "Pilih proyek")}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.kode} · {p.nama}</SelectItem>)}
              </SelectContent>
            </Select>
            {aktif ? (
              <Link to={`/projects/${aktif.id}?tab=${tab}`} data-testid="modul-open-detail" className="inline-flex items-center gap-1 text-xs text-blue-400 hover:underline">
                Detail <ArrowUpRight className="size-3.5" />
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="mt-6">
        {isLoading ? <Skeleton className="h-60" /> : isError ? <Galat /> : !aktif ? (
          <Kosong judul="Belum ada proyek" deskripsi="Buat proyek terlebih dahulu dari menu Proyek." />
        ) : <div key={aktif.id}>{render(aktif.id)}</div>}
      </div>
    </AppShell>
  );
}
