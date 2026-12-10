"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";
import type { ColorMode } from "@/lib/theme";

const OPTIONS: Array<{
  id: ColorMode;
  label: string;
  Icon: typeof Sun;
}> = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "system", label: "System", Icon: Monitor },
  { id: "dark", label: "Dark", Icon: Moon },
];

interface Props {
  variant?: "compact" | "labeled";
}

export function ThemeToggle({ variant = "compact" }: Props) {
  const { mode, mounted, setMode } = useTheme();
  const activeMode = mounted ? mode : "system";

  return (
    <div
      role="group"
      aria-label="Colour theme"
      className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/90"
    >
      {OPTIONS.map(({ id, label, Icon }) => {
        const active = activeMode === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            aria-pressed={active}
            title={`${label} mode`}
            className={`inline-flex items-center justify-center gap-1 rounded-lg transition ${
              variant === "labeled"
                ? "px-2.5 py-1.5 text-xs font-semibold"
                : "h-7 w-7"
            } ${
              active
                ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {variant === "labeled" ? (
              <span>{label}</span>
            ) : (
              <span className="sr-only">{label} mode</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
