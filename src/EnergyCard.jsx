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
// formula: the guided setup's estimate (needs.js), used until the logs have
// enough to go on, then shown next to the logged estimate for comparison.
export default function EnergyCard({ est, goal, targets, today, onGoal, onApply, stale, split, formula, onSetup }) {
  const live = est?.kcal != null;
  const start = !live && formula ? { kcal: formula.tdee, trendKg: formula.weightKg } : null;
  const proposal = proposeTargets(live ? est : start, goal, split);
  const diff = live && formula ? est.kcal - formula.tdee : null;
  const same =
    proposal && ["kcal", "protein", "carbs", "fat"].every((k) => proposal[k] === targets[k]);
  return (
    <div className="card energy">
      <div className="energy-head">
        {live ? (
          <span className="energy-val">You burn about {kcalFmt(est.kcal)} kcal a day</span>
        ) : start ? (
          <span className="energy-val">For now: about {kcalFmt(start.kcal)} kcal a day</span>
        ) : (
          <span className="energy-val muted">Your daily burn: not known yet</span>
        )}
      </div>
      {start && (
        <p className="hint small">
          That's the estimate from your setup. Once your own logs and weigh-ins add up, they take over.
        </p>
      )}
      <p className={"hint small conf conf-" + (est?.confidence || "none")}>{confidenceNote(est)}</p>
      {diff != null && (
        <p className="hint small">
          Your setup guessed about {kcalFmt(formula.tdee)} kcal.{" "}
          {Math.abs(diff) < 100
            ? "Your logs agree, give or take."
            : `Your logs say ${kcalFmt(Math.abs(diff))} kcal ${diff > 0 ? "more" : "less"}, and they know you better.`}
        </p>
      )}
      {!live && !start && onSetup && (
        <button type="button" className="linkbtn" onClick={onSetup}>
          Find your starting point
        </button>
      )}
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
