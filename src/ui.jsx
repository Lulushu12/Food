import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

export function fmtNum(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

export function ProgressBar({ label, value, target, unit }) {
  if (!target || target <= 0) return null;
  const pct = Math.max(0, Math.min(100, (value / target) * 100));
  const over = value > target;
  return (
    <div className="pbar">
      <div className="pbar-head">
        <span className="pbar-label">{label}</span>
        <span className="pbar-val">
          {fmtNum(value)} / {fmtNum(target)}
          {unit}
        </span>
      </div>
      <div
        className="pbar-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={Math.round(target)}
        aria-valuenow={Math.round(value)}
      >
        <div className={"pbar-fill" + (over ? " over" : "")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export const MACRO_KEYS = [
  { key: "protein", label: "Protein", short: "P" },
  { key: "carbs", label: "Carbs", short: "C" },
  { key: "fat", label: "Fat", short: "F" },
];

// Stacked bar of where calories come from. split: from macroSplit().
// goal (optional): the split of the targets, shown next to each share and as
// tick marks on the bar where each goal share ends.
export function MacroSplitBar({ split, caption = "Calories from", goal = null }) {
  if (!split) return null;
  const text = MACRO_KEYS.map((m) => `${m.label} ${split[m.key]}%${goal ? ` (goal ${goal[m.key]}%)` : ""}`).join(" · ");
  const ticks = goal ? [goal.protein, goal.protein + goal.carbs] : [];
  return (
    <div className="msplit">
      <div className="msplit-wrap">
        <div className="msplit-track" role="img" aria-label={`${caption}: ${text}`}>
          {MACRO_KEYS.map((m) =>
            split[m.key] > 0 ? <span key={m.key} className={`msplit-seg mac-${m.key}`} style={{ width: `${split[m.key]}%` }} /> : null
          )}
        </div>
        {ticks.map((t, i) => (
          <span key={i} className="msplit-tick" style={{ left: `${t}%` }} aria-hidden="true" />
        ))}
      </div>
      <div className="msplit-legend" aria-hidden="true">
        <span className="muted">{caption}</span>
        {MACRO_KEYS.map((m) => (
          <span key={m.key} className="msplit-item">
            <span className={`msplit-dot mac-${m.key}`} />
            <span>
              {m.label} {split[m.key]}%{goal ? <span className="muted"> / {goal[m.key]}%</span> : null}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function Modal({ onClose, children, title, sheet = false }) {
  const id = useId();
  const boxRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement;
    const box = boxRef.current;
    const first = box?.querySelector(FOCUSABLE);
    (first || box)?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current?.();
      } else if (e.key === "Tab" && box) {
        const items = box.querySelectorAll(FOCUSABLE);
        if (!items.length) return;
        const a = items[0];
        const z = items[items.length - 1];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        } else if (!box.contains(document.activeElement)) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous && previous.isConnected && typeof previous.focus === "function") previous.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div
      className={sheet ? "sheet-backdrop" : "overlay"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={boxRef}
        className={sheet ? "sheet" : "modal card"}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? id : undefined}
        tabIndex={-1}
      >
        {title && <h3 id={id}>{title}</h3>}
        {children}
      </div>
    </div>,
    document.body
  );
}

// Line icons (24 x 24, drawn with the current text colour).
const ICONS = {
  today: "M4 6h16v14H4zM4 10h16M9 3v4M15 3v4",
  recipes: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11",
  foods: "M4 9h16l-2 11H6zM8 9l4-5 4 5",
  weight: "M5 20h14l-2-12H7zM9 8a3 3 0 0 1 6 0M12 12l2 3",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2M17 7l1.4-1.4M5.6 18.4L7 17M17 17l1.4 1.4M5.6 5.6L7 7",
  breakfast: "M12 3v2M5.6 5.6l1.4 1.4M3 12h2M19 12h2M17 7l1.4-1.4M7 17a5 5 0 0 1 10 0M3 20h18",
  lunch: "M3 11h18a9 9 0 0 1-18 0zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4",
  dinner: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  snacks: "M12 8c-2-2-7-1.5-7 4 0 4 3 8 5 8 1 0 1.5-.5 2-.5s1 .5 2 .5c2 0 5-4 5-8 0-5.5-5-6-7-4zM12 8c0-2 1-4 3-5",
  trend: "M3 17l5-5 4 4 8-8M15 8h5v5",
  check: "M5 12.5l4.5 4.5L19 7.5",
};

export function Icon({ name, size = 22, stroke = 2 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name] || ""} />
    </svg>
  );
}

const TABS = [
  { id: "today", label: "Today" },
  { id: "recipes", label: "Recipes" },
  { id: "foods", label: "Foods" },
  { id: "weight", label: "Weight" },
  { id: "settings", label: "Settings" },
];

export function TabBar({ tab, onTab }) {
  return (
    <nav className="tabbar" aria-label="Sections">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={"tabbtn" + (tab === t.id ? " active" : "")}
          aria-current={tab === t.id ? "page" : undefined}
          onClick={() => onTab(t.id)}
        >
          <span className="tabicon" aria-hidden="true">
            <Icon name={t.id} />
          </span>
          <span className="tablabel">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

export function MacroRow({ kcal, protein, carbs, fat }) {
  return (
    <div className="macrorow">
      <span className="macro kcal">{Math.round(kcal)} kcal</span>
      <span className="macro">P {fmtNum(protein)}g</span>
      <span className="macro">C {fmtNum(carbs)}g</span>
      <span className="macro">F {fmtNum(fat)}g</span>
    </div>
  );
}

export function DayNav({ date, today, onDate, label }) {
  return (
    <div className="daynav">
      <button type="button" className="iconbtn" aria-label="Previous day" onClick={() => onDate(-1)}>
        ‹
      </button>
      <button
        type="button"
        className="daynav-label"
        onClick={() => onDate(0)}
        disabled={date === today}
        aria-label={date === today ? label : `${label}. Jump to today`}
      >
        {label}
      </button>
      <button type="button" className="iconbtn" aria-label="Next day" onClick={() => onDate(1)}>
        ›
      </button>
    </div>
  );
}

export function TopBar({ title, sub, onBack, children }) {
  return (
    <div className="topbar">
      <button type="button" className="iconbtn" aria-label="Back" onClick={onBack}>
        ‹
      </button>
      <div>
        <div className="tb-title">{title}</div>
        {sub && <div className="tb-sub">{sub}</div>}
      </div>
      {children}
    </div>
  );
}
