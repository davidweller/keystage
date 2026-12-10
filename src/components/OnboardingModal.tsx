"use client";

import { useState } from "react";
import { Clock, Compass, Palette, ShieldCheck, Sparkles } from "lucide-react";
import {
  CONSTELLATION_THEME_LIST,
  type ConstellationThemeId,
} from "@/lib/curriculum/themes";
import type { DemoTopic } from "@/lib/demo-data";
import { ThemeToggle } from "./ThemeToggle";

export const AVATAR_OPTIONS = [
  { id: "fox", emoji: "🦊", label: "Arctic Fox" },
  { id: "owl", emoji: "🦉", label: "Night Owl" },
  { id: "comet", emoji: "☄️", label: "Comet" },
  { id: "crystal", emoji: "🔮", label: "Starlight" },
  { id: "cat", emoji: "🐱", label: "Astronaut Cat" },
  { id: "butterfly", emoji: "🦋", label: "Morpho" },
] as const;

export type AvatarId = (typeof AVATAR_OPTIONS)[number]["id"];

interface Props {
  initialAvatarId: AvatarId;
  initialThemeId: ConstellationThemeId;
  initialBudgetMins: 10 | 15 | 20;
  starterTestOutTopic: DemoTopic | null;
  onComplete: (prefs: {
    avatarId: AvatarId;
    themeId: ConstellationThemeId;
    dailyBudgetMins: 10 | 15 | 20;
    launchTestOut: boolean;
  }) => void;
}

export function OnboardingModal({
  initialAvatarId,
  initialThemeId,
  initialBudgetMins,
  starterTestOutTopic,
  onComplete,
}: Props) {
  const [avatarId, setAvatarId] = useState<AvatarId>(initialAvatarId);
  const [themeId, setThemeId] = useState<ConstellationThemeId>(initialThemeId);
  const [dailyBudgetMins, setDailyBudgetMins] = useState<10 | 15 | 20>(
    initialBudgetMins
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs dark:bg-black/70">
      <div className="max-h-[92vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Welcome to Keystage</span>
            </div>
            <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100">
              Make your revision space yours
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              You choose what and how to revise. Your rough scratchpad and slips stay private—only unresolved flags and big-picture progress appear on the Parent Dashboard.
            </p>
          </div>
          <ThemeToggle />
        </div>

        {/* Step 1: Pick Avatar */}
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            1. Pick your avatar
          </p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {AVATAR_OPTIONS.map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => setAvatarId(av.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-xs font-semibold transition ${
                  avatarId === av.id
                    ? "border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/30 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200"
                    : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-indigo-400"
                }`}
              >
                <span className="text-2xl">{av.emoji}</span>
                <span className="text-[10px]">{av.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Step 2: Pick Constellation Theme */}
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Palette className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            2. Pick your skill-tree sky
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {CONSTELLATION_THEME_LIST.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  themeId === t.id
                    ? "border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/30 dark:border-indigo-400 dark:bg-indigo-500/15"
                    : "border-slate-200 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-indigo-400"
                }`}
              >
                <div
                  className="mb-2 h-8 w-full rounded-lg border border-black/10 dark:border-white/10"
                  style={{
                    background: `linear-gradient(120deg, ${t.bgGradientFrom}, ${t.bgGradientVia}, ${t.bgGradientTo})`,
                  }}
                />
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{t.name}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.tagline}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Step 3: Daily Time Goal */}
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            3. Choose your daily time budget
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { mins: 10 as const, label: "10 mins", note: "Light & easy" },
                { mins: 15 as const, label: "15 mins", note: "Balanced default" },
                { mins: 20 as const, label: "20 mins", note: "Exam build-up" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.mins}
                type="button"
                onClick={() => setDailyBudgetMins(opt.mins)}
                className={`rounded-xl border p-3 text-center transition ${
                  dailyBudgetMins === opt.mins
                    ? "border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/30 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200"
                    : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-indigo-400"
                }`}
              >
                <p className="text-sm font-bold">{opt.label}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{opt.note}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Actions: Quick Test Out Win or Explore Constellation */}
        <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-between dark:border-slate-800">
          {starterTestOutTopic ? (
            <button
              type="button"
              onClick={() =>
                onComplete({
                  avatarId,
                  themeId,
                  dailyBudgetMins,
                  launchTestOut: true,
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
            >
              <ShieldCheck className="h-4 w-4" />
              Quick Win: Test Out &ldquo;{starterTestOutTopic.title.slice(0, 26)}…&rdquo;
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={() =>
              onComplete({
                avatarId,
                themeId,
                dailyBudgetMins,
                launchTestOut: false,
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Compass className="h-4 w-4" />
            Explore My Skill Tree
          </button>
        </div>
      </div>
    </div>
  );
}
