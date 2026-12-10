"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  COLOR_MODE_STORAGE_KEY,
  DARK_THEME_COLOR,
  LIGHT_THEME_COLOR,
  nextColorMode,
  parseStoredColorMode,
  resolveColorMode,
  type ColorMode,
  type ResolvedColorMode,
} from "@/lib/theme";

interface ThemeContextValue {
  mode: ColorMode;
  resolvedMode: ResolvedColorMode;
  mounted: boolean;
  setMode: (next: ColorMode) => void;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyDocumentTheme(resolved: ResolvedColorMode) {
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;

  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (meta) {
    meta.content = resolved === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ColorMode>("system");
  const [systemPrefersDark, setSystemPrefersDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const initialMode = parseStoredColorMode(
      window.localStorage.getItem(COLOR_MODE_STORAGE_KEY)
    );
    const initialPrefersDark = mql.matches;

    setModeState(initialMode);
    setSystemPrefersDark(initialPrefersDark);
    setMounted(true);
    applyDocumentTheme(resolveColorMode(initialMode, initialPrefersDark));

    const handleMediaChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === COLOR_MODE_STORAGE_KEY) {
        setModeState(parseStoredColorMode(event.newValue));
      }
    };

    mql.addEventListener("change", handleMediaChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      mql.removeEventListener("change", handleMediaChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const resolvedMode = useMemo(
    () => resolveColorMode(mode, systemPrefersDark),
    [mode, systemPrefersDark]
  );

  useEffect(() => {
    if (!mounted) return;
    applyDocumentTheme(resolvedMode);
  }, [mounted, resolvedMode]);

  const setMode = useCallback((next: ColorMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, next);
    } catch {
      // Ignore private-browsing storage errors
    }
  }, []);

  const toggleMode = useCallback(() => {
    setMode(nextColorMode(mode, resolvedMode));
  }, [mode, resolvedMode, setMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolvedMode,
      mounted,
      setMode,
      toggleMode,
    }),
    [mode, resolvedMode, mounted, setMode, toggleMode]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      mode: "system",
      resolvedMode: "light",
      mounted: false,
      setMode: () => {},
      toggleMode: () => {},
    };
  }
  return ctx;
}
