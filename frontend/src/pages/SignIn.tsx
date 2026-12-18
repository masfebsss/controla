import { HardHat } from "lucide-react";
import { SignIn } from "@clerk/react";

const POIN = [
  "Susun RAB hierarkis — grup, sub-grup, item, volume & harga otomatis terhitung.",
  "Pantau realisasi biaya dan deviasi anggaran per item pekerjaan.",
  "Baca laba/rugi tiap proyek dari kokpit eksekutif.",
];

export default function SignInPage() {
  return (
    <div className="grid min-h-svh bg-[#0B0F17] text-foreground lg:grid-cols-2">
      <div className="hidden flex-col justify-between border-r border-white/8 bg-[#070A10] p-10 lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            <HardHat className="size-5" />
          </span>
          <div>
            <p className="text-sm font-bold tracking-tight">ProyekHub</p>
            <p className="text-[11px] text-muted-foreground">Kokpit Kontrol Proyek MEP</p>
          </div>
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Hybrid Project Control &amp; Executive Cockpit
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Untuk kontraktor instalasi MEP — spesialis proyek rumah sakit.
          </p>
          <ul className="mt-6 space-y-3">
            {POIN.map((p) => (
              <li key={p} className="flex items-start gap-2 text-sm text-slate-300">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
          RAB · Realisasi · Deviasi · Laba/Rugi
        </p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-[420px]">
          <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp />
        </div>
      </div>
    </div>
  );
}
