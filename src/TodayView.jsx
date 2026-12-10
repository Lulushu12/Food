import { useEffect, useState } from "react";
import { NumInput } from "@shared/ui.jsx";
import { fmtDateHeader, addDays } from "./dateUtils.js";
import { macroSplit, dayTotals, entryMacros, macrosForGrams, entryLabel, piecesForGrams } from "./food.js";
import { Modal, fmtNum, DayNav, MacroRow, MacroSplitBar, MACRO_KEYS, Icon } from "./ui.jsx";
import { greeting } from "./summary.js";
import { remaining } from "./targets.js";
import { MEALS, MEAL_LABELS } from "./storage.js";
import WaterCard from "./WaterCard.jsx";

export default function TodayView({
  date,
  today,
  onStepDate,
  dayLogs,
  targets,
  microTargets,
  archived,
  waterMl,
  waterSettings,
  onWater,
  view,
  highlight,
  onAddFood,
  defaultMeal,
  onOpenEntry,
  onOpenMenu,
  onOpenWeek,
  onOpenNutrients,
  weekSummary,
  onSetup,
  backupReminder,
  onCloseOverlay,
  logsFor,
  onUpdateEntry,
  onDeleteEntry,
  onCopyMeal,
  onSaveTemplate,
}) {
  const totals = archived ? archivedTotals(archived) : dayTotals(dayLogs);
  const left = remaining(totals, targets);

  useEffect(() => {
    if (!highlight) return;
    const el = document.getElementById(`entry-${highlight}`);
    el?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }, [highlight]);

  let overlay = null;
  if (view.screen === "entry") {
    const entryDate = view.date || date;
    const entry = (logsFor(entryDate)[view.meal] || []).find((e) => e.id === view.entryId);
    if (entry) {
      overlay = (
        <EditEntryModal
          key={entry.id}
          entry={entry}
          onClose={onCloseOverlay}
          onSave={(patch) => {
            onUpdateEntry(entryDate, view.meal, entry.id, patch);
            onCloseOverlay();
          }}
          onDelete={() => {
            onDeleteEntry(entryDate, view.meal, entry.id);
            onCloseOverlay();
          }}
        />
      );
    }
  } else if (view.screen === "mealmenu" && MEALS.includes(view.meal)) {
    overlay = (
      <MealMenu
        meal={view.meal}
        date={date}
        entries={dayLogs[view.meal] || []}
        onClose={onCloseOverlay}
        onCopyYesterday={() => {
          onCopyMeal(addDays(date, -1), view.meal, date, view.meal);
          onCloseOverlay();
        }}
        onCopyTo={(target) => {
          onCopyMeal(date, view.meal, date, target);
          onCloseOverlay();
        }}
        onSaveTemplate={(name) => {
          onSaveTemplate(name, view.meal, dayLogs[view.meal] || []);
          onCloseOverlay();
        }}
      />
    );
  }

  return (
    <div className="page page-tabs">
      {date === today && <div className="daygreet">{greeting()}</div>}
      <DayNav date={date} today={today} onDate={onStepDate} label={fmtDateHeader(date, today)} />

      <div className="card">
        <Remaining totals={totals} targets={targets} left={left} onSetup={onSetup} />
        {MACRO_KEYS.map((m) => (
          <MacroLeft key={m.key} m={m} eaten={totals[m.key]} target={targets[m.key]} left={left[m.key]} />
        ))}
        <MacroSplitBar split={macroSplit(totals)} goal={macroSplit(targets)} />
        <MicroLine totals={totals} targets={microTargets} />
        <div className="totals-foot">
          <button type="button" className="linkbtn" onClick={onOpenNutrients}>
            All nutrients
          </button>
          <button type="button" className="linkbtn" onClick={onOpenWeek}>
            This week
          </button>
        </div>
      </div>

      {!archived && (
        <button type="button" className="bigbtn quicklog" onClick={() => onAddFood(defaultMeal)}>
          + Add to {MEAL_LABELS[defaultMeal].toLowerCase()}
        </button>
      )}

      {backupReminder && (
        <div className="card backupnudge" role="region" aria-label="Backup reminder">
          <p>
            {backupReminder.never
              ? `You've been logging for ${backupReminder.days} days and haven't saved a backup yet.`
              : `It's been ${backupReminder.days} days since your last backup.`}{" "}
            One tap keeps your history safe if something happens to this device.
          </p>
          <div className="backupnudge-actions">
            <button type="button" className="bigbtn small" onClick={backupReminder.onBackup}>
              Back up now
            </button>
            <button type="button" className="linkbtn" onClick={backupReminder.onLater}>
              Later
            </button>
          </div>
        </div>
      )}

      {date === today && weekSummary && (
        <button type="button" className="weekline" onClick={onOpenWeek}>
          <Icon name="trend" size={24} />
          <span>
            {weekSummary.lead && <strong>{weekSummary.lead} </strong>}
            {weekSummary.text}
          </span>
        </button>
      )}

      <WaterCard ml={waterMl} settings={waterSettings} onChange={onWater} readOnly={!!archived} />

      {archived && (
        <p className="hint small archived-note">
          Archived day: entries older than 12 months are kept as daily totals only ({archived.entries || 0}{" "}
          {archived.entries === 1 ? "item" : "items"} logged).
        </p>
      )}

      {!archived && MEALS.map((meal) => {
        const entries = dayLogs[meal] || [];
        const mt = entries.reduce(
          (a, e) => {
            const m = entryMacros(e);
            return { kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat };
          },
          { kcal: 0, protein: 0, carbs: 0, fat: 0 }
        );
        return (
          <section key={meal} className={`mealblock meal-${meal}`} aria-label={MEAL_LABELS[meal]}>
            <div className="mealhead">
              <div className="mealtitle">
                <span className="mealicon">
                  <Icon name={meal} size={20} />
                </span>
                <h2>
                  {MEAL_LABELS[meal]}
                  {entries.length > 0 && <span className="mealkcal"> · {Math.round(mt.kcal)} kcal</span>}
                  {entries.length > 0 && (
                    <span className="mealmacros">
                      P {fmtNum(mt.protein)}g · C {fmtNum(mt.carbs)}g · F {fmtNum(mt.fat)}g
                    </span>
                  )}
                </h2>
              </div>
              <button
                type="button"
                className="iconbtn ghosticon"
                aria-label={`${MEAL_LABELS[meal]} options`}
                onClick={() => onOpenMenu(meal)}
              >
                ⋯
              </button>
            </div>
            <div className="card">
              {entries.length === 0 && (
                <p className="hint small" style={{ margin: "4px 2px" }}>
                  Nothing here yet.
                </p>
              )}
              {entries.map((e) => {
                const m = entryMacros(e);
                return (
                  <button
                    type="button"
                    key={e.id}
                    id={`entry-${e.id}`}
                    className={"logrow" + (highlight === e.id ? " flash" : "")}
                    onClick={() => onOpenEntry(meal, e.id)}
                  >
                    <span className="logrow-main">
                      <span className="logrow-name">{e.name}</span>
                      <span className="logrow-sub">
                        {entryLabel(e)} · {Math.round(m.kcal)} kcal · P {fmtNum(m.protein)}g · C {fmtNum(m.carbs)}g · F{" "}
                        {fmtNum(m.fat)}g
                      </span>
                    </span>
                  </button>
                );
              })}
              <button type="button" className="linkbtn addfoodbtn" onClick={() => onAddFood(meal)}>
                + Add food
              </button>
            </div>
          </section>
        );
      })}
      {overlay}
    </div>
  );
}

