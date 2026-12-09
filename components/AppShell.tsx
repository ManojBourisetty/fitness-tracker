"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Apple, Dumbbell, House, LineChart, UserRound } from "lucide-react";
import { OfflineSupport } from "@/components/OfflineSupport";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthGate } from "@/components/AuthGate";
import { SetupWizard } from "@/components/SetupWizard";
import { useHydrated } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { isActiveStatus, startSync, syncConfigured, useSync } from "@/lib/sync";

const NAV = [
  { href: "/", label: "Today", icon: House },
  { href: "/workout", label: "Workout", icon: Dumbbell },
  { href: "/nutrition", label: "Nutrition", icon: Apple },
  { href: "/progress", label: "Progress", icon: LineChart },
  { href: "/profile", label: "Profile", icon: UserRound },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [storageError, setStorageError] = useState(false);

  // Loads the signed-in user's data (or this device's, without accounts) and starts syncing.
  useEffect(() => {
    startSync();
  }, []);

  useEffect(() => {
    const on = () => setStorageError(true);
    window.addEventListener("mfj-storage-error", on);
    return () => window.removeEventListener("mfj-storage-error", on);
  }, []);

  const status = useSync((s) => s.status);
  const hydrated = useHydrated();
  const onboarded = useStore((s) => s.profile.onboarded);
  // New accounts answer the setup questions first. Wait until the account's
  // saved data has arrived so a returning user on a new device never sees it.
  const ready = !syncConfigured || status === "synced" || status === "offline" || status === "error";
  // Once shown, the wizard stays up through background syncs until it's finished.
  const [setupOpen, setSetupOpen] = useState(false);
  const wantSetup = hydrated && onboarded === false && isActiveStatus(status);
  if (wantSetup && ready && !setupOpen) setSetupOpen(true);
  if (!wantSetup && setupOpen) setSetupOpen(false);
  const needsSetup = wantSetup && (ready || setupOpen);
  if (syncConfigured && !isActiveStatus(status)) {
    // Signed out (or still checking): only the sign-in screen, no app or data.
    return (
      <>
        <OfflineSupport />
        <AuthGate>{null}</AuthGate>
      </>
    );
  }

  if (needsSetup) {
    return (
      <>
        <OfflineSupport />
        <SetupWizard mode="new" />
      </>
    );
  }

  return (
    <div className="md:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-surface px-3 py-5 md:flex">
        <Link href="/" className="mb-6 flex items-center gap-2 px-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-fg">
            <Dumbbell className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-base font-bold leading-tight">My Fitness Journey</span>
        </Link>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(path, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors ${
                  active ? "bg-primary-soft text-primary-strong" : "text-muted hover:bg-surface-2 hover:text-text"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto px-1">
          <ThemeToggle />
          <p className="mt-3 px-2 text-xs text-faint">A fitness & wellness tracker, not a medical tool.</p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-bg/90 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur md:hidden">
          <span className="text-[15px] font-bold">My Fitness Journey</span>
          <ThemeToggle compact />
        </header>

        <OfflineSupport />

        {storageError && (
          <div role="alert" className="mx-4 mt-3 rounded-xl border border-danger bg-danger-soft p-3 text-sm text-danger md:mx-8">
            Your browser refused to save data (storage full or disabled). Export a backup from Profile and free up space.
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 md:px-8 md:pb-12 md:pt-8">
          <AuthGate>{children}</AuthGate>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur md:hidden">
        <ul className="grid grid-cols-5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(path, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? "text-primary" : "text-faint"}`}
                >
                  <Icon className="h-6 w-6" aria-hidden strokeWidth={active ? 2.4 : 2} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
