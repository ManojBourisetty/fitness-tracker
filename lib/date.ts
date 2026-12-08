import type { IsoDate } from "@/lib/types";

export function toIso(d: Date): IsoDate {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function todayIso(): IsoDate {
  return toIso(new Date());
}

export function parseIso(iso: IsoDate): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: IsoDate, n: number): IsoDate {
  const d = parseIso(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

export function addMonths(iso: IsoDate, n: number): IsoDate {
  const d = parseIso(iso);
  d.setMonth(d.getMonth() + n);
  return toIso(d);
}

export function daysBetween(a: IsoDate, b: IsoDate): number {
  return Math.round((parseIso(b).getTime() - parseIso(a).getTime()) / 86400000);
}

export function weekday(iso: IsoDate): number {
  return parseIso(iso).getDay();
}

export function startOfWeek(iso: IsoDate): IsoDate {
  const wd = weekday(iso);
  return addDays(iso, wd === 0 ? -6 : 1 - wd);
}

export function weekDates(startIso: IsoDate): IsoDate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(startIso, i));
}

export function fmt(iso: IsoDate, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }): string {
  return parseIso(iso).toLocaleDateString(undefined, opts);
}

export function fmtLong(iso: IsoDate): string {
  return fmt(iso, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function isValidIso(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseIso(s).getTime());
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