// Target - eaten = left, as the first thing on the day: a ring with the
// number in the middle and the sum under it.
const RING_R = 80;
const RING_C = 2 * Math.PI * RING_R;

function Remaining({ totals, targets, left, onSetup }) {
  const eaten = Math.round(totals.kcal);
  const has = left.kcal != null;
  const over = has && left.kcal < 0;
  const frac = has ? Math.min(1, Math.max(0, totals.kcal / targets.kcal)) : 0;
  return (
    <div className="remain">
      <div className="ringwrap">
        <div className="ring">
          <svg width="188" height="188" viewBox="0 0 188 188" role="img" aria-label={has ? `${eaten} of ${targets.kcal} kcal eaten` : `${eaten} kcal eaten`}>
            <circle className="ring-track" cx="94" cy="94" r={RING_R} fill="none" strokeWidth="14" />
            {has && (
              <circle
                className={"ring-fill" + (over ? " over" : "")}
                cx="94"
                cy="94"
                r={RING_R}
                fill="none"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={RING_C}
                strokeDashoffset={RING_C * (1 - frac)}
                transform="rotate(-90 94 94)"
              />
            )}
          </svg>
          <div className="ring-center">
            <div className={"ring-num" + (over ? " over-text" : "")}>{has ? Math.round(Math.abs(left.kcal)) : eaten}</div>
            <div className="ring-unit">{!has ? "kcal eaten today" : over ? "kcal past your target today" : "kcal left to enjoy"}</div>
          </div>
        </div>
      </div>
      {has ? (
        <div className="remain-eq muted">{`${targets.kcal} target − ${eaten} eaten`}</div>
      ) : (
        <div className="remain-eq">
          <span className="muted">Want to see what's left? </span>
          <button type="button" className="linkbtn inline" onClick={onSetup}>
            Find your starting point
          </button>
        </div>
      )}
    </div>
  );
}

