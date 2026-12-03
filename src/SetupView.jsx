import { useState } from "react";
import { NumInput } from "@shared/ui.jsx";
import { TopBar } from "./ui.jsx";
import { GOALS, goalById } from "./tdee.js";
import { JOBS, MIN_KCAL, estimateNeeds, jobPhrase } from "./needs.js";
import { targetsFor, bodyWeightProtein } from "./targets.js";

const fmt = (v) => Math.round(v).toLocaleString("en-GB");
const STEPS = ["intro", "you", "body", "days", "workouts", "goal", "result"];

function Choices({ label, value, options, onPick }) {
  return (
    <div className="setup-choices" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          className={"preset" + (value === o.id ? " sel" : "")}
          onClick={() => onPick(o.id)}
        >
          <span className="preset-name">{o.label}</span>
          {o.note && <span className="preset-note">{o.note}</span>}
        </button>
      ))}
    </div>
  );
}

function goalSentence(goal, target) {
  if (goal.rate < 0) return `To lose about ${Math.abs(goal.rate)} kg a week, aim for about ${fmt(target)} kcal.`;
  if (goal.rate > 0) return `To gain about ${goal.rate} kg a week, aim for about ${fmt(target)} kcal.`;
  return `To keep your weight steady, aim for about ${fmt(target)} kcal.`;
}

