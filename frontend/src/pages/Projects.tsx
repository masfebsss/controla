import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ChevronRight, Plus } from "lucide-react";

import { apiGet, apiPost } from "@/lib/api";
import { rupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AppShell from "@/components/layout/AppShell";
import FormProyek from "@/components/projects/FormProyek";
import { pesanGalat } from "@/lib/me";
import { DemoBadge, Galat, Kosong, StatusBadge } from "@/components/shared/Bits";
import type { PayloadProyek, Project, StatusProyek } from "@/types/proyekhub";

type Filter = "semua" | StatusProyek;

export default function Projects() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>("semua");
  const [buatOpen, setBuatOpen] = useState(false);

  const { data: projects, isLoading, isError } = useQuery({
    queryKey: ["projects"],
    queryFn: () => apiGet<Project[]>("/projects"),
  });

  const buat = useMutation({
    mutationFn: (payload: PayloadProyek) => apiPost<Project>("/projects", payload),
    onSuccess: (p) => {
      void qc.invalidateQueries({ queryKey: ["projects"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(`Proyek ${p.kode} berhasil dibuat`);
      setBuatOpen(false);
      navigate(`/projects/${p.id}`);
    },
    onError: (e) => toast.error(pesanGalat(e)),
  });

  const daftar = (projects ?? []).filter((p) => filter === "semua" || p.status === filter);

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Registry Proyek</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Semua proyek instalasi MEP rumah sakit yang Anda kelola.
          </p>
        </div>
        <Button data-testid="projects-create-button" onClick={() => setBuatOpen(true)}>
          <Plus className="size-4" /> Buat Proyek
        </Button>
      </div>

      <div className="mt-5">
        <Tabs value={filter} onValueChange={(v: string) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="semua" data-testid="filter-semua">Semua</TabsTrigger>
            <TabsTrigger value="perencanaan" data-testid="filter-perencanaan">Perencanaan</TabsTrigger>
            <TabsTrigger value="berjalan" data-testid="filter-berjalan">Berjalan</TabsTrigger>
            <TabsTrigger value="selesai" data-testid="filter-selesai">Selesai</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="mt-4 rounded-lg border border-white/8 bg-card" data-testid="projects-table">
        {isLoading ? (
          <div className="h-40 animate-pulse rounded-lg bg-white/5" data-testid="projects-skeleton" />
        ) : isError && !projects ? (
          <div className="p-4">
            <Galat />
          </div>
        ) : daftar.length === 0 ? (
          <div className="p-4">
            <Kosong
              judul={filter === "semua" ? "Belum ada proyek" : "Tidak ada proyek pada status ini"}
              deskripsi="Klik 'Buat Proyek' untuk mendaftarkan proyek pertama Anda."
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                <TableHead>Nama Proyek</TableHead>
                <TableHead>Lokasi / PM</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Nilai Kontrak</TableHead>
                <TableHead className="w-16" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {daftar.map((p) => (
                <TableRow
                  key={p.id}
                  data-testid={`project-row-${p.kode}`}
                  className="cursor-pointer"
                  onClick={() => navigate(`/projects/${p.id}`)}
                >
                  <TableCell className="font-mono text-xs"><span className="flex items-center gap-1.5">{p.kode}<DemoBadge show={p.is_demo} /></span></TableCell>
                  <TableCell>
                    <p className="text-sm font-medium">{p.nama}</p>
                    {p.klien ? <p className="text-xs text-muted-foreground">{p.klien}</p> : null}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{p.lokasi || "—"}{p.project_manager ? <p className="text-[11px]">PM {p.project_manager}</p> : null}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{rupiah(p.nilai_kontrak)}</TableCell>
                  <TableCell>
                    <Link
                      to={`/projects/${p.id}`}
                      data-testid={`project-open-${p.kode}`}
                      className="flex justify-end text-muted-foreground"
                      aria-label={`Buka proyek ${p.kode}`}
                    >
                      <ChevronRight className="size-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <FormProyek
        open={buatOpen}
        onOpenChange={setBuatOpen}
        onSubmit={(payload) => buat.mutate(payload)}
        pending={buat.isPending}
        testid="project-create-dialog"
      />
    </AppShell>
  );
}