// Protein is a goal to reach; carbs and fat are budgets.
function MacroLeft({ m, eaten, target, left }) {
  const has = target > 0;
  const isGoal = m.key === "protein";
  const over = has && left < 0 && !isGoal;
  const reached = has && isGoal && left <= 0;
  const pct = has ? Math.max(0, Math.min(100, (eaten / target) * 100)) : 0;
  const v = has ? Math.round(Math.abs(left)) : 0;
  const text = !has ? "no target" : reached ? "Goal reached. Nice." : isGoal ? `${v} g to go` : over ? `${v} g past your target` : `${v} g left`;
  return (
    <div className={"mleft" + (reached ? " reached" : "")}>
      <div className="mleft-head">
        <span className="mleft-label">
          <span className={`msplit-dot mac-${m.key}`} />
          {m.label}
        </span>
        <span className="mleft-val">
          {fmtNum(eaten)}
          {has ? ` / ${target}` : ""} g
        </span>
        <span className={"mleft-left" + (over ? " over-text" : "")}>{text}</span>
      </div>
      {has && (
        <div className="pbar-track thin" role="progressbar" aria-label={m.label} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.round(eaten)}>
          <div className={`pbar-fill mac-${m.key}` + (over ? " over" : "")} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

function archivedTotals(a) {
  const hasMicro = (a.fiber || 0) + (a.sugars || 0) + (a.satFat || 0) + (a.salt || 0) > 0;
  return {
    kcal: a.kcal || 0,
    protein: a.protein || 0,
    carbs: a.carbs || 0,
    fat: a.fat || 0,
    fiber: a.fiber || 0,
    sugars: a.sugars || 0,
    satFat: a.satFat || 0,
    salt: a.salt || 0,
    entries: a.entries || 0,
    withMicros: hasMicro ? a.entries || 1 : 0,
  };
}

function MicroLine({ totals, targets }) {
  if (!totals.withMicros) return null;
  const part = (label, v, t) => `${label} ${fmtNum(v)}${t > 0 ? `/${fmtNum(t)}` : ""} g`;
  const items = [
    { key: "fiber", text: part("Fibre", totals.fiber, targets?.fiber), low: targets?.fiber > 0 && totals.fiber < targets.fiber },
    { key: "sugars", text: part("Sugars", totals.sugars, 0) },
    { key: "satFat", text: part("Sat. fat", totals.satFat, 0) },
    { key: "salt", text: part("Salt", totals.salt, targets?.salt), over: targets?.salt > 0 && totals.salt > targets.salt },
  ];
  return (
    <div className="microline">
      {items.map((it) => (
        <span key={it.key} className={"macro" + (it.over ? " over-text" : "")}>
          {it.text}
        </span>
      ))}
      {totals.withMicros < totals.entries && (
        <span className="macro microcov">
          ({totals.withMicros} of {totals.entries} items have data)
        </span>
      )}
    </div>
  );
}

function EditEntryModal({ entry, onClose, onSave, onDelete }) {
  const pw = entry.pieceWeight || (entry.pieces > 0 ? entry.grams / entry.pieces : 0);
  const isPiece = entry.pieces > 0 && pw > 0;
  // Quick entries store values per "100 g" and use grams as a multiplier:
  // a recipe logged as 2 servings has grams 200 and per-serving values. The
  // editor shows and edits the entry's totals, so convert on the way in and out.
  const qf = entry.quick && entry.grams > 0 ? entry.grams / 100 : 1;
  const tot = (v) => Math.round((Number(v) || 0) * qf * 10) / 10;
  const [grams, setGrams] = useState(entry.grams);
  const [kcal, setKcal] = useState(() => tot(entry.kcal100));
  const [protein, setProtein] = useState(() => tot(entry.protein100));
  const [carbs, setCarbs] = useState(() => tot(entry.carbs100));
  const [fat, setFat] = useState(() => tot(entry.fat100));
  const [eatenAt, setEatenAt] = useState(entry.eatenAt || "");
  const pieceFood = { pieceWeight: pw };
  const pieces = isPiece ? piecesForGrams(pieceFood, grams) : null;

  const m = entry.quick
    ? { kcal, protein, carbs, fat }
    : macrosForGrams(entry, grams);

  const save = () => {
    const time = /^\d{2}:\d{2}$/.test(eatenAt) ? { eatenAt } : {};
    if (entry.quick) {
      const per = (v) => (Number(v) || 0) / qf;
      onSave({ kcal100: per(kcal), protein100: per(protein), carbs100: per(carbs), fat100: per(fat), ...time });
    }
    else onSave(isPiece ? { grams, pieces, pieceWeight: pw, ...time } : { grams, ...time });
  };

  return (
    <Modal onClose={onClose} title={entry.name}>
      {entry.quick ? (
        <>
          {qf !== 1 && <p className="hint small">Totals for {fmtNum(qf)} servings.</p>}
          <div className="setrow">
            <span className="setlabel">Calories (kcal)</span>
            <NumInput value={kcal} onChange={setKcal} min={0} max={9000} step={10} label="Calories" />
          </div>
          <div className="setrow">
            <span className="setlabel">Protein (g)</span>
            <NumInput value={protein} onChange={setProtein} min={0} max={500} step={1} label="Protein" />
          </div>
          <div className="setrow">
            <span className="setlabel">Carbs (g)</span>
            <NumInput value={carbs} onChange={setCarbs} min={0} max={900} step={1} label="Carbs" />
          </div>
          <div className="setrow">
            <span className="setlabel">Fat (g)</span>
            <NumInput value={fat} onChange={setFat} min={0} max={400} step={1} label="Fat" />
          </div>
        </>
      ) : (
        <>
          {isPiece && (
            <div className="setrow">
              <span className="setlabel">Pieces ({fmtNum(pw)} g each)</span>
              <NumInput
                value={pieces}
                onChange={(p) => setGrams(Math.round(p * pw * 10) / 10)}
                min={0}
                max={99}
                step={1}
                decimals={1}
                label="Pieces"
              />
            </div>
          )}
          <div className="setrow">
            <span className="setlabel">Grams</span>
            <NumInput value={grams} onChange={setGrams} min={0} max={5000} step={5} label="Grams" />
          </div>
        </>
      )}
      <div className="setrow">
        <label className="setlabel" htmlFor="entry-time">
          Eaten at
        </label>
        <input
          id="entry-time"
          className="input timeinput"
          type="time"
          value={eatenAt}
          onChange={(e) => setEatenAt(e.target.value)}
        />
      </div>
      <div className="card inset">
        <MacroRow {...m} />
      </div>
      <div className="btnrow" style={{ justifyContent: "space-between" }}>
        <button type="button" className="linkbtn danger-text" onClick={onDelete}>
          Delete
        </button>
        <div className="btnrow-inner">
          <button type="button" className="linkbtn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="bigbtn" onClick={save} disabled={!entry.quick && !(grams > 0)}>
            Save
          </button>
        </div>
      </div>
    </Modal>
  );
}

function MealMenu({ meal, date, entries, onClose, onCopyYesterday, onCopyTo, onSaveTemplate }) {
  const [mode, setMode] = useState(null);
  const [name, setName] = useState(`${MEAL_LABELS[meal]} ${date.slice(5)}`);
  const others = MEALS.filter((m) => m !== meal);

  return (
    <Modal sheet onClose={onClose} title={`${MEAL_LABELS[meal]} options`}>
      {mode === null && (
        <div className="menu-list">
          <button type="button" className="menu-item" onClick={onCopyYesterday}>
            Copy from yesterday
          </button>
          <button type="button" className="menu-item" disabled={!entries.length} onClick={() => setMode("copy")}>
            Copy to another meal
          </button>
          <button type="button" className="menu-item" disabled={!entries.length} onClick={() => setMode("template")}>
            Save as template
          </button>
          <button type="button" className="menu-item muted" onClick={onClose}>
            Cancel
          </button>
        </div>
      )}
      {mode === "copy" && (
        <>
          <p className="hint small">Copy {entries.length} {entries.length === 1 ? "item" : "items"} to:</p>
          <div className="chips">
            {others.map((m) => (
              <button type="button" key={m} className="chip" onClick={() => onCopyTo(m)}>
                {MEAL_LABELS[m]}
              </button>
            ))}
          </div>
          <button type="button" className="linkbtn" onClick={() => setMode(null)}>
            Back
          </button>
        </>
      )}
      {mode === "template" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onSaveTemplate(name.trim());
          }}
        >
          <label className="flabel" htmlFor="tpl-name">
            Template name
          </label>
          <input id="tpl-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          <p className="hint small">
            Saves the {entries.length} {entries.length === 1 ? "item" : "items"} in this meal. Apply it from Add food.
          </p>
          <div className="sheet-actions">
            <button type="button" className="bigbtn secondary" onClick={() => setMode(null)}>
              Back
            </button>
            <button type="submit" className="bigbtn" disabled={!name.trim()}>
              Save template
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
