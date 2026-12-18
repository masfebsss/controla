import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import { dark } from "@clerk/ui/themes";
import type { ReactNode } from "react";

// Merek Clerk sekali di sini: menata sign-in, sign-up, dan menu pengguna
// dengan tema gelap kokpit + aksen magenta ProyekHub.
const appearance = {
  theme: dark,
  variables: {
    colorPrimary: "#E11D48",
    colorBackground: "#111827",
    colorForeground: "#F8FAFC",
    colorInput: "#0B0F17",
    colorInputForeground: "#F8FAFC",
    colorBorder: "rgba(255,255,255,0.12)",
    fontFamily: "'Plus Jakarta Sans Variable', sans-serif",
    borderRadius: "8px",
  },
  captcha: { theme: "dark" as const },
};

// Menjalankan Clerk dari konfigurasi runtime backend, jadi kunci produksi tak butuh rebuild.
// Harus berada di dalam <BrowserRouter> agar navigasi sign-in tidak memuat ulang halaman.
export default function ClerkAuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState<{
    enabled: boolean;
    publishable_key: string;
    proxy_url: string;
  } | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  // Retries while the backend restarts (e.g. right after provisioning): the app's
  // Clerk components crash if they ever render without <ClerkProvider>.
  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const cfg = await (await fetch("/api/clerk/config")).json();
        if (cfg.enabled) return cancelled || setConfig(cfg);
      } catch {
        // backend belum siap — coba lagi di bawah
      }
      if (cancelled) return;
      if (attempt >= 20) return setUnavailable(true);
      setTimeout(() => {
        void load(attempt + 1);
      }, 1500);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (unavailable)
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Layanan masuk sedang tidak tersedia. Muat ulang halaman untuk mencoba lagi.
      </p>
    );
  if (!config) return null;
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      routerPush={(to: string) => navigate(to)}
      routerReplace={(to: string) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}
