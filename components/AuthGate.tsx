"use client";

import type { ReactNode } from "react";
import { Dumbbell } from "lucide-react";
import { ChooseCopy, SignInForm } from "@/components/SyncCard";
import { Card, Loading } from "@/components/ui";
import { isActiveStatus, syncConfigured, useSync } from "@/lib/sync";

/**
 * With accounts switched on, nothing is shown until someone signs in, and
 * then only their own data. In single-device mode this renders children as-is.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const status = useSync((s) => s.status);
  if (!syncConfigured) return <>{children}</>;
  if (status === "loading") {
    return (
      <div className="mx-auto max-w-md px-4 pt-24">
        <Loading label="Signing you in…" />
      </div>
    );
  }
  if (!isActiveStatus(status)) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-fg">
            <Dumbbell className="h-6 w-6" aria-hidden />
          </span>
          <div>
            <h1 className="text-xl font-bold leading-tight">My Fitness Journey</h1>
            <p className="text-sm text-muted">Sign in to see your plan and progress.</p>
          </div>
        </div>
        <Card>
          <SignInForm />
        </Card>
        <p className="mt-4 text-xs text-faint">Each account only ever sees its own data. A fitness & wellness tracker, not a medical tool.</p>
      </div>
    );
  }
  return (
    <>
      {status === "choose" && (
        <div className="mx-4 mt-3 md:mx-8">
          <Card>
            <ChooseCopy />
          </Card>
        </div>
      )}
      {children}
    </>
  );
}
