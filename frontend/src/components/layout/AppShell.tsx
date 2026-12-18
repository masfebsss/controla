import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { CalendarRange, ClipboardList, FileSpreadsheet, HardHat, LayoutDashboard, ReceiptText, Settings2, TrendingUp, Building2 } from "lucide-react";
import { UserButton } from "@clerk/react";

import { cn } from "@/lib/utils";
import { useMe } from "@/lib/me";

const NAV = [
  { to: "/", label: "Dashboard Eksekutif", ikon: LayoutDashboard, testid: "nav-dashboard" },
  { to: "/projects", label: "Proyek", ikon: Building2, testid: "nav-projects" },
  { to: "/progress", label: "Progress", ikon: TrendingUp, testid: "nav-progress" },
  { to: "/schedule", label: "Schedule", ikon: CalendarRange, testid: "nav-schedule" },
  { to: "/rab", label: "BOQ / RAB", ikon: FileSpreadsheet, testid: "nav-rab" },
  { to: "/biaya", label: "Biaya Aktual", ikon: ReceiptText, testid: "nav-biaya" },
  { to: "/forecast", label: "Forecast & Laba", ikon: ClipboardList, testid: "nav-forecast" },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const menu = me.role === "admin" ? [...NAV, { to: "/admin", label: "Admin", ikon: Settings2, testid: "nav-admin" }] : NAV;
  const kelas = ({ isActive }: { isActive: boolean }) =>
    cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150 ease-out",
      isActive ? "bg-blue-500/12 font-medium text-foreground ring-1 ring-blue-500/25" : "text-muted-foreground hover:bg-white/5 hover:text-foreground");

  return (
    <div className="min-h-svh bg-background text-foreground">
      <aside data-testid="app-sidebar" className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-white/8 bg-[#070A10] lg:flex">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <span className="grid size-9 place-items-center rounded-lg bg-rose-600 text-white"><HardHat className="size-5" /></span>
          <div>
            <p className="text-sm font-bold tracking-tight">ProyekHub</p>
            <p className="text-[11px] text-muted-foreground">Kokpit Kontrol Proyek MEP</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-2">
          {menu.map(({ to, label, ikon: Ikon, testid }) => (
            <NavLink key={to} to={to} end={to === "/"} data-testid={testid} className={kelas}>
              <Ikon className="size-4" />{label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/8 px-5 py-4 text-[11px] leading-relaxed text-muted-foreground">
          <p className="truncate" data-testid="sidebar-user-email">{me.email}</p>
          <p className="font-mono uppercase tracking-widest" data-testid="sidebar-user-role">{me.role}</p>
        </div>
      </aside>

      <div className="lg:pl-60">
        <header data-testid="top-bar" className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#0B0F17]/85 shadow-md backdrop-blur-xl">
          <div className="flex h-14 items-center justify-between gap-3 px-4 lg:px-6">
            <div className="flex items-center gap-2 lg:hidden">
              <span className="grid size-7 place-items-center rounded-md bg-rose-600 text-white"><HardHat className="size-4" /></span>
              <span className="text-sm font-bold tracking-tight">ProyekHub</span>
            </div>
            <div className="hidden font-mono text-xs uppercase tracking-widest text-muted-foreground lg:block">
              Progres · Biaya · Forecast · Laba/Rugi
            </div>
            <UserButton />
          </div>
          <nav className="flex gap-1 overflow-x-auto border-t border-white/8 px-2 py-1.5 lg:hidden">
            {menu.map(({ to, label, testid }) => (
              <NavLink key={to} to={to} end={to === "/"} data-testid={`${testid}-mobile`}
                className={({ isActive }) => cn("shrink-0 rounded-md px-3 py-1.5 text-xs transition-colors", isActive ? "bg-blue-500/15 font-medium text-foreground" : "text-muted-foreground")}>
                {label}
              </NavLink>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-[1440px] px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
