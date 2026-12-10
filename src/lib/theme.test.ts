import { describe, expect, it } from "vitest";
import {
  COLOR_MODE_STORAGE_KEY,
  getThemeInitScript,
  isColorMode,
  nextColorMode,
  parseStoredColorMode,
  resolveColorMode,
} from "./theme";

describe("theme utilities", () => {
  it("validates supported color modes", () => {
    expect(isColorMode("light")).toBe(true);
    expect(isColorMode("dark")).toBe(true);
    expect(isColorMode("system")).toBe(true);
    expect(isColorMode("sepia")).toBe(false);
    expect(isColorMode(null)).toBe(false);
  });

  it("defaults invalid or missing stored values to system", () => {
    expect(parseStoredColorMode(null)).toBe("system");
    expect(parseStoredColorMode(undefined)).toBe("system");
    expect(parseStoredColorMode("unknown")).toBe("system");
    expect(parseStoredColorMode("dark")).toBe("dark");
    expect(parseStoredColorMode("light")).toBe("light");
  });

  it("resolves light, dark, and system modes accurately", () => {
    expect(resolveColorMode("light", true)).toBe("light");
    expect(resolveColorMode("light", false)).toBe("light");
    expect(resolveColorMode("dark", false)).toBe("dark");
    expect(resolveColorMode("dark", true)).toBe("dark");
    expect(resolveColorMode("system", true)).toBe("dark");
    expect(resolveColorMode("system", false)).toBe("light");
  });

  it("toggles cleanly to the opposite explicit mode", () => {
    expect(nextColorMode("system", "dark")).toBe("light");
    expect(nextColorMode("system", "light")).toBe("dark");
    expect(nextColorMode("dark", "dark")).toBe("light");
    expect(nextColorMode("light", "light")).toBe("dark");
  });

  it("generates an inline anti-FOUC init script referencing the storage key", () => {
    const script = getThemeInitScript();
    expect(script).toContain(COLOR_MODE_STORAGE_KEY);
    expect(script).toContain("prefers-color-scheme: dark");
    expect(script).toContain('classList.toggle("dark"');
  });
});
