// Macro targets: the default split, grams <-> % of calories, and what's left.

export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 };
export const MACROS = ["protein", "carbs", "fat"];

// Default split: protein from body weight when known (else 25% of calories),
// fat 30% of calories, carbs whatever is left.
export const DEFAULT_FAT_PCT = 30;
export const DEFAULT_PROTEIN_PCT = 25;

const round5 = (v) => Math.max(0, Math.round(v / 5) * 5);

export function splitTargets(kcal, proteinG = null) {
  if (!(kcal > 0)) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const protein = proteinG != null && proteinG > 0 ? proteinG : round5((kcal * DEFAULT_PROTEIN_PCT) / 100 / 4);
  const fat = round5((kcal * DEFAULT_FAT_PCT) / 100 / 9);
  const carbs = round5((kcal - protein * 4 - fat * 9) / 4);
  return { kcal, protein, carbs, fat };
}

export function gramsFromPct(kcal, pct) {
  const out = {};
  for (const m of MACROS) out[m] = kcal > 0 ? Math.round((kcal * (Number(pct?.[m]) || 0)) / 100 / KCAL_PER_G[m]) : 0;
  return out;
}

export function pctFromGrams(kcal, t) {
  const out = {};
  for (const m of MACROS) out[m] = kcal > 0 ? Math.round(((Number(t?.[m]) || 0) * KCAL_PER_G[m] * 100) / kcal) : 0;
  return out;
}

export function cleanPct(p) {
  if (!p || typeof p !== "object") return null;
  const out = {};
  for (const m of MACROS) {
    const n = Number(p[m]);
    if (!Number.isFinite(n) || n < 0 || n > 100) return null;
    out[m] = n;
  }
  return out;
}

// target - eaten for each of kcal and the macros; null where there's no target.
export function remaining(totals, targets) {
  const out = {};
  for (const k of ["kcal", ...MACROS]) {
    const t = Number(targets?.[k]) || 0;
    out[k] = t > 0 ? t - (Number(totals?.[k]) || 0) : null;
  }
  return out;
}

// "73 g left" / "12 g over"; unit "" for kcal values shown with " kcal".
export function leftText(left, unit = " g") {
  if (left == null) return "";
  const v = Math.round(Math.abs(left));
  return left >= 0 ? `${v}${unit} left` : `${v}${unit} over`;
}

// Split templates for % mode: shares of calories from protein, carbs, fat.
export const MACRO_PRESETS = [
  { id: "balanced", name: "Balanced", note: "A good default for most days.", pct: { protein: 30, carbs: 40, fat: 30 } },
  { id: "protein", name: "Higher protein", note: "For building or keeping muscle while losing weight.", pct: { protein: 40, carbs: 30, fat: 30 } },
  { id: "lowcarb", name: "Lower carb", note: "Fewer carbs, more fat and protein.", pct: { protein: 35, carbs: 25, fat: 40 } },
  { id: "endurance", name: "Endurance", note: "More carbs for long runs, rides or swims.", pct: { protein: 20, carbs: 55, fat: 25 } },
];

// Protein from body weight: the weight trend times the goal's g/kg.
export function bodyWeightProtein(trendKg, proteinPerKg) {
  return trendKg > 0 && proteinPerKg > 0 ? round5(trendKg * proteinPerKg) : null;
}

// Grams for a calorie target.
// - % mode (pct set): rule "bw" with a known weight takes protein from body
//   weight, and carbs and fat share the remaining calories in the split's
//   carbs:fat ratio; otherwise all three come from the split.
// - grams mode (pct null): protein from body weight ("bw") or 25% of calories,
//   fat 30%, carbs the rest (splitTargets).
export function targetsFor(kcal, { pct = null, rule = "bw", bwProtein = null } = {}) {
  if (!(kcal > 0)) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const useBw = rule === "bw" && bwProtein > 0;
  if (!pct) return splitTargets(kcal, useBw ? bwProtein : null);
  if (!useBw) return { kcal, ...gramsFromPct(kcal, pct) };
  const rest = Math.max(0, kcal - bwProtein * 4);
  const cf = (Number(pct.carbs) || 0) + (Number(pct.fat) || 0);
  const carbShare = cf > 0 ? pct.carbs / cf : 0.5;
  return {
    kcal,
    protein: bwProtein,
    carbs: Math.round((rest * carbShare) / 4),
    fat: Math.round((rest * (1 - carbShare)) / 9),
  };
}
