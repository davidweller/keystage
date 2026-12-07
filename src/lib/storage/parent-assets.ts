"use client";

export interface CustomPinPoint {
  id: number;
  xPct: number;
  yPct: number;
  label: string;
  role: string;
}

export interface CustomPinDiagram {
  id: string;
  title: string;
  subject_slug: "ks3-science" | "ks3-geography";
  topic_slug: string; // "all" or a specific topic slug
  image_data_url: string;
  pins: CustomPinPoint[];
  created_at: string;
}

export type ReferenceMaterialType =
  | "set_text"
  | "case_study"
  | "historical_source"
  | "religious_text"
  | "other";

export interface CustomReferenceMaterial {
  id: string;
  subject_slug: string;
  topic_slug: string;
  material_type: ReferenceMaterialType;
  title: string;
  author_or_source: string;
  pasted_extracts: string;
  created_at: string;
}

export const CUSTOM_PINS_KEY = "keystage_custom_pins_v1";
export const CUSTOM_REFS_KEY = "keystage_reference_materials_v1";

export function loadCustomPinDiagrams(): CustomPinDiagram[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_PINS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomPinDiagram[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomPinDiagrams(items: CustomPinDiagram[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CUSTOM_PINS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadCustomReferenceMaterials(): CustomReferenceMaterial[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_REFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomReferenceMaterial[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomReferenceMaterials(
  items: CustomReferenceMaterial[]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CUSTOM_REFS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
