"use client";

import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { useHydrated } from "@/lib/hooks";

const OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
] as const;

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  const mounted = useHydrated();
  const current = mounted ? theme : undefined;

  if (compact) {
    const idx = OPTIONS.findIndex((o) => o.value === current);
    const next = OPTIONS[(idx + 1) % OPTIONS.length];
    const Cur = OPTIONS[idx]?.icon ?? Monitor;
    return (
      <button
        onClick={() => setTheme(next.value)}
        className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface-2"
        aria-label={`Theme: ${OPTIONS[idx]?.label ?? "Auto"}. Switch to ${next.label}`}
      >
        <Cur className="h-5 w-5" aria-hidden />
      </button>
    );
  }

  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          role="radio"
          aria-checked={current === value}
          onClick={() => setTheme(value)}
          className={`flex min-h-10 items-center justify-center gap-1 rounded-lg text-xs font-semibold ${
            current === value ? "bg-surface text-text shadow-sm" : "text-muted"
          }`}
        >
          <Icon className="h-4 w-4" aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}
