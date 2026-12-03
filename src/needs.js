// A starting estimate of daily calorie needs from a short setup, used until
// the adaptive estimate (tdee.js) has enough logs and weigh-ins.
//
// Resting burn: Mifflin-St Jeor. "Prefer not to say" uses the midpoint of
// the male and female constants. Activity: a base for the kind of day plus a
// step per weekly workout, roughly matching the usual 1.2 to 1.9 multipliers.

import { goalById, KCAL_PER_KG } from "./tdee.js";

export const JOBS = [
  { id: "desk", label: "Mostly sitting", note: "Desk job, studying, driving", factor: 1.2, phrase: "mostly sitting days" },
  { id: "feet", label: "On my feet a lot", note: "Shop, teaching, nursing, lots of walking", factor: 1.35, phrase: "days on your feet" },
  { id: "physical", label: "Physical work", note: "Building, farming, moving things all day", factor: 1.5, phrase: "physical work" },
];
export const WORKOUT_STEP = 0.04;
export const MIN_KCAL = 1200;

const SEX_CONST = { male: 5, female: -161, unsaid: -78 };

export function cleanProfile(p) {
  if (!p || typeof p !== "object") return null;
  const n = (v, lo, hi) => {
    const x = Number(v);
    return Number.isFinite(x) && x >= lo && x <= hi ? x : null;
  };
  const out = {
    sex: SEX_CONST[p.sex] != null ? p.sex : "unsaid",
    age: n(p.age, 14, 100),
    heightCm: n(p.heightCm, 120, 230),
    weightKg: n(p.weightKg, 30, 300),
    job: JOBS.some((j) => j.id === p.job) ? p.job : "desk",
    workouts: n(p.workouts, 0, 14) ?? 0,
  };
  return out.age && out.heightCm && out.weightKg ? out : null;
}

export function restingBurn({ sex, age, heightCm, weightKg }) {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (SEX_CONST[sex] ?? SEX_CONST.unsaid);
}

export function activityFactor(job, workouts) {
  const base = JOBS.find((j) => j.id === job)?.factor ?? 1.2;
  return base + Math.min(7, Math.max(0, Number(workouts) || 0)) * WORKOUT_STEP;
}

const round10 = (v) => Math.round(v / 10) * 10;

// weightKg: the latest weight trend if there is one, else the profile's.
export function estimateNeeds(profile, goalId, weightKg = null) {
  const p = cleanProfile(profile);
  if (!p) return null;
  const w = weightKg > 0 ? weightKg : p.weightKg;
  const rest = restingBurn({ ...p, weightKg: w });
  const tdee = rest * activityFactor(p.job, p.workouts);
  const g = goalById(goalId);
  const raw = tdee + (KCAL_PER_KG * g.rate) / 7;
  return {
    rest: round10(rest),
    tdee: round10(tdee),
    target: Math.max(MIN_KCAL, round10(raw)),
    floored: raw < MIN_KCAL,
    weightKg: w,
    profile: p,
  };
}

export function jobPhrase(job) {
  return JOBS.find((j) => j.id === job)?.phrase ?? "your usual days";
}
