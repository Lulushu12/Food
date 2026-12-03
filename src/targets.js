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
