export type ConstellationThemeId = "aurora" | "nebula" | "dawn";

export interface ConstellationTheme {
  id: ConstellationThemeId;
  name: string;
  tagline: string;
  dark: boolean;
  bgGradientFrom: string;
  bgGradientVia: string;
  bgGradientTo: string;
  bannerBg: string;
  bannerText: string;
  bannerBorder: string;
  zoneFills: [string, string, string];
  zoneBorder: string;
  zoneTitle: string;
  zoneSub: string;
  fogTint: string;
  fogOpacity: number;
  labelBg: string;
  labelText: string;
  mutedText: string;
  starCoreBg: string;
  starDotColor: string;
  strandColors: string[];
  selectionRing: string;
  prereqBeam: string;
  nextBeam: string;
  confusableBeam: string;
}

export const CONSTELLATION_THEMES: Record<
  ConstellationThemeId,
  ConstellationTheme
> = {
  aurora: {
    id: "aurora",
    name: "Starlight Aurora",
    tagline: "Default twilight sky",
    dark: true,
    bgGradientFrom: "#060b1b",
    bgGradientVia: "#0b1430",
    bgGradientTo: "#0e1535",
    bannerBg: "#0c1328",
    bannerText: "#e2e8f0",
    bannerBorder: "#1e293b",
    zoneFills: [
      "rgba(148, 163, 184, 0.055)",
      "rgba(56, 189, 248, 0.08)",
      "rgba(139, 92, 246, 0.065)",
    ],
    zoneBorder: "rgba(148, 163, 184, 0.14)",
    zoneTitle: "#cbd5e1",
    zoneSub: "#94a3b8",
    fogTint: "#4c1d95",
    fogOpacity: 0.22,
    labelBg: "rgba(7, 12, 29, 0.86)",
    labelText: "#f1f5f9",
    mutedText: "#94a3b8",
    starCoreBg: "#0f172a",
    starDotColor: "#e2e8f0",
    strandColors: ["#38bdf8", "#c084fc", "#fbbf24", "#34d399", "#fb7185"],
    selectionRing: "#818cf8",
    prereqBeam: "#fbbf24",
    nextBeam: "#34d399",
    confusableBeam: "#e879f9",
  },
  nebula: {
    id: "nebula",
    name: "Midnight Nebula",
    tagline: "Deep cosmic violet",
    dark: true,
    bgGradientFrom: "#120620",
    bgGradientVia: "#1d0c33",
    bgGradientTo: "#131336",
    bannerBg: "#170a29",
    bannerText: "#f3e8ff",
    bannerBorder: "#3b1d5e",
    zoneFills: [
      "rgba(216, 180, 254, 0.055)",
      "rgba(232, 121, 249, 0.085)",
      "rgba(99, 102, 241, 0.075)",
    ],
    zoneBorder: "rgba(216, 180, 254, 0.16)",
    zoneTitle: "#e9d5ff",
    zoneSub: "#c4b5fd",
    fogTint: "#6b21a8",
    fogOpacity: 0.25,
    labelBg: "rgba(18, 6, 32, 0.88)",
    labelText: "#faf5ff",
    mutedText: "#c4b5fd",
    starCoreBg: "#1c0e31",
    starDotColor: "#f5d0fe",
    strandColors: ["#f472b6", "#22d3ee", "#facc15", "#a78bfa", "#fb923c"],
    selectionRing: "#f472b6",
    prereqBeam: "#facc15",
    nextBeam: "#2dd4bf",
    confusableBeam: "#f472b6",
  },
  dawn: {
    id: "dawn",
    name: "Botanical Dawn",
    tagline: "Warm daylight atlas",
    dark: false,
    bgGradientFrom: "#f8f5ec",
    bgGradientVia: "#f3efe2",
    bgGradientTo: "#eee9f2",
    bannerBg: "#ece6d6",
    bannerText: "#292524",
    bannerBorder: "#d6d0c0",
    zoneFills: [
      "rgba(120, 113, 108, 0.065)",
      "rgba(16, 185, 129, 0.075)",
      "rgba(124, 58, 237, 0.055)",
    ],
    zoneBorder: "rgba(120, 113, 108, 0.18)",
    zoneTitle: "#44403c",
    zoneSub: "#78716c",
    fogTint: "#7c3aed",
    fogOpacity: 0.1,
    labelBg: "rgba(248, 245, 236, 0.92)",
    labelText: "#1c1917",
    mutedText: "#57534e",
    starCoreBg: "#faf8f2",
    starDotColor: "#a8a29e",
    strandColors: ["#0284c7", "#7c3aed", "#c26d1f", "#15803d", "#be123c"],
    selectionRing: "#4f46e5",
    prereqBeam: "#d97706",
    nextBeam: "#059669",
    confusableBeam: "#c026d3",
  },
};

export const CONSTELLATION_THEME_LIST: ConstellationTheme[] = [
  CONSTELLATION_THEMES.aurora,
  CONSTELLATION_THEMES.nebula,
  CONSTELLATION_THEMES.dawn,
];
