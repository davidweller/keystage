export type ColorMode = "light" | "dark" | "system";
export type ResolvedColorMode = "light" | "dark";

export const COLOR_MODE_STORAGE_KEY = "keystage_color_mode";

export const LIGHT_THEME_COLOR = "#4f46e5";
export const DARK_THEME_COLOR = "#090d16";

export function isColorMode(value: unknown): value is ColorMode {
  return value === "light" || value === "dark" || value === "system";
}

export function parseStoredColorMode(raw: string | null | undefined): ColorMode {
  return isColorMode(raw) ? raw : "system";
}

export function resolveColorMode(
  mode: ColorMode,
  prefersDark: boolean
): ResolvedColorMode {
  if (mode === "dark") return "dark";
  if (mode === "light") return "light";
  return prefersDark ? "dark" : "light";
}

export function nextColorMode(
  current: ColorMode,
  resolved: ResolvedColorMode
): ColorMode {
  if (current === "system") {
    return resolved === "dark" ? "light" : "dark";
  }
  return current === "dark" ? "light" : "dark";
}

/**
 * Inline pre-hydration script run in <head> to prevent light/dark FOUC.
 */
export function getThemeInitScript(): string {
  return `(function(){try{var k=${JSON.stringify(COLOR_MODE_STORAGE_KEY)};var s=localStorage.getItem(k);var d=s==="dark"||(s!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;
}
