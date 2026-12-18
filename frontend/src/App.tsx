import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Show } from "@clerk/react";

import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import ModulPage from "@/components/layout/ModulPage";
import RabBuilder from "@/components/rab/RabBuilder";
import ProgressPanel from "@/components/panels/ProgressPanel";
import SchedulePanel from "@/components/panels/SchedulePanel";
import CostPanel from "@/components/panels/CostPanel";
import ForecastPanel from "@/components/panels/ForecastPanel";
import { Toaster } from "@/components/ui/sonner";
import AksesGate, { useIsAdmin } from "@/lib/me";
import AdminPage from "@/pages/Admin";
import Dashboard from "@/pages/Dashboard";
import Projects from "@/pages/Projects";
import ProjectDetail from "@/pages/ProjectDetail";
import SignInPage from "@/pages/SignIn";
import SignUpPage from "@/pages/SignUp";

// Masuk (Clerk) → harus akun undangan (AksesGate, /api/me) → halaman.
function Terlindungi({ children }: { children: ReactNode }) {
  return (
    <>
      <Show when="signed-in"><AksesGate>{children}</AksesGate></Show>
      <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
    </>
  );
}

function HanyaAdmin({ children }: { children: ReactNode }) {
  return useIsAdmin() ? <>{children}</> : <Navigate to="/" replace />;
}

const MODUL = [
  { path: "/progress", judul: "Progress Fisik", deskripsi: "Survei progres per item BOQ, histori, dan S-Curve proyek.", tab: "progres", render: (id: string) => <ProgressPanel projectId={id} /> },
  { path: "/schedule", judul: "Schedule Control", deskripsi: "Jadwal item BOQ, dependensi, Gantt chart, keterlambatan & SPI.", tab: "jadwal", render: (id: string) => <SchedulePanel projectId={id} /> },
  { path: "/rab", judul: "BOQ / RAB", deskripsi: "Grup → sub-grup → item: volume, harga, bobot, jadwal, realisasi.", tab: "rab", render: (id: string) => <RabBuilder projectId={id} /> },
  { path: "/biaya", judul: "Biaya Aktual", deskripsi: "Catat realisasi biaya per kategori dan item BOQ, pantau anggaran.", tab: "biaya", render: (id: string) => <CostPanel projectId={id} /> },
  { path: "/forecast", judul: "Forecast & Profitability", deskripsi: "Forecast cost at completion, addendum, dan proyeksi laba realistis.", tab: "forecast", render: (id: string) => <ForecastPanel projectId={id} /> },
];

export default function App() {
  return (
    <ClerkAuthProvider>
      <Routes>
        <Route path="/sign-in/*" element={<SignInPage />} />
        <Route path="/sign-up/*" element={<SignUpPage />} />
        <Route path="/" element={<Terlindungi><Dashboard /></Terlindungi>} />
        <Route path="/projects" element={<Terlindungi><Projects /></Terlindungi>} />
        <Route path="/projects/:projectId" element={<Terlindungi><ProjectDetail /></Terlindungi>} />
        {MODUL.map(({ path, ...m }) => <Route key={path} path={path} element={<Terlindungi><ModulPage {...m} /></Terlindungi>} />)}
        <Route path="/admin" element={<Terlindungi><HanyaAdmin><AdminPage /></HanyaAdmin></Terlindungi>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </ClerkAuthProvider>
  );
}
