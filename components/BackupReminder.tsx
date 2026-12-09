"use client";

import Link from "next/link";
import { DatabaseBackup, X } from "lucide-react";
import { addDays, daysBetween } from "@/lib/date";
import { useStore } from "@/lib/store";
import { useSync } from "@/lib/sync";

/**
 * Data lives only in this browser (Safari can clear it for sites not opened in
 * a while), so nudge for a backup once there's something worth losing.
 */
export function BackupReminder({ today }: { today: string }) {
  const last = useStore((s) => s.settings.lastBackupAt);
  const snoozed = useStore((s) => s.settings.backupReminderSnoozedUntil);
  const update = useStore((s) => s.updateSettings);
  const entries = useStore((s) => s.measurements.length + Object.keys(s.workoutLogs).length + s.labs.filter((l) => !l.isBaseline).length + s.scans.filter((x) => !x.isOriginal).length);
  const syncedAt = useSync((x) => (x.status === "synced" || x.status === "syncing" || x.status === "offline" ? x.lastSyncedAt : undefined));
  if (entries < 3) return null;
  // Synced to the cloud recently: a backup file isn't urgent.
  if (syncedAt && daysBetween(syncedAt.slice(0, 10), today) < 14) return null;
  if (snoozed && snoozed > today) return null;
  const age = last ? daysBetween(last.slice(0, 10), today) : null;
  if (age != null && age < 14) return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-warn-border bg-warn-soft p-3 text-[15px]">
      <DatabaseBackup className="h-5 w-5 shrink-0 text-warn" aria-hidden />
      <Link href="/profile#backup" className="min-w-0 flex-1">
        <strong>{age == null ? "You haven't backed up yet." : `Last backup was ${age} days ago.`}</strong> Your data is stored only on this phone — tap to export a backup.
      </Link>
      <button
        type="button"
        onClick={() => update({ backupReminderSnoozedUntil: addDays(today, 7) })}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface"
        aria-label="Remind me in a week"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
