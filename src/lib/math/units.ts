/**
 * Dedicated KS3 SI & Measurement Unit Normalisation Layer.
 * Converts equivalent units (e.g. 1500 g -> 1.5 kg, 250 cm -> 2.5 m)
 * and detects missing required units so students get a helpful prompt
 * rather than a harsh false negative.
 */

export interface UnitDefinition {
  dimension:
    | "length"
    | "mass"
    | "time"
    | "area"
    | "volume"
    | "angle"
    | "currency"
    | "percent"
    | "force"
    | "energy"
    | "power"
    | "voltage"
    | "current"
    | "speed"
    | "frequency"
    | "density"
    | "pressure"
    | "moment";
  /** Multiplier to convert 1 of this unit into the base unit of its dimension */
  toBase: number;
  canonical: string;
}

const UNIT_TABLE: Record<string, UnitDefinition> = {
  // Length (base: m)
  mm: { dimension: "length", toBase: 0.001, canonical: "mm" },
  cm: { dimension: "length", toBase: 0.01, canonical: "cm" },
  m: { dimension: "length", toBase: 1, canonical: "m" },
  km: { dimension: "length", toBase: 1000, canonical: "km" },

  // Mass (base: g)
  mg: { dimension: "mass", toBase: 0.001, canonical: "mg" },
  g: { dimension: "mass", toBase: 1, canonical: "g" },
  kg: { dimension: "mass", toBase: 1000, canonical: "kg" },
  t: { dimension: "mass", toBase: 1_000_000, canonical: "t" },

  // Time (base: s)
  s: { dimension: "time", toBase: 1, canonical: "s" },
  sec: { dimension: "time", toBase: 1, canonical: "s" },
  secs: { dimension: "time", toBase: 1, canonical: "s" },
  min: { dimension: "time", toBase: 60, canonical: "min" },
  mins: { dimension: "time", toBase: 60, canonical: "min" },
  h: { dimension: "time", toBase: 3600, canonical: "h" },
  hr: { dimension: "time", toBase: 3600, canonical: "h" },
  hrs: { dimension: "time", toBase: 3600, canonical: "h" },

  // Area (base: m^2)
  "mm^2": { dimension: "area", toBase: 1e-6, canonical: "mm^2" },
  "cm^2": { dimension: "area", toBase: 1e-4, canonical: "cm^2" },
  "m^2": { dimension: "area", toBase: 1, canonical: "m^2" },
  "km^2": { dimension: "area", toBase: 1e6, canonical: "km^2" },
  "mm2": { dimension: "area", toBase: 1e-6, canonical: "mm^2" },
  "cm2": { dimension: "area", toBase: 1e-4, canonical: "cm^2" },
  "m2": { dimension: "area", toBase: 1, canonical: "m^2" },

  // Volume (base: ml)
  ml: { dimension: "volume", toBase: 1, canonical: "ml" },
  "cm^3": { dimension: "volume", toBase: 1, canonical: "cm^3" },
  "cm3": { dimension: "volume", toBase: 1, canonical: "cm^3" },
  l: { dimension: "volume", toBase: 1000, canonical: "l" },
  litres: { dimension: "volume", toBase: 1000, canonical: "l" },
  "m^3": { dimension: "volume", toBase: 1_000_000, canonical: "m^3" },

  // Angle (base: deg)
  "°": { dimension: "angle", toBase: 1, canonical: "°" },
  deg: { dimension: "angle", toBase: 1, canonical: "°" },
  degrees: { dimension: "angle", toBase: 1, canonical: "°" },

  // Currency (base: GBP)
  "£": { dimension: "currency", toBase: 1, canonical: "£" },
  p: { dimension: "currency", toBase: 0.01, canonical: "p" },

  // Percentage
  "%": { dimension: "percent", toBase: 1, canonical: "%" },

  // Science SI units (Physics & Chemistry)
  n: { dimension: "force", toBase: 1, canonical: "N" },
  kn: { dimension: "force", toBase: 1000, canonical: "kN" },
  j: { dimension: "energy", toBase: 1, canonical: "J" },
  kj: { dimension: "energy", toBase: 1000, canonical: "kJ" },
  mj: { dimension: "energy", toBase: 1_000_000, canonical: "MJ" },
  w: { dimension: "power", toBase: 1, canonical: "W" },
  kw: { dimension: "power", toBase: 1000, canonical: "kW" },
  v: { dimension: "voltage", toBase: 1, canonical: "V" },
  mv: { dimension: "voltage", toBase: 0.001, canonical: "mV" },
  a: { dimension: "current", toBase: 1, canonical: "A" },
  ma: { dimension: "current", toBase: 0.001, canonical: "mA" },
  "m/s": { dimension: "speed", toBase: 1, canonical: "m/s" },
  "km/h": { dimension: "speed", toBase: 1 / 3.6, canonical: "km/h" },
  hz: { dimension: "frequency", toBase: 1, canonical: "Hz" },
  khz: { dimension: "frequency", toBase: 1000, canonical: "kHz" },
  "g/cm^3": { dimension: "density", toBase: 1000, canonical: "g/cm^3" },
  "g/cm3": { dimension: "density", toBase: 1000, canonical: "g/cm^3" },
  "kg/m^3": { dimension: "density", toBase: 1, canonical: "kg/m^3" },
  "kg/m3": { dimension: "density", toBase: 1, canonical: "kg/m^3" },
  pa: { dimension: "pressure", toBase: 1, canonical: "Pa" },
  kpa: { dimension: "pressure", toBase: 1000, canonical: "kPa" },
  "n/m^2": { dimension: "pressure", toBase: 1, canonical: "N/m^2" },
  "n/m2": { dimension: "pressure", toBase: 1, canonical: "N/m^2" },
  nm: { dimension: "moment", toBase: 1, canonical: "Nm" },
};

