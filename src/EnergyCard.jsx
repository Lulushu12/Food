import { GOALS, confidenceNote, proposeTargets } from "./tdee.js";
import { fmtDateHeader } from "./dateUtils.js";

function whenLabel(date, today) {
  const l = fmtDateHeader(date, today);
  return l === "Today" || l === "Yesterday" ? l.toLowerCase() : `on ${l}`;
}

const kcalFmt = (v) => Math.round(v).toLocaleString("en-GB");

function trendWords(w) {
  if (w == null || Math.abs(w) < 0.05) return "your weight is holding steady";
  const v = Math.abs(w).toFixed(1);
  return w < 0 ? `you're losing about ${v} kg a week` : `you're gaining about ${v} kg a week`;
}

// split: { pct, rule } from settings, so suggestions follow the chosen
// template and protein rule.
export default function EnergyCard({ est, goal, targets, today, onGoal, onApply, stale, split }) {
  const proposal = proposeTargets(est, goal, split);
  const same =
    proposal && ["kcal", "protein", "carbs", "fat"].every((k) => proposal[k] === targets[k]);
  return (
    <div className="card energy">
      <div className="energy-head">
        {est?.kcal != null ? (
          <span className="energy-val">You burn about {kcalFmt(est.kcal)} kcal a day</span>
        ) : (
          <span className="energy-val muted">Your daily burn: not known yet</span>
        )}
      </div>
      <p className={"hint small conf conf-" + (est?.confidence || "none")}>{confidenceNote(est)}</p>
      {est?.kcal != null && (
        <p className="hint small">
          You've been eating about {kcalFmt(est.intake)} kcal a day, and {trendWords(est.weeklyChange)}.
        </p>
      )}
      {stale && est?.at && (
        <p className="hint small">
          Worked out {whenLabel(est.at, today)}. Open This week on Today to update it.
        </p>
      )}
      <div className="flabel">Goal</div>
      <div className="chips" role="radiogroup" aria-label="Goal">
        {GOALS.map((g) => (
          <button
            type="button"
            key={g.id}
            role="radio"
            aria-checked={goal === g.id}
            className={"chip small" + (goal === g.id ? " sel" : "")}
            onClick={() => onGoal(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>
      {proposal ? (
        <div className="energy-proposal">
          <span>
            Suggested: <strong>{kcalFmt(proposal.kcal)} kcal</strong>
            <span className="hint small energy-split">
              P {proposal.protein} g · C {proposal.carbs} g · F {proposal.fat} g
            </span>
          </span>
          <button type="button" className="bigbtn small" disabled={same} onClick={() => onApply(proposal)}>
            {same ? "In use" : "Use these"}
          </button>
        </div>
      ) : (
        <p className="hint small">Suggested targets show up here once there's an estimate.</p>
      )}
    </div>
  );
}
