import { useMemo } from "react";
import { NumInput, SettingRow, useToast } from "@shared/ui.jsx";
import { BackupPanel } from "@shared/BackupPanel.jsx";
import { validateBackup, STORAGE_KEY } from "./storage.js";
import { COUNTRIES } from "./offc.js";
import { MACROS, MACRO_PRESETS, pctFromGrams, targetsFor, bodyWeightProtein } from "./targets.js";
import { THEMES, cleanAppearance } from "./themes.js";
import { goalById } from "./tdee.js";
import { weightSummary } from "./weight.js";
import { REMINDER_CHOICES } from "./backupReminder.js";

// A row of radio chips.
function Choice({ label, value, options, onPick }) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map(([id, text]) => (
        <button
          type="button"
          key={id}
          role="radio"
          aria-checked={value === id}
          className={"chip small" + (value === id ? " sel" : "")}
          onClick={() => onPick(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function ThemePicker({ mode, value, onPick }) {
  return (
    <div className="themegrid" role="radiogroup" aria-label={mode === "light" ? "Light theme" : "Dark theme"}>
      {THEMES.filter((t) => t.mode === mode).map((t) => (
        <button
          type="button"
          key={t.id}
          role="radio"
          aria-checked={value === t.id}
          className={"themeswatch" + (value === t.id ? " sel" : "")}
          style={{ background: t.c.bg, color: t.c.text }}
          onClick={() => onPick(t.id)}
        >
          <span className="themeswatch-dots" aria-hidden="true">
            <span style={{ background: t.c.primary }} />
            <span style={{ background: t.c.surface }} />
            <span style={{ background: t.c.link }} />
          </span>
          {t.name}
        </button>
      ))}
    </div>
  );
}
import EnergyCard from "./EnergyCard.jsx";
import { CSV_TABLES, exportCsv } from "./csv.js";

export default function SettingsView({ store, today, onRestore, setSettings, onApplyTargets, formula, onSetup }) {
  const { targets, country, microTargets, water, macroPct, macroPreset, proteinRule } = store.settings;
  const appearance = cleanAppearance(store.settings.appearance);
  const setLook = (patch) => setSettings({ appearance: { ...appearance, ...patch } });

  // Protein from body weight: the weight trend times the goal's g/kg.
  const perKg = goalById(store.settings.goal).proteinPerKg;
  const trendKg = weightSummary(store.weights).trend;
  const bwProtein = bodyWeightProtein(trendKg, perKg);
  const usingBw = proteinRule === "bw" && bwProtein != null;

  // In % mode the grams follow the calorie target, the split and the protein rule.
  const recompute = (patch, kcal = targets.kcal) => {
    const pct = patch.macroPct !== undefined ? patch.macroPct : macroPct;
    const rule = patch.proteinRule || proteinRule;
    const next = pct ? targetsFor(kcal, { pct, rule, bwProtein }) : { ...targets, kcal };
    setSettings({ ...patch, targets: { ...targets, ...next } });
  };
  const setTarget = (k, v) => {
    if (macroPct && k === "kcal") recompute({}, v);
    else setSettings({ targets: { ...targets, [k]: v } });
  };
  const setPct = (k, v) => recompute({ macroPct: { ...macroPct, [k]: v }, macroPreset: "custom" });
  const pickPreset = (id) => {
    const preset = MACRO_PRESETS.find((p) => p.id === id);
    recompute({ macroPct: preset ? { ...preset.pct } : macroPct, macroPreset: id });
  };
  const setMode = (mode) => {
    if (mode === "pct" && !macroPct) {
      // Keep the grams you had as "Your own"; with none set, start from Balanced.
      const hasGrams = targets.kcal > 0 && targets.protein + targets.carbs + targets.fat > 0;
      if (hasGrams) recompute({ macroPct: pctFromGrams(targets.kcal, targets), macroPreset: "custom" });
      else recompute({ macroPct: { ...MACRO_PRESETS[0].pct }, macroPreset: "balanced" });
    }
    if (mode === "g" && macroPct) setSettings({ macroPct: null });
  };
  const setRule = (rule) => (macroPct ? recompute({ proteinRule: rule }) : setSettings({ proteinRule: rule }));
  const shownPct = usingBw ? ["carbs", "fat"] : MACROS;
  const pctSum = macroPct ? MACROS.reduce((a, m) => a + (Number(macroPct[m]) || 0), 0) : 100;
  const MACRO_LABEL = { protein: "Protein", carbs: "Carbs", fat: "Fat" };
  const MACRO_MAX = { protein: 500, carbs: 900, fat: 400 };
  const storageKb = useMemo(() => {
    try {
      const { _recovered, ...rest } = store;
      return Math.max(1, Math.round(JSON.stringify(rest).length / 1024));
    } catch {
      return null;
    }
  }, [store]);
  const toast = useToast();
  const runExport = async (t) => {
    const filename = `food-${t.id}-${today}.csv`;
    const res = await exportCsv(t.build(store), filename);
    if (res === "downloaded") toast(`Saved ${filename}`);
    else if (res === "shared") toast(`Shared ${filename}`);
    else if (res === "copied") toast(`${t.label} CSV copied to the clipboard`);
    else if (res === "failed") toast("Export failed: could not download, share or copy.");
  };
  const archivedDays = Object.keys(store.logs?.archive || {}).length;
  const macroKcal = Math.round(targets.protein * 4 + targets.carbs * 4 + targets.fat * 9);

  return (
    <div className="page page-tabs">
      <h1 className="apptitle">
        Settings<span>.</span>
      </h1>

      <h2>Look and feel</h2>
      <div className="card">
        <SettingRow label="Theme">
          <Choice
            label="Theme mode"
            value={appearance.mode}
            options={[
              ["system", "Match phone"],
              ["light", "Light"],
              ["dark", "Dark"],
            ]}
            onPick={(mode) => setLook({ mode })}
          />
        </SettingRow>
        {appearance.mode !== "dark" && (
          <>
            <div className="flabel">{appearance.mode === "system" ? "When your phone is light" : "Light theme"}</div>
            <ThemePicker mode="light" value={appearance.light} onPick={(light) => setLook({ light })} />
          </>
        )}
        {appearance.mode !== "light" && (
          <>
            <div className="flabel">{appearance.mode === "system" ? "When your phone is dark" : "Dark theme"}</div>
            <ThemePicker mode="dark" value={appearance.dark} onPick={(dark) => setLook({ dark })} />
          </>
        )}
      </div>

      <h2>Daily targets</h2>
      <p className="hint small">
        Leave a target at 0 if you'd rather not track it. Not sure where to start?{" "}
        <button type="button" className="linkbtn inline" onClick={onSetup}>
          {store.settings.profile ? "Redo the setup" : "Work it out for me"}
        </button>
      </p>
      <div className="card">
        <SettingRow label="Calories (kcal)">
          <NumInput value={targets.kcal} onChange={(v) => setTarget("kcal", v)} min={0} max={9000} step={50} label="Calorie target" />
        </SettingRow>
        <SettingRow label="Set macros in">
          <Choice
            label="Set macro targets in"
            value={macroPct ? "pct" : "g"}
            options={[
              ["g", "Grams"],
              ["pct", "% of kcal"],
            ]}
            onPick={setMode}
          />
        </SettingRow>
        <SettingRow label="Protein from">
          <Choice
            label="Protein from"
            value={proteinRule}
            options={[
              ["bw", "Body weight"],
              ["pct", "% of kcal"],
            ]}
            onPick={setRule}
          />
        </SettingRow>
        <p className="hint small">
          {proteinRule === "bw"
            ? bwProtein != null
              ? `${perKg} g per kg of body weight × ${trendKg.toFixed(1)} kg = ${bwProtein} g.`
              : "Log your weight to use this; until then protein comes from your calories."
            : "Protein is a share of your calories."}
          {!macroPct && " Used for the suggested targets in This week."}
        </p>

        {macroPct ? (
          <>
            <div className="flabel">How should it split?</div>
            <div className="presets" role="radiogroup" aria-label="Macro split">
              {[...MACRO_PRESETS, { id: "custom", name: "Your own", note: "Set each share yourself.", pct: macroPct }].map((p) => {
                const on = macroPreset === p.id;
                return (
                  <button
                    type="button"
                    key={p.id}
                    role="radio"
                    aria-checked={on}
                    className={"preset" + (on ? " sel" : "")}
                    onClick={() => pickPreset(p.id)}
                  >
                    <span className="preset-head">
                      <span className="preset-name">{p.name}</span>
                      <span className="muted">
                        {p.pct.protein} / {p.pct.carbs} / {p.pct.fat}%
                      </span>
                    </span>
                    <span className="preset-note">{p.note}</span>
                    <span className="msplit-track" aria-hidden="true">
                      <span className="msplit-seg mac-protein" style={{ width: `${p.pct.protein}%` }} />
                      <span className="msplit-seg mac-carbs" style={{ width: `${p.pct.carbs}%` }} />
                      <span className="msplit-seg mac-fat" style={{ width: `${p.pct.fat}%` }} />
                    </span>
                  </button>
                );
              })}
            </div>
            {macroPreset === "custom" &&
              shownPct.map((m) => (
                <SettingRow key={m} label={`${MACRO_LABEL[m]} (%)`}>
                  <NumInput value={macroPct[m]} onChange={(v) => setPct(m, v)} min={0} max={100} step={5} label={`${MACRO_LABEL[m]} share of calories`} />
                </SettingRow>
              ))}
            {!usingBw && pctSum !== 100 && (
              <p className="hint small over-text">The shares add up to {pctSum}%, not 100%.</p>
            )}
            {usingBw && (
              <p className="hint small">Protein comes from your weight; carbs and fat share the rest in a {macroPct.carbs}:{macroPct.fat} ratio.</p>
            )}
            <p className="presets-result">
              That's P {targets.protein} g · C {targets.carbs} g · F {targets.fat} g a day.
            </p>
          </>
        ) : (
          <>
            {MACROS.map((m) => (
              <SettingRow key={m} label={`${MACRO_LABEL[m]} (g)`}>
                <NumInput value={targets[m]} onChange={(v) => setTarget(m, v)} min={0} max={MACRO_MAX[m]} step={5} label={`${MACRO_LABEL[m]} target`} />
              </SettingRow>
            ))}
            {macroKcal > 0 && (
              <p className="hint small">
                Your macro targets add up to {macroKcal} kcal
                {targets.kcal > 0 && Math.abs(macroKcal - targets.kcal) > 50 ? `, ${macroKcal > targets.kcal ? "more" : "less"} than your calorie target.` : "."}
              </p>
            )}
          </>
        )}
      </div>

      <h2>Fibre and salt</h2>
      <p className="hint small">Shown under the macro bars on Today. Set to 0 to show totals without a target.</p>
      <div className="card">
        <SettingRow label="Fibre (g, at least)">
          <NumInput
            value={microTargets.fiber}
            onChange={(v) => setSettings({ microTargets: { ...microTargets, fiber: v } })}
            min={0}
            max={150}
            step={1}
            label="Fibre target"
          />
        </SettingRow>
        <SettingRow label="Salt (g, at most)">
          <NumInput
            value={microTargets.salt}
            onChange={(v) => setSettings({ microTargets: { ...microTargets, salt: v } })}
            min={0}
            max={30}
            step={0.5}
            label="Salt limit"
          />
        </SettingRow>
      </div>

      <h2>Water</h2>
      <div className="card">
        <SettingRow label="Count in">
          <div className="chips" role="radiogroup" aria-label="Water unit">
            {[
              ["glass", "Glasses"],
              ["ml", "ml"],
            ].map(([id, label]) => (
              <button
                type="button"
                key={id}
                role="radio"
                aria-checked={water.unit === id}
                className={"chip small" + (water.unit === id ? " sel" : "")}
                onClick={() => setSettings({ water: { ...water, unit: id } })}
              >
                {label}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow label={water.unit === "glass" ? "Glass size (ml)" : "Step per tap (ml)"}>
          <NumInput
            value={water.step}
            onChange={(v) => setSettings({ water: { ...water, step: v } })}
            min={10}
            max={2000}
            step={50}
            label="Water step in ml"
          />
        </SettingRow>
        <SettingRow label="Daily target (ml)" hint="0 hides the ring">
          <NumInput
            value={water.target}
            onChange={(v) => setSettings({ water: { ...water, target: v } })}
            min={0}
            max={10000}
            step={250}
            label="Water target in ml"
          />
        </SettingRow>
      </div>

      <h2>Energy target</h2>
      <EnergyCard
        est={store.tdee}
        goal={store.settings.goal}
        targets={targets}
        today={today}
        stale
        onGoal={(goal) => setSettings({ goal })}
        onApply={onApplyTargets}
        split={{ pct: macroPct, rule: proteinRule }}
        formula={formula}
        onSetup={onSetup}
      />

      <h2>Food search</h2>
      <p className="hint small">Open Food Facts results favour products sold in this country.</p>
      <div className="chips">
        {COUNTRIES.map((c) => (
          <button
            type="button"
            key={c.id || "world"}
            className={"chip" + (country === c.id ? " sel" : "")}
            aria-pressed={country === c.id}
            onClick={() => setSettings({ country: c.id })}
          >
            {c.label}
          </button>
        ))}
      </div>

      <h2>Units</h2>
      <p className="hint small">Metric: grams for food, kilograms for weight.</p>

      <h2>Data</h2>
      <div className="card">
        <p className="storageline">Storage used: {storageKb == null ? "unknown" : `${storageKb} KB`}</p>
        <p className="hint small">
          Food log entries older than 12 months are compacted into daily totals
          {archivedDays > 0 ? ` (${archivedDays} archived days)` : ""}. Unused foods older than a year are removed.
        </p>
      </div>

      <h2>Export CSV</h2>
      <p className="hint small">One file per table, for spreadsheets. In the Android app it opens the share sheet or copies to the clipboard.</p>
      <div className="chips">
        {CSV_TABLES.map((t) => (
          <button type="button" key={t.id} className="chip" onClick={() => runExport(t)}>
            {t.label}
          </button>
        ))}
      </div>

      <h2>Backup</h2>
      <div className="card">
        <SettingRow label="Remind me">
          <Choice
            label="Backup reminder"
            value={store.settings.backupEvery}
            options={REMINDER_CHOICES}
            onPick={(backupEvery) => setSettings({ backupEvery })}
          />
        </SettingRow>
        <p className="hint small">
          Your log lives only on this device. A backup is a file you keep somewhere else, like your computer. To restore,
          import it on any device: it's merged with what's there, nothing is overwritten.
        </p>
      </div>
      <BackupPanel
        data={store}
        onRestore={onRestore}
        validate={validateBackup}
        prefix="calories"
        storageKey={STORAGE_KEY}
      />
    </div>
  );
}
