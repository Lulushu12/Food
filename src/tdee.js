import { addDays, daysBetween } from "./dateUtils.js";
import { dayTotals, entryCount } from "./food.js";
import { emaSeries, sortedWeights, trendAt } from "./weight.js";
import { bodyWeightProtein, targetsFor } from "./targets.js";

export const KCAL_PER_KG = 7700;
export const WINDOW_DAYS = 21;
export const MIN_DAYS = 10;
export const MIN_WEIGHTS = 3;
export const MIN_ENTRIES = 3;
// A day under this share of the window's median intake looks partly logged
// (a meal never entered). Counting it would pull average intake, and with it
// the estimate and the proposed targets, too low. A genuinely light day is
// dropped too, which errs slightly high instead.
export const PARTIAL_SHARE = 0.6;

function median(xs) {
  const a = [...xs].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

export const GOALS = [
  { id: "lose-0.5", label: "Lose 0.5 kg/wk", rate: -0.5, proteinPerKg: 2.0 },
  { id: "lose-0.25", label: "Lose 0.25 kg/wk", rate: -0.25, proteinPerKg: 2.0 },
  { id: "maintain", label: "Maintain", rate: 0, proteinPerKg: 1.8 },
  { id: "gain-0.25", label: "Gain 0.25 kg/wk", rate: 0.25, proteinPerKg: 1.8 },
];

export function goalById(id) {
  return GOALS.find((g) => g.id === id) || GOALS[2];
}

export function estimateExpenditure({ logs, weights, today }) {
  const end = addDays(today, -1);
  const start = addDays(end, -(WINDOW_DAYS - 1));
  const candidates = [];
  for (let i = 0; i < WINDOW_DAYS; i++) {
    const d = addDays(start, i);
    const day = logs?.[d];
    if (entryCount(day) >= MIN_ENTRIES) candidates.push(dayTotals(day).kcal);
  }
  const floor = candidates.length ? median(candidates) * PARTIAL_SHARE : 0;
  const kcals = candidates.filter((k) => k >= floor);
  const series = emaSeries(sortedWeights(weights));
  const inWindow = series.filter((p) => p.date >= start && p.date <= today);
  const base = {
    at: today,
    start,
    end,
    days: kcals.length,
    skipped: candidates.length - kcals.length,
    readings: inWindow.length,
    kcal: null,
    intake: kcals.length ? kcals.reduce((a, b) => a + b, 0) / kcals.length : null,
    weeklyChange: null,
    trendKg: series.length ? series[series.length - 1].trend : null,
  };
  if (kcals.length < MIN_DAYS || inWindow.length < MIN_WEIGHTS) return { ...base, confidence: "none" };
  const first = trendAt(series, inWindow[0].date);
  const last = inWindow[inWindow.length - 1];
  const span = daysBetween(first.date, last.date);
  if (span < 7) return { ...base, confidence: "none" };
  const weeklyChange = ((last.trend - first.trend) / span) * 7;
  const kcal = base.intake - (KCAL_PER_KG * weeklyChange) / 7;
  let confidence = "low";
  if (kcals.length >= 17 && inWindow.length >= 8 && span >= 14) confidence = "high";
  else if (kcals.length >= 13 && inWindow.length >= 5 && span >= 10) confidence = "medium";
  return { ...base, kcal: Math.round(kcal / 10) * 10, weeklyChange, confidence };
}

export function confidenceNote(est) {
  if (!est || est.confidence === "none") {
    const need = [];
    const days = MIN_DAYS - (est?.days || 0);
    const weighs = MIN_WEIGHTS - (est?.readings || 0);
    if (!est || est.days < MIN_DAYS) need.push(`${days} more ${days === 1 ? "day" : "days"} with a few meals logged`);
    if (!est || est.readings < MIN_WEIGHTS) need.push(`${weighs} more ${weighs === 1 ? "weigh-in" : "weigh-ins"}`);
    return need.length
      ? `Still getting to know you: ${need.join(" and ")} in the next few weeks, and there'll be a number here.`
      : `Still getting to know you: your weigh-ins need to cover at least a week.`;
  }
  const label = { high: "Pretty sure", medium: "Fairly sure", low: "A first guess" }[est.confidence];
  const skipped = est.skipped
    ? ` ${est.skipped} ${est.skipped === 1 ? "day looks" : "days look"} partly logged, so ${est.skipped === 1 ? "it's" : "they're"} left out.`
    : "";
  return `${label}: based on ${est.days} of the last ${WINDOW_DAYS} days and ${est.readings} weigh-ins.${skipped}`;
}

// opts: { pct, rule } from settings (macroPct, proteinRule); see targetsFor.
export function proposeTargets(est, goalId, { pct = null, rule = "bw" } = {}) {
  if (!est || est.kcal == null) return null;
  const g = goalById(goalId);
  const kcal = Math.max(1200, Math.round((est.kcal + (KCAL_PER_KG * g.rate) / 7) / 10) * 10);
  return targetsFor(kcal, { pct, rule, bwProtein: bodyWeightProtein(est.trendKg, g.proteinPerKg) });
}