export interface ExtractedQuantity {
  expressionLatex: string;
  unit: string | null;
  unitDef: UnitDefinition | null;
}

/**
 * Normalises common LaTeX unit wrappers like \text{cm}^2, \mathrm{kg}, ^\circ
 * and extracts a leading (£) or trailing unit from a student's answer.
 */
export function extractUnit(rawInput: string): ExtractedQuantity {
  let s = rawInput.trim();
  if (!s) return { expressionLatex: "", unit: null, unitDef: null };

  // Normalise MathLive & LaTeX degree, percent, spacing & text wrappers
  s = s
    .replace(/\\placeholder\{\}/g, "")
    .replace(/\^\{\\circ\}|\^\\circ|\\circ|\\degree/g, "°")
    .replace(/\\%/g, "%")
    .replace(/\\text\{([^}]+)\}/g, " $1 ")
    .replace(/\\mathrm\{([^}]+)\}/g, " $1 ")
    .replace(/\\operatorname\{([^}]+)\}/g, " $1 ")
    .replace(/\\[,;:! ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Leading currency symbol (£4.50)
  if (s.startsWith("£")) {
    return {
      expressionLatex: s.slice(1).trim(),
      unit: "£",
      unitDef: UNIT_TABLE["£"],
    };
  }

  // Trailing percentage or degree
  if (s.endsWith("°")) {
    return {
      expressionLatex: s.slice(0, -1).trim(),
      unit: "°",
      unitDef: UNIT_TABLE["°"],
    };
  }
  if (s.endsWith("%")) {
    return {
      expressionLatex: s.slice(0, -1).trim(),
      unit: "%",
      unitDef: UNIT_TABLE["%"],
    };
  }

  // Trailing unit token with optional compound slash and exponent like cm^2, m/s, g/cm^3, kJ, N
  const match = s.match(
    /^(.*?)\s*([a-zA-Z]+(?:\/[a-zA-Z]+)?(?:\s*\^\s*\{?[23]\}?|[²³23])?)$/
  );
  if (match) {
    const exprPart = match[1].trim();
    const rawUnit = match[2]
      .replace(/\s+/g, "")
      .replace(/[{}]/g, "")
      .replace("²", "^2")
      .replace("³", "^3")
      .toLowerCase();

    const unitDef = UNIT_TABLE[rawUnit];
    // Only treat as a unit if there's an actual numeric/expression prefix
    // (prevents treating algebraic "2m" when no unit is expected as metres—callers
    // only use unit extraction when AnswerSpec specifies a unit!)
    if (unitDef && exprPart.length > 0) {
      return {
        expressionLatex: exprPart,
        unit: unitDef.canonical,
        unitDef,
      };
    }
  }

  return { expressionLatex: s, unit: null, unitDef: null };
}

export function lookupUnit(unit: string | null | undefined): UnitDefinition | null {
  if (!unit) return null;
  const cleaned = unit
    .trim()
    .replace(/\^\{\\circ\}|\^\\circ|\\circ/g, "°")
    .replace("²", "^2")
    .replace("³", "^3")
    .replace(/[{}]/g, "")
    .toLowerCase();
  return UNIT_TABLE[cleaned] ?? UNIT_TABLE[unit.trim()] ?? null;
}

/**
 * Returns the conversion factor to convert a value in `fromUnit` into `toUnit`.
 * Returns null if units have incompatible dimensions.
 */
export function getUnitConversionFactor(
  fromUnit: UnitDefinition,
  toUnit: UnitDefinition
): number | null {
  if (fromUnit.dimension !== toUnit.dimension) return null;
  return fromUnit.toBase / toUnit.toBase;
}
