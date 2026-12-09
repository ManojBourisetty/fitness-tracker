"use client";

import { useState } from "react";
import { Cloud, CloudOff, Download, LogOut, RefreshCw } from "lucide-react";
import { Button, Card, CardTitle, Field, Input, Notice } from "@/components/ui";
import { fmt } from "@/lib/date";
import { choose, discardReplacedCopy, hasLoggedData, replacedCopy, sendMagicLink, signOut, syncConfigured, syncNow, useSync, verifyCode } from "@/lib/sync";

const fmtWhen = (iso: string) => `${fmt(iso.slice(0, 10), { month: "short", day: "numeric" })}, ${new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;

export function SyncCard() {
  const st = useSync();
  if (!syncConfigured) {
    return (
      <Card>
        <CardTitle icon={CloudOff}>Account</CardTitle>
        <p className="text-[15px] text-muted">Accounts aren&apos;t switched on for this site yet, so data stays on this device. Use Export backup below to move it.</p>
      </Card>
    );
  }
  return (
    <Card>
      <span id="sync" className="block -translate-y-20" aria-hidden />
      <CardTitle icon={Cloud}>Account</CardTitle>
      {st.status === "signed-out" ? <SignInForm /> : <SignedIn />}
      {st.hasReplacedCopy && <ReplacedCopy />}
    </Card>
  );
}

export function SignInForm({ intro = true }: { intro?: boolean }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {intro && (
        <p className="text-[15px] text-muted">
          Sign in with your email. Your data is saved to your account and shows up on any device you sign in on. No password: we email you a sign-in link and code.
        </p>
      )}
      {!sent ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await sendMagicLink(email.trim());
              setSent(true);
            });
          }}
        >
          <div className="min-w-[14rem] flex-1">
            <Field label="Email" htmlFor="sync-email">
              <Input id="sync-email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" disabled={busy || !email.includes("@")}>
            {busy ? "Sending…" : "Email me a sign-in link"}
          </Button>
        </form>
      ) : (
        <div className="space-y-3">
          <Notice tone="success">
            Check <strong>{email}</strong> and open the link on this device. Using the app from your home screen? Type the 6-digit code from the email here instead, since the link may open in your browser.
          </Notice>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => verifyCode(email.trim(), code.trim()));
            }}
          >
            <div className="w-40">
              <Field label="Code from email" htmlFor="sync-code">
                <Input id="sync-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
              </Field>
            </div>
            <Button type="submit" disabled={busy || code.length < 6}>
              Sign in
            </Button>
            <Button type="button" variant="ghost" onClick={() => setSent(false)}>
              Use a different email
            </Button>
          </form>
        </div>
      )}
      {err && (
        <p className="text-sm text-danger" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

export function ChooseCopy() {
  const st = useSync();
  const [busy, setBusy] = useState(false);
  if (st.status !== "choose" || !st.choice) return null;
  const remoteLogged = hasLoggedData(st.choice.data);
  const pick = (k: "cloud" | "device") => {
    setBusy(true);
    choose(k).finally(() => setBusy(false));
  };
  return (
    <div className="space-y-3">
      <Notice tone="warn" title="This device and your account have different data">
        Your account already has data{remoteLogged ? "" : " (mostly empty)"}, last saved {fmtWhen(st.choice.updated_at)}. This device also has data saved before you signed in. Which copy should be kept? The other one stays on this device so you can download it from Profile.
      </Notice>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => pick("cloud")}>
          Use my account&apos;s data
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => pick("device")}>
          Use this device&apos;s data
        </Button>
      </div>
    </div>
  );
}

function SignedIn() {
  const st = useSync();
  const [busy, setBusy] = useState(false);
  if (st.status === "choose") return <p className="text-[15px] text-muted">Choose which copy to keep using the prompt at the top of the page.</p>;

  const label =
    st.status === "syncing"
      ? "Syncing…"
      : st.status === "offline"
        ? "Offline. Changes are saved here and sync when you're back online."
        : st.status === "error"
          ? `Couldn't sync: ${st.error ?? "unknown error"}. Your data is safe on this device; it will retry.`
          : st.lastSyncedAt
            ? `Synced ${fmtWhen(st.lastSyncedAt)}`
            : "Connected";

  const doSignOut = async () => {
    if (!confirm("Sign out? Your data stays in your account and is removed from this device.")) return;
    setBusy(true);
    try {
      if (!(await signOut())) {
        if (confirm("Some changes haven't reached your account yet (you may be offline). Sign out anyway and lose them?")) await signOut(true);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-[15px]">
        Signed in as <strong data-testid="account-email">{st.email}</strong>.
      </p>
      <p className={`text-sm ${st.status === "error" ? "text-danger" : "text-muted"}`} aria-live="polite" data-testid="sync-status">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={st.status === "syncing" || busy} onClick={() => void syncNow()}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Sync now
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => void doSignOut()}>
          <LogOut className="h-4 w-4" aria-hidden /> Sign out
        </Button>
      </div>
      <p className="text-xs text-faint">Your data is saved to your account and on this device (so the app works offline). Changes upload a couple of seconds after you make them. If two devices edit at the same time, the latest edit wins and the other copy is kept below.</p>
    </div>
  );
}

function ReplacedCopy() {
  const c = replacedCopy();
  if (!c) return null;
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(c.data)], { type: "application/json" }));
    a.download = `my-fitness-journey-replaced-${c.savedAt.slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  };
  return (
    <div className="mt-4 rounded-xl border border-border p-3 text-sm">
      <p className="text-muted">
        A copy replaced during sync on {fmtWhen(c.savedAt)} is kept on this device. Download it to restore with Restore backup, if needed.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={download}>
          <Download className="h-4 w-4" aria-hidden /> Download replaced copy
        </Button>
        <Button size="sm" variant="ghost" onClick={() => confirm("Delete the replaced copy from this device?") && discardReplacedCopy()}>
          Discard
        </Button>
      </div>
    </div>
  );
}
