import { addDays } from "./dateUtils.js";
import { dayTotals } from "./food.js";

const CLOSE = 0.1; // within 10% of the calorie target counts as close

function windowStats(logs, end, n, target) {
  let logged = 0;
  let close = 0;
  let protein = 0;
  for (let i = 0; i < n; i++) {
    const t = dayTotals(logs?.[addDays(end, -i)]);
    if (!(t.kcal > 0)) continue;
    logged += 1;
    protein += t.protein;
    if (target > 0 && Math.abs(t.kcal - target) <= target * CLOSE) close += 1;
  }
  return { logged, close, protein: logged ? protein / logged : 0 };
}

// One friendly line about the last 7 full days (today isn't over yet), or
// null when there's too little to say anything. Never scolds: it only says
// what went well or what happened.
export function weekLine(logs, today, targetKcal) {
  const end = addDays(today, -1);
  const week = windowStats(logs, end, 7, targetKcal);
  if (week.logged < 3) return null;
  const before = windowStats(logs, addDays(end, -7), 7, targetKcal);
  const parts = [];
  let lead = "";
  if (targetKcal > 0) {
    if (week.close >= 5) lead = "A steady week.";
    else if (week.close >= 3) lead = "A good week.";
    parts.push(`${week.close} of ${week.logged} logged days close to your target`);
  } else {
    parts.push(`You logged ${week.logged} of the last 7 days`);
  }
  if (before.logged >= 3) {
    const d = Math.round(week.protein - before.protein);
    if (d >= 5) parts.push(`protein up ${d} g a day on the week before`);
  }
  return { lead, text: parts.join(", ") + "." };
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return "Up late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}
