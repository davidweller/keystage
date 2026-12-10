"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { MathfieldElement } from "mathlive";

export interface MathLiveInputHandle {
  insert: (latexSnippet: string, plainSnippet?: string) => void;
  backspace: () => void;
  clear: () => void;
  focus: () => void;
  setValue: (val: string) => void;
  toggleVirtualKeyboard: () => void;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  plainMode?: boolean;
  ariaLabel?: string;
}

let mathliveConfigured = false;

export const MathLiveInput = forwardRef<MathLiveInputHandle, Props>(
  function MathLiveInput(
    {
      value,
      onChange,
      onSubmit,
      placeholder = "Type your answer...",
      plainMode = false,
      ariaLabel = "Math answer input",
    },
    ref
  ) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const mfRef = useRef<MathfieldElement | null>(null);
    const plainInputRef = useRef<HTMLInputElement | null>(null);
    const onChangeRef = useRef(onChange);
    const onSubmitRef = useRef(onSubmit);
    const latestValueRef = useRef(value);
    const [ready, setReady] = useState(false);

    onChangeRef.current = onChange;
    onSubmitRef.current = onSubmit;
    latestValueRef.current = value;

    // Dynamically import mathlive on client & mount <math-field>
    useEffect(() => {
      if (plainMode) {
        mfRef.current = null;
        return;
      }

      let cancelled = false;
      let mountedEl: MathfieldElement | null = null;

      async function init() {
        const mod = await import("mathlive");
        if (cancelled) return;

        const MFClass = mod.MathfieldElement;
        if (!mathliveConfigured && MFClass) {
          MFClass.fontsDirectory = "/mathlive/fonts";
          MFClass.soundsDirectory = null;
          mathliveConfigured = true;
        }

        const host = hostRef.current;
        if (!host) return;
        host.innerHTML = "";

        const mf = new MFClass();
        mf.mathVirtualKeyboardPolicy = "manual";
        mf.smartFence = true;
        mf.smartSuperscript = true;
        mf.setAttribute("aria-label", ariaLabel);
        mf.className = "keystage-math-field";

        // Configure mhchem + KS3 friendly macros
        mf.macros = {
          ...(mf.macros ?? {}),
        };

        if (latestValueRef.current) {
          mf.setValue(latestValueRef.current, { silenceNotifications: true });
        }

        const handleInput = () => {
          const next = mf.value;
          latestValueRef.current = next;
          onChangeRef.current(next);
        };

        const handleKeyDown = (ev: KeyboardEvent) => {
          if (ev.key === "Enter" && !ev.shiftKey) {
            ev.preventDefault();
            onSubmitRef.current?.();
          }
        };

        mf.addEventListener("input", handleInput);
        mf.addEventListener("keydown", handleKeyDown);
        host.appendChild(mf);
        mountedEl = mf;
        mfRef.current = mf;
        setReady(true);
      }

      init().catch(() => {
        // Fallback smoothly to plain input if MathLive fails to load
        if (!cancelled) setReady(false);
      });

      return () => {
        cancelled = true;
        if (mountedEl) {
          mountedEl.remove();
          mountedEl = null;
        }
        mfRef.current = null;
      };
    }, [plainMode, ariaLabel]);

    // Sync external value resets (e.g. loading a new question or clear) into <math-field>
    useEffect(() => {
      if (plainMode) return;
      const mf = mfRef.current;
      if (mf && mf.value !== value) {
        mf.setValue(value, { silenceNotifications: true });
      }
    }, [value, plainMode]);

    useImperativeHandle(
      ref,
      () => ({
        insert(latexSnippet: string, plainSnippet?: string) {
          if (!plainMode && mfRef.current) {
            mfRef.current.executeCommand(["insert", latexSnippet]);
            mfRef.current.focus();
            const next = mfRef.current.value;
            latestValueRef.current = next;
            onChangeRef.current(next);
            return;
          }
          const snippet = plainSnippet ?? latexSnippet;
          const next = `${latestValueRef.current}${snippet}`;
          latestValueRef.current = next;
          onChangeRef.current(next);
          plainInputRef.current?.focus();
        },
        backspace() {
          if (!plainMode && mfRef.current) {
            mfRef.current.executeCommand("deleteBackward");
            mfRef.current.focus();
            const next = mfRef.current.value;
            latestValueRef.current = next;
            onChangeRef.current(next);
            return;
          }
          const next = latestValueRef.current.slice(0, -1);
          latestValueRef.current = next;
          onChangeRef.current(next);
          plainInputRef.current?.focus();
        },
        clear() {
          latestValueRef.current = "";
          if (!plainMode && mfRef.current) {
            mfRef.current.setValue("", { silenceNotifications: true });
            mfRef.current.focus();
          } else {
            plainInputRef.current?.focus();
          }
          onChangeRef.current("");
        },
        focus() {
          if (!plainMode && mfRef.current) {
            mfRef.current.focus();
          } else {
            plainInputRef.current?.focus();
          }
        },
        setValue(val: string) {
          latestValueRef.current = val;
          if (!plainMode && mfRef.current) {
            mfRef.current.setValue(val, { silenceNotifications: true });
            mfRef.current.focus();
          } else {
            plainInputRef.current?.focus();
          }
          onChangeRef.current(val);
        },
        toggleVirtualKeyboard() {
          if (typeof window === "undefined") return;
          const kb = window.mathVirtualKeyboard;
          if (!kb) return;
          if (kb.visible) {
            kb.hide();
          } else {
            mfRef.current?.focus();
            kb.show();
          }
        },
      }),
      [plainMode]
    );

    if (plainMode) {
      return (
        <input
          ref={plainInputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
        />
      );
    }

    return (
      <div className="relative flex-1">
        <div
          ref={hostRef}
          className="min-h-[44px] w-full rounded-xl focus-within:ring-2 focus-within:ring-indigo-200 dark:focus-within:ring-indigo-500/30"
        />
        {!ready && (
          <input
            ref={plainInputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label={ariaLabel}
            className="absolute inset-0 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
          />
        )}
        {ready && !value && (
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400 dark:text-slate-500">
            {placeholder}
          </span>
        )}
      </div>
    );
  }
);
