import { useEffect, useState } from "react";
import { lastNDates, fmtDateHeader, fmtShortDay } from "./dateUtils.js";
import { dayTotals, macroSplit } from "./food.js";
import { TopBar, fmtNum, MACRO_KEYS, MacroSplitBar } from "./ui.jsx";
import { weightSummary } from "./weight.js";
import { estimateExpenditure } from "./tdee.js";
import EnergyCard from "./EnergyCard.jsx";

const ADHERENCE_BAND = 0.1;

export default function WeekView({ logs, weights, targets, endDate, today, onBack, goal, onGoal, onApply, onEstimate, split, formula, onSetup }) {
  const [est] = useState(() => estimateExpenditure({ logs, weights, today }));
  useEffect(() => {
    onEstimate?.(est);
  }, [est]);
  const days = lastNDates(endDate, 7).map((date) => {
    const day = logs[date];
    const t = dayTotals(day);
    const logged = t.kcal > 0;
    return { date, ...t, logged };
  });
  const logged = days.filter((d) => d.logged);
  const avg = (k) => (logged.length ? logged.reduce((a, d) => a + d[k], 0) / logged.length : 0);
  const target = targets.kcal || 0;
  const maxKcal = Math.max(target * 1.2, ...days.map((d) => d.kcal), 1);
  const onTarget = target > 0 ? logged.filter((d) => Math.abs(d.kcal - target) <= target * ADHERENCE_BAND).length : null;
  const { rate } = weightSummary(weights);
  const avgSplit = macroSplit({ protein: avg("protein"), carbs: avg("carbs"), fat: avg("fat") });

  const W = 320;
  const H = 150;
  const top = 12;
  const bottom = 22;
  const slot = W / 7;
  const barW = slot * 0.56;
  const y = (v) => top + (1 - v / maxKcal) * (H - top - bottom);

  return (
    <div className="page">
      <TopBar title="This week" sub={`7 days to ${fmtDateHeader(endDate, today)}`} onBack={onBack} />
      <div className="card">
        <svg viewBox={`0 0 ${W} ${H}`} className="weeksvg" role="img" aria-label="Calories per day for the last 7 days">
          {target > 0 && (
            <>
              <line x1="0" x2={W} y1={y(target)} y2={y(target)} className="targetline" />
              <text x={W - 2} y={y(target) - 4} textAnchor="end" className="axislabel">
                {target} kcal
              </text>
            </>
          )}
          {days.map((d, i) => {
            const h = Math.max(0, y(0) - y(d.kcal));
            const over = target > 0 && d.kcal > target * (1 + ADHERENCE_BAND);
            return (
              <g key={d.date}>
                <rect
                  x={i * slot + (slot - barW) / 2}
                  y={y(0) - h}
                  width={barW}
                  height={h}
                  rx="3"
                  className={"bar" + (over ? " over" : "") + (d.date === endDate ? " current" : "")}
                >
                  <title>{`${d.date}: ${Math.round(d.kcal)} kcal`}</title>
                </rect>
                <text x={i * slot + slot / 2} y={H - 6} textAnchor="middle" className="axislabel">
                  {fmtShortDay(d.date)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="statgrid">
        <div className="stat card">
          <span className="stat-val">{Math.round(avg("kcal"))}</span>
          <span className="stat-label">Avg kcal ({logged.length} logged days)</span>
        </div>
        <div className="stat card">
          <span className="stat-val">{fmtNum(avg("protein"))} g</span>
          <span className="stat-label">
            Avg protein{targets.protein > 0 ? ` (target ${targets.protein} g)` : ""}
          </span>
        </div>
        <div className="stat card">
          <span className="stat-val">{onTarget == null ? "n/a" : `${onTarget}/${logged.length}`}</span>
          <span className="stat-label">{onTarget == null ? "Set a calorie target" : "Days close to your target"}</span>
        </div>
        <div className="stat card">
          <span className="stat-val">{rate == null ? "n/a" : `${rate > 0 ? "+" : ""}${rate.toFixed(2)} kg`}</span>
          <span className="stat-label">Weight trend per week</span>
        </div>
      </div>
      <h2>Macros</h2>
      <div className="card">
        {logged.length === 0 ? (
          <p className="hint small">Nothing logged this week yet.</p>
        ) : (
          <>
            <table className="macrotable">
              <thead>
                <tr>
                  <th scope="col">Per day, avg</th>
                  <th scope="col">Eaten</th>
                  <th scope="col">Target</th>
                  <th scope="col">Of kcal</th>
                </tr>
              </thead>
              <tbody>
                {MACRO_KEYS.map((m) => {
                  const a = avg(m.key);
                  const t = targets[m.key] || 0;
                  const off = t > 0 && Math.abs(a - t) > t * ADHERENCE_BAND;
                  return (
                    <tr key={m.key}>
                      <th scope="row">
                        <span className={`msplit-dot mac-${m.key}`} />
                        {m.label}
                      </th>
                      <td className={off ? "macro-off" : undefined}>{fmtNum(a)} g</td>
                      <td>{t > 0 ? `${t} g` : "none"}</td>
                      <td>{avgSplit ? `${avgSplit[m.key]}%` : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <MacroSplitBar split={avgSplit} caption="Week" />
            <MacroDays days={days} endDate={endDate} />
          </>
        )}
      </div>
      <h2>Energy target</h2>
      <EnergyCard est={est} goal={goal} targets={targets} today={today} onGoal={onGoal} onApply={onApply} split={split} formula={formula} onSetup={onSetup} />
      <div className="card">
        {days
          .slice()
          .reverse()
          .map((d) => (
            <div key={d.date} className="histrow">
              <span className="histrow-date">{fmtDateHeader(d.date, today)}</span>
              <span className="histrow-detail">
                {d.logged
                  ? `${Math.round(d.kcal)} kcal · P ${Math.round(d.protein)} · C ${Math.round(d.carbs)} · F ${Math.round(d.fat)} g`
                  : "Not logged"}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}

// One 100% bar per day: the share of that day's calories from each macro.
function MacroDays({ days, endDate }) {
  const W = 320;
  const H = 120;
  const top = 6;
  const bottom = 22;
  const slot = W / 7;
  const barW = slot * 0.56;
  const inner = H - top - bottom;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="weeksvg" role="img" aria-label="Share of calories from protein, carbs and fat for each of the last 7 days">
      {days.map((d, i) => {
        const split = macroSplit(d);
        const x = i * slot + (slot - barW) / 2;
        let y = top;
        return (
          <g key={d.date} opacity={d.date === endDate ? 1 : 0.85}>
            {split ? (
              MACRO_KEYS.map((m) => {
                const h = (split[m.key] / 100) * inner;
                const seg = (
                  <rect key={m.key} x={x} y={y} width={barW} height={Math.max(0, h)} className={`mac-${m.key}`}>
                    <title>{`${d.date}: ${m.label} ${split[m.key]}%`}</title>
                  </rect>
                );
                y += h;
                return seg;
              })
            ) : (
              <rect x={x} y={top} width={barW} height={inner} rx="3" fill="var(--surface2)" />
            )}
            <text x={i * slot + slot / 2} y={H - 6} textAnchor="middle" className="axislabel">
              {fmtShortDay(d.date)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