// A short, friendly walk through the numbers behind a starting calorie target.
export default function SetupView({ profile, goal: goalId, latestKg, split, onDone, onClose }) {
  const [step, setStep] = useState(0);
  const [p, setP] = useState(() => ({
    sex: profile?.sex || "unsaid",
    age: profile?.age || 30,
    heightCm: profile?.heightCm || 170,
    weightKg: latestKg || profile?.weightKg || 70,
    job: profile?.job || "desk",
    workouts: profile?.workouts ?? 2,
  }));
  const [goal, setGoal] = useState(goalId || "maintain");
  const set = (patch) => setP((cur) => ({ ...cur, ...patch }));
  const name = STEPS[step];
  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const prev = () => (step === 0 ? onClose() : setStep((s) => s - 1));

  const needs = name === "result" ? estimateNeeds(p, goal) : null;
  const g = goalById(goal);
  const targets = needs
    ? targetsFor(needs.target, { pct: split?.pct || null, rule: split?.rule || "bw", bwProtein: bodyWeightProtein(p.weightKg, g.proteinPerKg) })
    : null;
  const valid =
    name === "you" ? p.age >= 14 && p.age <= 100 : name === "body" ? p.heightCm >= 120 && p.heightCm <= 230 && p.weightKg >= 30 && p.weightKg <= 300 : true;

  return (
    <div className="page setup">
      <TopBar title="Your starting point" sub={step > 0 && step < STEPS.length - 1 ? `Step ${step} of ${STEPS.length - 2}` : undefined} onBack={prev} />
      {step > 0 && (
        <div className="setup-dots" aria-hidden="true">
          {STEPS.slice(1).map((s, i) => (
            <span key={s} className={i < step ? "on" : ""} />
          ))}
        </div>
      )}

      {name === "intro" && (
        <div className="setup-body">
          <h1 className="setup-title">Let's find a starting point</h1>
          <p className="setup-text">
            A few quick questions about you and your days, and you'll get a calorie target to start from. It takes about a
            minute, and everything stays on your phone.
          </p>
          <p className="setup-text muted">
            It's an estimate from a standard formula. Once you've logged for a couple of weeks, the app checks it against
            what actually happens and suggests something closer to you.
          </p>
        </div>
      )}

      {name === "you" && (
        <div className="setup-body">
          <h1 className="setup-title">A bit about you</h1>
          <div className="flabel">Bodies burn energy a little differently</div>
          <Choices
            label="Sex"
            value={p.sex}
            options={[
              { id: "female", label: "Female" },
              { id: "male", label: "Male" },
              { id: "unsaid", label: "Prefer not to say", note: "Uses a value halfway between" },
            ]}
            onPick={(sex) => set({ sex })}
          />
          <div className="setrow">
            <span className="setlabel">Age</span>
            <NumInput value={p.age} onChange={(age) => set({ age })} min={14} max={100} step={1} label="Age" />
          </div>
        </div>
      )}

      {name === "body" && (
        <div className="setup-body">
          <h1 className="setup-title">Height and weight</h1>
          <div className="setrow">
            <span className="setlabel">Height (cm)</span>
            <NumInput value={p.heightCm} onChange={(heightCm) => set({ heightCm })} min={120} max={230} step={1} label="Height in cm" />
          </div>
          <div className="setrow">
            <span className="setlabel">Weight (kg)</span>
            <NumInput value={p.weightKg} onChange={(weightKg) => set({ weightKg })} min={30} max={300} step={0.5} decimals={1} label="Weight in kg" />
          </div>
          <p className="hint small">Today's weight also goes into your weight log, if there isn't one for today yet.</p>
        </div>
      )}

      {name === "days" && (
        <div className="setup-body">
          <h1 className="setup-title">What are most of your days like?</h1>
          <Choices label="Your days" value={p.job} options={JOBS} onPick={(job) => set({ job })} />
        </div>
      )}

      {name === "workouts" && (
        <div className="setup-body">
          <h1 className="setup-title">How many workouts a week?</h1>
          <p className="setup-text muted">Anything that gets you properly out of breath for half an hour or more: a run, the gym, a match, a long ride.</p>
          <div className="setrow">
            <span className="setlabel">Workouts a week</span>
            <NumInput value={p.workouts} onChange={(workouts) => set({ workouts })} min={0} max={14} step={1} label="Workouts a week" />
          </div>
        </div>
      )}

      {name === "goal" && (
        <div className="setup-body">
          <h1 className="setup-title">What are you aiming for?</h1>
          <Choices label="Goal" value={goal} options={GOALS.map((x) => ({ id: x.id, label: x.label }))} onPick={setGoal} />
        </div>
      )}

      {name === "result" && needs && (
        <div className="setup-body">
          <div className="setup-big">
            <span className="setup-big-num">{fmt(needs.target)}</span>
            <span className="setup-big-unit">kcal a day to start with</span>
          </div>
          <div className="card setup-why">
            <p>At rest, your body burns about {fmt(needs.rest)} kcal a day.</p>
            <p>
              With {jobPhrase(p.job)} and {p.workouts === 0 ? "no workouts" : `${p.workouts} ${p.workouts === 1 ? "workout" : "workouts"}`} a week, that's
              about {fmt(needs.tdee)} kcal a day.
            </p>
            <p>{goalSentence(g, needs.target)}</p>
            {needs.floored && <p className="over-text">That's as low as the app will suggest: it won't go under {fmt(MIN_KCAL)} kcal a day.</p>}
          </div>
          <div className="presets-result">
            That's P {targets.protein} g · C {targets.carbs} g · F {targets.fat} g a day.
          </div>
          <p className="hint small">
            An estimate, not a prescription: real needs can be a few hundred kcal either way. After a couple of weeks of
            logging and a few weigh-ins, This week will tell you how close it was.
          </p>
        </div>
      )}

      <div className="setup-actions">
        {name === "intro" && (
          <>
            <button type="button" className="bigbtn" onClick={next}>
              Let's go
            </button>
            <button type="button" className="linkbtn setup-skip" onClick={onClose}>
              Not now
            </button>
          </>
        )}
        {name !== "intro" && name !== "result" && (
          <button type="button" className="bigbtn" disabled={!valid} onClick={next}>
            {name === "goal" ? "Show me" : "Next"}
          </button>
        )}
        {name === "result" && (
          <>
            <button type="button" className="bigbtn" onClick={() => onDone({ profile: p, goal, targets: { ...targets, kcal: needs.target } })}>
              Use these targets
            </button>
            <button type="button" className="linkbtn setup-skip" onClick={onClose}>
              Not now
            </button>
          </>
        )}
      </div>
    </div>
  );
}
