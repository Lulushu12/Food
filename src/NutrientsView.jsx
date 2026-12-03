import { useState } from "react";
import { dayTotals } from "./food.js";
import { lastNDates, fmtDateHeader } from "./dateUtils.js";
import { TopBar, fmtNum } from "./ui.jsx";

// kind: "budget" (calories, carbs, fat: going over is bad), "goal" (protein:
// reaching it is the point, more is fine), "min" (fibre: at least), "max"
// (salt: at most), "none" (no target).
const ROWS = [
  { key: "kcal", label: "Calories", unit: " kcal", kind: "budget", from: "targets" },
  { key: "protein", label: "Protein", unit: " g", kind: "goal", from: "targets" },
  { key: "carbs", label: "Carbs", unit: " g", kind: "budget", from: "targets" },
  { key: "fat", label: "Fat", unit: " g", kind: "budget", from: "targets" },
  { key: "fiber", label: "Fibre", unit: " g", kind: "min", from: "micro" },
  { key: "sugars", label: "Sugars", unit: " g", kind: "none" },
  { key: "satFat", label: "Sat. fat", unit: " g", kind: "none" },
  { key: "salt", label: "Salt", unit: " g", kind: "max", from: "micro" },
];

function leftCell(kind, eaten, goal, fmt) {
  if (!(goal > 0) || kind === "none") return { text: "", cls: "" };
  const d = goal - eaten;
  const v = fmt(Math.abs(d));
  if (kind === "min" || kind === "goal") return d > 0 ? { text: `${v} to go`, cls: "" } : { text: "Reached", cls: "good" };
  return d >= 0 ? { text: `${v} left`, cls: "" } : { text: `${v} over`, cls: "over" };
}

export default function NutrientsView({ logs, targets, microTargets, date, today, onBack }) {
  const [range, setRange] = useState("day");
  let totals;
  let days = 1;
  if (range === "day") {
    totals = dayTotals(logs[date]);
  } else {
    const all = lastNDates(date, 7).map((d) => dayTotals(logs[d])).filter((t) => t.kcal > 0);
    days = all.length;
    totals = {};
    for (const r of ROWS) totals[r.key] = days ? all.reduce((a, t) => a + t[r.key], 0) / days : 0;
    totals.entries = all.reduce((a, t) => a + t.entries, 0);
    totals.withMicros = all.reduce((a, t) => a + t.withMicros, 0);
  }
  const goalOf = (r) => (r.from === "targets" ? targets?.[r.key] : r.from === "micro" ? microTargets?.[r.key] : 0) || 0;

  return (
    <div className="page">
      <TopBar
        title="Nutrients"
        sub={range === "day" ? fmtDateHeader(date, today) : `Average of ${days} logged ${days === 1 ? "day" : "days"}, 7 days to ${fmtDateHeader(date, today)}`}
        onBack={onBack}
      />
      <div className="seg chips" role="radiogroup" aria-label="Range">
        {[
          ["day", "Day"],
          ["week", "Week average"],
        ].map(([id, label]) => (
          <button
            type="button"
            key={id}
            role="radio"
            aria-checked={range === id}
            className={"chip small" + (range === id ? " sel" : "")}
            onClick={() => setRange(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="card">
        <table className="macrotable ntable">
          <thead>
            <tr>
              <th scope="col">{range === "day" ? "" : "Per day"}</th>
              <th scope="col">Eaten</th>
              <th scope="col">Goal</th>
              <th scope="col">Left</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => {
              const eaten = totals[r.key] || 0;
              const goal = goalOf(r);
              const fmt = (v) => (r.key === "kcal" ? Math.round(v) : fmtNum(v));
              const left = leftCell(r.kind, eaten, goal, fmt);
              return (
                <tr key={r.key}>
                  <th scope="row">{r.label}</th>
                  <td>
                    {fmt(eaten)}
                    {r.unit}
                  </td>
                  <td>{goal > 0 ? `${r.kind === "max" ? "≤ " : r.kind === "min" ? "≥ " : ""}${fmt(goal)}${r.unit}` : ""}</td>
                  <td className={left.cls || undefined}>{left.text}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {totals.entries > 0 && totals.withMicros < totals.entries && (
          <p className="hint small">
            Fibre, sugars, sat. fat and salt only count foods that have them: {totals.withMicros} of {totals.entries} items here do.
          </p>
        )}
      </div>
      <p className="hint small">Goals come from Settings. Protein and fibre count up to a goal; calories, carbs, fat and salt count down to a limit.</p>
    </div>
  );
}
