"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SetupWizard } from "@/components/SetupWizard";
import { Loading } from "@/components/ui";
import { useHydrated } from "@/lib/hooks";

export default function UpdatePlanPage() {
  const hydrated = useHydrated();
  const router = useRouter();
  if (!hydrated) return <Loading />;
  return (
    <div>
      <Link href="/profile" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Profile
      </Link>
      <p className="mt-2 text-sm text-muted">Change your answers to recalculate calories, macros, meals and workouts. Your history and program start date stay the same.</p>
      <SetupWizard mode="update" onDone={() => router.push("/")} />
    </div>
  );
}
