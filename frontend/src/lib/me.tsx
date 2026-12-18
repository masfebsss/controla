import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { SignOutButton } from "@clerk/react";
import { HardHat } from "lucide-react";

import { ApiError, apiGet } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { Me } from "@/types/proyekhub";

const MeContext = createContext<Me | null>(null);

export function useMe(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error("useMe di luar AksesGate");
  return me;
}

export const useIsAdmin = () => useMe().role === "admin";

/** Pesan galat ramah dari ApiError FastAPI ({detail: string | [...]}) */
export function pesanGalat(e: unknown): string {
  if (e instanceof ApiError) {
    const d = (e.body as { detail?: unknown } | null)?.detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d) && d[0] && typeof d[0] === "object" && "msg" in d[0]) {
      return String((d[0] as { msg: string }).msg).replace(/^Value error, /, "");
    }
    return `Permintaan gagal (${e.status})`;
  }
  return "Terjadi kesalahan jaringan";
}

/** Hanya akun yang diundang Admin yang dapat masuk ke aplikasi. */
export default function AksesGate({ children }: { children: ReactNode }) {
  const { data, error, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<Me>("/me"),
    retry: (n, e) => !(e instanceof ApiError && e.status === 403) && n < 2,
  });

  if (isLoading) return <div className="min-h-svh bg-background" data-testid="akses-loading" />;
  if (error || !data) {
    const belumDiundang = error instanceof ApiError && error.status === 403;
    return (
      <div className="grid min-h-svh place-items-center bg-background p-6" data-testid="akses-ditolak">
        <div className="max-w-md rounded-xl border border-white/8 bg-card p-8 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-lg bg-primary/15 text-blue-400">
            <HardHat className="size-6" />
          </span>
          <h1 className="mt-4 text-lg font-semibold">
            {belumDiundang ? "Akun Anda belum diundang" : "Tidak dapat memuat akun"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {belumDiundang
              ? "ProyekHub hanya dapat diakses oleh pengguna yang diundang Admin. Minta Admin menambahkan email Anda, lalu masuk kembali."
              : pesanGalat(error)}
          </p>
          <SignOutButton>
            <Button variant="outline" className="mt-6" data-testid="akses-keluar-button">
              Keluar
            </Button>
          </SignOutButton>
        </div>
      </div>
    );
  }
  return <MeContext.Provider value={data}>{children}</MeContext.Provider>;
}
