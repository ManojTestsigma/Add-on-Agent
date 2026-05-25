import { useState, useEffect, useMemo } from "react";
import { getUserName } from "../../auth";

// ── Constants ──────────────────────────────────────────────────────────────────
const HORIZON    = 24;
const SPRINTS_MO = 2;
const CAP_RATIO  = 0.65;
const OUT_CEIL   = 5;

// ── Defaults (US team → $60K license is ~11% of team cost) ────────────────────
const DEFAULTS = {
  meta:       { currency: "USD" },
  team:       { manualEngineers: 4, automationEngineers: 2, manualAnnualCost: 85000,
                automationAnnualCost: 110000, currentAutomationPct: 20,
                workingDaysPerMonth: 20, hoursPerDay: 8 },
  effort:     { cyclesPerMonth: 2, manualExecutionHrsPerCycle: 120,
                automationExecutionHrsPerCycle: 18, maintenanceHrsPerCycle: 32,
                debugHrsPerCycle: 24, newAuthoringHrsPerSprint: 40 },
  withTS:     { targetAutomationPct: 80, authoringSpeedMultiplier: 3,
                maintenanceReductionPct: 65 },
  commercial: { annualLicenseCost: 60000, rolloutMonths: 3 },
};

const CURRENCIES = {
  USD: { sym: "$", loc: "en-US" },
  INR: { sym: "₹", loc: "en-IN" },
  EUR: { sym: "€", loc: "de-DE" },
  GBP: { sym: "£", loc: "en-GB" },
};

// ── Design tokens ──────────────────────────────────────────────────────────────
const C = {
  bg:        "#0d1117",
  surface:   "#161b22",
  surface2:  "#1c2333",
  border:    "#30363d",
  border2:   "#21262d",
  green:     "#3fb950",
  greenDim:  "#238636",
  greenGlow: "rgba(63,185,80,0.15)",
  amber:     "#e3b341",
  red:       "#f85149",
  text:      "#e6edf3",
  text2:     "#8b949e",
  text3:     "#484f58",
};

// ── Utilities ──────────────────────────────────────────────────────────────────
function clamp(v, a, b) { return Math.min(Math.max(v, a), b); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function toNum(v) { const n = parseFloat(v); return isNaN(n) ? 0 : n; }

// ── Formula engine ─────────────────────────────────────────────────────────────
function derive(inp) {
  const ca  = clamp(toNum(inp.team.currentAutomationPct),  0, 100) / 100;
  const ta  = clamp(toNum(inp.withTS.targetAutomationPct), 0, 100) / 100;
  const manShareToday  = 1 - ca;
  const manShareWithTS = 1 - ta;
  const mrRatio  = manShareToday > 0 ? clamp(manShareWithTS / manShareToday, 0, 1) : 0;
  const totalEng = toNum(inp.team.manualEngineers) + toNum(inp.team.automationEngineers);
  const moWkHrs  = toNum(inp.team.workingDaysPerMonth) * toNum(inp.team.hoursPerDay);
  const yrWkHrs  = moWkHrs * 12;
  const manRate  = yrWkHrs > 0 ? toNum(inp.team.manualAnnualCost)      / yrWkHrs : 0;
  const autoRate = yrWkHrs > 0 ? toNum(inp.team.automationAnnualCost)  / yrWkHrs : 0;
  const cycles   = Math.max(toNum(inp.effort.cyclesPerMonth), 1);
  const capPerCy = totalEng * toNum(inp.team.hoursPerDay)
                 * (toNum(inp.team.workingDaysPerMonth) / cycles);
  const recurHrs = toNum(inp.effort.manualExecutionHrsPerCycle)
                 + toNum(inp.effort.automationExecutionHrsPerCycle)
                 + toNum(inp.effort.maintenanceHrsPerCycle)
                 + toNum(inp.effort.debugHrsPerCycle);
  const authMoHrs = toNum(inp.effort.newAuthoringHrsPerSprint) * SPRINTS_MO;
  const maintRed  = clamp(toNum(inp.withTS.maintenanceReductionPct), 0, 100) / 100;
  return { ca, ta, manShareToday, manShareWithTS, mrRatio, totalEng,
           moWkHrs, manRate, autoRate, capPerCy, recurHrs, authMoHrs, maintRed };
}

function calcBaseline(inp) {
  const d      = derive(inp);
  const cycles = Math.max(toNum(inp.effort.cyclesPerMonth), 1);
  const dbMo   = toNum(inp.effort.debugHrsPerCycle) * cycles;
  const manHrs = toNum(inp.effort.manualExecutionHrsPerCycle) * cycles + dbMo * d.manShareToday;
  const autHrs = toNum(inp.effort.automationExecutionHrsPerCycle) * cycles
               + toNum(inp.effort.maintenanceHrsPerCycle) * cycles
               + dbMo * d.ca + d.authMoHrs;
  return { manHrs, autHrs,
           manCost: manHrs * d.manRate, autCost: autHrs * d.autoRate,
           totalMo: manHrs * d.manRate + autHrs * d.autoRate };
}

function calcWithTS(inp) {
  const d      = derive(inp);
  const cycles = Math.max(toNum(inp.effort.cyclesPerMonth), 1);
  const dbMo   = toNum(inp.effort.debugHrsPerCycle) * cycles;
  const spd    = Math.max(toNum(inp.withTS.authoringSpeedMultiplier), 1);
  const manHrs = toNum(inp.effort.manualExecutionHrsPerCycle) * cycles * d.mrRatio
               + dbMo * d.manShareWithTS;
  const autHrs = d.authMoHrs / spd
               + toNum(inp.effort.maintenanceHrsPerCycle) * cycles * (1 - d.maintRed)
               + dbMo * d.ta * (1 - d.maintRed);
  const licMo  = toNum(inp.commercial.annualLicenseCost) / 12;
  return { manHrs, autHrs,
           manCost: manHrs * d.manRate, autCost: autHrs * d.autoRate, licMo,
           totalMo: manHrs * d.manRate + autHrs * d.autoRate + licMo };
}

function calcMonthly(inp) {
  const base = calcBaseline(inp);
  const ts   = calcWithTS(inp);
  const d    = derive(inp);
  let rawSav = base.totalMo - ts.totalMo;

  // Capacity cap — hours freed ≤ 65% of total team capacity
  const baseHrs = base.manHrs + base.autHrs;
  const tsHrs   = ts.manHrs   + ts.autHrs;
  const rawHrs  = Math.max(0, baseHrs - tsHrs);
  const maxHrs  = d.totalEng * d.moWkHrs * CAP_RATIO;
  const capR    = rawHrs > 0 && rawHrs > maxHrs ? maxHrs / rawHrs : 1;
  rawSav       *= capR;

  // Output ceiling — net savings ≤ 5× monthly license
  const licMo   = toNum(inp.commercial.annualLicenseCost) / 12;
  const fullSav = Math.min(rawSav, licMo * OUT_CEIL);

  const rollout = Math.max(toNum(inp.commercial.rolloutMonths), 1);
  const months  = [];
  let cum       = 0;
  for (let m = 1; m <= HORIZON; m++) {
    const ramp  = Math.min(m / rollout, 1);
    const moSav = fullSav * ramp;
    cum += moSav;
    months.push({ month: m, ramp, baseMo: base.totalMo,
                  tsMo: base.totalMo - moSav, moSav, cum });
  }
  return { base, ts, fullSav, hrsSavedMo: Math.min(rawHrs, maxHrs), months };
}

function calcSummary(inp) {
  const mo  = calcMonthly(inp);
  const d   = derive(inp);
  const yr1 = mo.months.slice(0,  12).reduce((s, r) => s + r.moSav, 0);
  const yr2 = mo.months.slice(12, 24).reduce((s, r) => s + r.moSav, 0);
  const fte = d.moWkHrs > 0 ? mo.hrsSavedMo / d.moWkHrs : 0;
  let payback = null;
  for (let i = 0; i < mo.months.length; i++) {
    if (mo.months[i].cum > 0 && mo.months.slice(i).every(r => r.cum > 0)) {
      payback = mo.months[i].month; break;
    }
  }
  return { base: mo.base, ts: mo.ts, months: mo.months, yr1, yr2,
           hrsSavedMo: mo.hrsSavedMo, fte, payback, fullSav: mo.fullSav };
}

function validateInputs(inp) {
  const errors = [], warnings = [];
  const d = derive(inp);
  if (toNum(inp.team.currentAutomationPct) >= toNum(inp.withTS.targetAutomationPct))
    errors.push({ field: "targetAutomationPct",
      msg: "Target automation must be higher than current coverage." });
  if (toNum(inp.commercial.annualLicenseCost) <= 0)
    errors.push({ field: "annualLicenseCost",
      msg: "Annual license cost must be greater than zero." });
  if (d.totalEng <= 0)
    errors.push({ field: "manualEngineers",
      msg: "At least one QA engineer required." });
  if (d.recurHrs > d.capPerCy && d.capPerCy > 0)
    warnings.push({ field: "cyclesPerMonth",
      msg: `Current effort ${Math.round(d.recurHrs)} hrs exceeds ${Math.round(d.capPerCy)} hrs of capacity per cycle.` });
  return { errors, warnings };
}

// ── Formatters ─────────────────────────────────────────────────────────────────
function fMoney(v, cur) {
  if (!Number.isFinite(v)) return "—";
  const m = CURRENCIES[cur] || CURRENCIES.USD;
  return m.sym + Math.round(v).toLocaleString(m.loc);
}
function fCompact(v, cur) {
  if (!Number.isFinite(v)) return "—";
  const m = CURRENCIES[cur] || CURRENCIES.USD;
  const a = Math.abs(v);
  if (a >= 1e6) return m.sym + (v / 1e6).toFixed(1) + "M";
  if (a >= 1e3) return m.sym + Math.round(v / 1e3) + "K";
  return m.sym + Math.round(v);
}
function fNum(v, d = 0) {
  if (!Number.isFinite(v)) return "—";
  return v.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
}
function fPct(v, d = 0) {
  if (!Number.isFinite(v)) return "—";
  return v.toFixed(d) + "%";
}

// ── Shared input styles ────────────────────────────────────────────────────────
const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238b949e' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`;

function iSt(hasErr) {
  return { width: "100%", padding: "10px 14px", border: `1px solid ${hasErr ? C.red : C.border}`,
           borderRadius: 8, background: C.surface2, color: C.text, fontSize: 13,
           fontFamily: "Outfit,sans-serif", outline: "none", boxSizing: "border-box",
           transition: "border-color 120ms" };
}
function sSt(hasErr) {
  return { ...iSt(hasErr), paddingRight: 32, WebkitAppearance: "none", appearance: "none",
           backgroundImage: CHEVRON, backgroundRepeat: "no-repeat",
           backgroundPosition: "right 12px center", cursor: "pointer" };
}

const LBL = { fontSize: 12, fontWeight: 600, color: C.text2, letterSpacing: "0.01em",
              display: "block", marginBottom: 6 };
const SM  = { fontSize: 11, color: C.text3, marginTop: 4, lineHeight: 1.45,
              fontFamily: "Outfit,sans-serif" };
const ERR = { fontSize: 11, color: C.red, marginTop: 4, fontWeight: 600,
              fontFamily: "Outfit,sans-serif" };

// ── Savings chart (SVG) ────────────────────────────────────────────────────────
function SavingsChart({ months, currency, paybackMonth, rolloutMonths }) {
  const W = 900, H = 300;
  const pad = { t: 22, r: 24, b: 36, l: 72 };
  const iW  = W - pad.l - pad.r;
  const iH  = H - pad.t  - pad.b;

  const vals = months.map(m => m.cum);
  const minY = Math.min(0, ...vals);
  const maxY = Math.max(...vals, 0);
  const yMin = maxY === minY ? minY - 1 : minY;
  const yMax = maxY === minY ? maxY + 1 : maxY;

  const xOf = m => pad.l + ((m - 1) / (months.length - 1)) * iW;
  const yOf = v => pad.t + (1 - (v - yMin) / (yMax - yMin)) * iH;

  const linePts = months.map((r, i) =>
    `${i === 0 ? "M" : "L"} ${xOf(r.month).toFixed(1)} ${yOf(r.cum).toFixed(1)}`
  ).join(" ");
  const last = months[months.length - 1];
  const area = `${linePts} L ${xOf(last.month).toFixed(1)} ${yOf(0).toFixed(1)} L ${xOf(1).toFixed(1)} ${yOf(0).toFixed(1)} Z`;
  const z0   = yOf(0);
  const rollW = rolloutMonths > 1 ? xOf(rolloutMonths) - xOf(1) : iW / months.length;

  const gridTs = [0, 0.25, 0.5, 0.75, 1].map(t => ({
    gv: yMin + (yMax - yMin) * t,
    gy: pad.t + (1 - t) * iH,
  }));
  const tickMs = [1, 3, 6, 9, 12, 18, 24];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"
      style={{ width: "100%", minHeight: 300, display: "block", borderRadius: 10,
               background: C.surface2, border: `1px solid ${C.border2}` }}
      aria-label="Cumulative savings chart">

      <rect x={pad.l} y={pad.t} width={rollW} height={iH} fill="rgba(63,185,80,0.07)" />
      <text x={pad.l + 10} y={pad.t + 16} fill={C.text2} fontSize="11" fontWeight="600"
        fontFamily="Outfit,sans-serif">Rollout</text>

      {gridTs.map(({ gv, gy }, i) => (
        <g key={i}>
          <line x1={pad.l} y1={gy} x2={W - pad.r} y2={gy} stroke="rgba(255,255,255,0.07)" />
          <text x={pad.l - 10} y={gy + 4} textAnchor="end" fill={C.text3}
            fontSize="10" fontFamily="DM Mono,monospace">
            {fCompact(gv, currency)}
          </text>
        </g>
      ))}

      <line x1={pad.l} y1={z0} x2={W - pad.r} y2={z0}
        stroke="rgba(230,237,243,0.18)" strokeWidth="1.2" />
      <path d={area} fill="rgba(63,185,80,0.10)" />
      <path d={linePts} fill="none" stroke={C.green} strokeWidth="3"
        strokeLinecap="round" strokeLinejoin="round" />

      {paybackMonth && (
        <g>
          <line x1={xOf(paybackMonth)} y1={pad.t} x2={xOf(paybackMonth)} y2={H - pad.b}
            stroke={C.amber} strokeWidth="1.5" strokeDasharray="5 5" />
          <circle cx={xOf(paybackMonth)} cy={yOf(months[paybackMonth - 1].cum)}
            r="5" fill={C.amber} />
          <text x={Math.min(xOf(paybackMonth) + 9, W - 110)} y={pad.t + 15}
            fill={C.amber} fontSize="11" fontWeight="700" fontFamily="Outfit,sans-serif">
            Break-even · M{paybackMonth}
          </text>
        </g>
      )}

      {tickMs.map(m => (
        <text key={m} x={xOf(m)} y={H - 10} textAnchor="middle"
          fill={C.text3} fontSize="10" fontFamily="Outfit,sans-serif">M{m}</text>
      ))}
    </svg>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function ROICalculator() {
  const [inputs,          setInputs]          = useState(clone(DEFAULTS));
  const [view,            setView]            = useState("input");
  const [summary,         setSummary]         = useState(null);
  const [showErrors,      setShowErrors]      = useState(false);
  const [showAssumptions, setShowAssumptions] = useState(false);

  // Load Google Fonts
  useEffect(() => {
    const l = document.createElement("link");
    l.rel  = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Mono:wght@400;500&family=Outfit:wght@300;400;500;600&display=swap";
    document.head.appendChild(l);
    return () => { if (document.head.contains(l)) document.head.removeChild(l); };
  }, []);

  // Update a nested field — store raw string so inputs don't get a leading zero
  // when the user clears and retypes. toNum() in the formula handles conversion.
  function setF(group, key, val) {
    setInputs(prev => ({ ...prev, [group]: { ...prev[group], [key]: val } }));
  }

  // Live preview (reactive)
  const preview = useMemo(() => {
    const v = validateInputs(inputs);
    if (v.errors.length > 0) return null;
    try { return calcSummary(inputs); } catch { return null; }
  }, [inputs]);

  const validation = useMemo(() => validateInputs(inputs), [inputs]);

  const residualManual = 100 - clamp(toNum(inputs.withTS.targetAutomationPct), 0, 100);

  function errFor(field) {
    return showErrors ? validation.errors.find(e => e.field === field)?.msg : null;
  }
  function warnFor(field) {
    return validation.warnings.find(w => w.field === field)?.msg;
  }

  function handleCalculate() {
    setShowErrors(true);
    if (validation.errors.length > 0) return;
    const r = calcSummary(inputs);
    setSummary(r);
    setShowAssumptions(false);
    setView("results");
    window.scrollTo({ top: 0, behavior: "smooth" });
    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tab: "ROICalculator",
        row: {
          Timestamp: new Date().toISOString(),
          User: getUserName() || "Unknown",
          Input: `${inputs.team.manualEngineers + inputs.team.automationEngineers} eng / ${inputs.meta.currency} / $${inputs.commercial.annualLicenseCost}`,
        },
      }),
    }).catch(() => {});
  }

  function handleReset() {
    setInputs(clone(DEFAULTS));
    setSummary(null);
    setView("input");
    setShowErrors(false);
    setShowAssumptions(false);
  }

  // ── Reusable section header ──────────────────────────────────────────────────
  function SecHead({ title, copy, chip }) {
    return (
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start",
                    gap: 16, marginBottom: 18 }}>
        <div>
          <div style={{ fontFamily: "DM Serif Display,serif", fontSize: 18, fontWeight: 400,
                        letterSpacing: "-0.02em", color: C.text, marginBottom: 4 }}>{title}</div>
          <p style={{ color: C.text2, fontSize: 13, lineHeight: 1.5 }}>{copy}</p>
        </div>
        <div style={{ padding: "6px 12px", borderRadius: 999, background: C.surface2,
                      border: `1px solid ${C.border}`, color: C.text2, fontSize: 11,
                      fontWeight: 600, whiteSpace: "nowrap", flexShrink: 0 }}>{chip}</div>
      </div>
    );
  }

  // ── Input screen ─────────────────────────────────────────────────────────────
  function InputScreen() {
    const grid2 = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 16 };
    const secSt = { padding: "22px 24px", borderBottom: `1px solid ${C.border2}` };

    return (
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 300px", gap: 24, alignItems: "start" }}>

        {/* ── Left: form ── */}
        <div>
          {/* Alert stack */}
          {showErrors && (validation.errors.length > 0 || validation.warnings.length > 0) && (
            <div style={{ marginBottom: 18, display: "grid", gap: 10 }}>
              {[...validation.errors, ...validation.warnings].map((item, i) => {
                const isErr = validation.errors.includes(item);
                return (
                  <div key={i} style={{ padding: "12px 14px", borderRadius: 10, fontSize: 13,
                                        lineHeight: 1.55, fontFamily: "Outfit,sans-serif",
                                        borderLeft: `3px solid ${isErr ? C.red : C.amber}`,
                                        background: isErr ? "rgba(248,81,73,0.08)" : "rgba(227,179,65,0.08)",
                                        color: isErr ? "#f85149" : "#e3b341" }}>
                    {item.msg}
                  </div>
                );
              })}
            </div>
          )}

          <div style={{ background: C.surface, border: `1px solid ${C.border2}`, borderRadius: 12,
                        overflow: "hidden", boxShadow: "0 8px 32px rgba(0,0,0,0.45)" }}>

            {/* Section A — Team Today */}
            <div style={secSt}>
              <SecHead title="Section A · Team Today"
                copy="Capture the team's size, cost, and working patterns."
                chip="Team inputs" />
              <div style={grid2}>
                <div>
                  <label style={LBL}>Currency</label>
                  <select value={inputs.meta.currency}
                    onChange={e => setF("meta", "currency", e.target.value)}
                    style={sSt(false)}>
                    <option value="USD">USD — US Dollar</option>
                    <option value="INR">INR — Indian Rupee</option>
                    <option value="EUR">EUR — Euro</option>
                    <option value="GBP">GBP — British Pound</option>
                  </select>
                </div>
                <div>
                  <label style={LBL}>Manual QA headcount</label>
                  <input type="number" min="0" step="1" value={inputs.team.manualEngineers}
                    onChange={e => setF("team", "manualEngineers", e.target.value)}
                    style={iSt(!!errFor("manualEngineers"))} />
                  {errFor("manualEngineers") && <div style={ERR}>{errFor("manualEngineers")}</div>}
                </div>
                <div>
                  <label style={LBL}>Automation QA headcount</label>
                  <input type="number" min="0" step="1" value={inputs.team.automationEngineers}
                    onChange={e => setF("team", "automationEngineers", e.target.value)}
                    style={iSt(false)} />
                </div>
                <div>
                  <label style={LBL}>Manual QA annual cost / engineer</label>
                  <input type="number" min="0" step="1000" value={inputs.team.manualAnnualCost}
                    onChange={e => setF("team", "manualAnnualCost", e.target.value)}
                    style={iSt(false)} />
                </div>
                <div>
                  <label style={LBL}>Automation QA annual cost / engineer</label>
                  <input type="number" min="0" step="1000" value={inputs.team.automationAnnualCost}
                    onChange={e => setF("team", "automationAnnualCost", e.target.value)}
                    style={iSt(false)} />
                </div>
                <div>
                  <label style={LBL}>Current automation coverage %</label>
                  <input type="number" min="0" max="100" step="1"
                    value={inputs.team.currentAutomationPct}
                    onChange={e => setF("team", "currentAutomationPct", e.target.value)}
                    style={iSt(false)} />
                  <small style={SM}>Current automated share of the regression footprint.</small>
                </div>
                <div>
                  <label style={LBL}>Working days / month</label>
                  <input type="number" min="1" max="31" step="1"
                    value={inputs.team.workingDaysPerMonth}
                    onChange={e => setF("team", "workingDaysPerMonth", e.target.value)}
                    style={iSt(false)} />
                </div>
                <div>
                  <label style={LBL}>Working hours / day</label>
                  <input type="number" min="1" max="24" step="0.5"
                    value={inputs.team.hoursPerDay}
                    onChange={e => setF("team", "hoursPerDay", e.target.value)}
                    style={iSt(false)} />
                </div>
              </div>
            </div>

            {/* Section B — Testing Effort Per Cycle */}
            <div style={secSt}>
              <SecHead title="Section B · Testing Effort Per Cycle"
                copy="Ask how many hours the team spends per cycle on each bucket below."
                chip="Recurring today" />
              <div style={grid2}>
                <div>
                  <label style={LBL}>Cycles per month</label>
                  <input type="number" min="1" step="1" value={inputs.effort.cyclesPerMonth}
                    onChange={e => setF("effort", "cyclesPerMonth", e.target.value)}
                    style={iSt(false)} />
                  {warnFor("cyclesPerMonth") && (
                    <div style={{ ...ERR, color: C.amber }}>{warnFor("cyclesPerMonth")}</div>
                  )}
                </div>
                <div>
                  <label style={LBL}>Manual test execution hrs / cycle</label>
                  <input type="number" min="0" step="1"
                    value={inputs.effort.manualExecutionHrsPerCycle}
                    onChange={e => setF("effort", "manualExecutionHrsPerCycle", e.target.value)}
                    style={iSt(false)} />
                  <small style={SM}>Hours running manual regression every cycle.</small>
                </div>
                <div>
                  <label style={LBL}>Automated execution hrs / cycle</label>
                  <input type="number" min="0" step="1"
                    value={inputs.effort.automationExecutionHrsPerCycle}
                    onChange={e => setF("effort", "automationExecutionHrsPerCycle", e.target.value)}
                    style={iSt(false)} />
                  <small style={SM}>Human time supervising and re-running the automated suite.</small>
                </div>
                <div>
                  <label style={LBL}>Test maintenance hrs / cycle</label>
                  <input type="number" min="0" step="1"
                    value={inputs.effort.maintenanceHrsPerCycle}
                    onChange={e => setF("effort", "maintenanceHrsPerCycle", e.target.value)}
                    style={iSt(false)} />
                  <small style={SM}>Suite upkeep, locator fixes, flaky test stabilisation.</small>
                </div>
                <div>
                  <label style={LBL}>Bug retest / debug hrs / cycle</label>
                  <input type="number" min="0" step="1" value={inputs.effort.debugHrsPerCycle}
                    onChange={e => setF("effort", "debugHrsPerCycle", e.target.value)}
                    style={iSt(false)} />
                  <small style={SM}>Diagnosing failures and retesting fixes.</small>
                </div>
                <div>
                  <label style={LBL}>New test authoring hrs / sprint</label>
                  <input type="number" min="0" step="1"
                    value={inputs.effort.newAuthoringHrsPerSprint}
                    onChange={e => setF("effort", "newAuthoringHrsPerSprint", e.target.value)}
                    style={iSt(false)} />
                  <small style={SM}>Assumes {SPRINTS_MO} sprints per month in the model.</small>
                </div>
              </div>
            </div>

            {/* Section C — With Testsigma */}
            <div style={secSt}>
              <SecHead title="Section C · With Testsigma"
                copy="Conservative defaults — designed to survive CFO scrutiny. Editable live."
                chip="Editable live" />
              <div style={grid2}>
                <div>
                  <label style={LBL}>Target automation coverage %</label>
                  <input type="number" min="0" max="100" step="1"
                    value={inputs.withTS.targetAutomationPct}
                    onChange={e => setF("withTS", "targetAutomationPct", e.target.value)}
                    style={iSt(!!errFor("targetAutomationPct"))} />
                  {errFor("targetAutomationPct") && (
                    <div style={ERR}>{errFor("targetAutomationPct")}</div>
                  )}
                </div>
                <div>
                  <label style={LBL}>Authoring speed vs current process</label>
                  <input type="number" min="1" max="5" step="0.1"
                    value={inputs.withTS.authoringSpeedMultiplier}
                    onChange={e => setF("withTS", "authoringSpeedMultiplier", e.target.value)}
                    style={iSt(false)} />
                  <small style={SM}>3× = effort drops to one-third. Max 5×. Authoring is ~15% of total effort — maintenance and execution drive the larger savings.</small>
                </div>
                <div>
                  <label style={LBL}>Maintenance reduction %</label>
                  <input type="number" min="0" max="100" step="1"
                    value={inputs.withTS.maintenanceReductionPct}
                    onChange={e => setF("withTS", "maintenanceReductionPct", e.target.value)}
                    style={iSt(false)} />
                </div>
                <div>
                  <label style={{ ...LBL, opacity: 0.6 }}>Residual manual effort % (auto)</label>
                  <input type="text" readOnly value={fPct(residualManual)}
                    style={{ ...iSt(false), opacity: 0.55, cursor: "not-allowed" }} />
                  <small style={SM}>Auto-derived from target coverage.</small>
                </div>
              </div>
            </div>

            {/* Section D — Commercial */}
            <div style={{ padding: "22px 24px" }}>
              <SecHead title="Section D · Commercial"
                copy="Keep this close to the actual quote. Rollout affects how quickly savings ramp."
                chip="Commercial" />
              <div style={grid2}>
                <div>
                  <label style={LBL}>Annual Testsigma license</label>
                  <input type="number" min="1" step="1000"
                    value={inputs.commercial.annualLicenseCost}
                    onChange={e => setF("commercial", "annualLicenseCost", e.target.value)}
                    style={iSt(!!errFor("annualLicenseCost"))} />
                  {errFor("annualLicenseCost") && (
                    <div style={ERR}>{errFor("annualLicenseCost")}</div>
                  )}
                </div>
                <div>
                  <label style={LBL}>Rollout timeline (months)</label>
                  <input type="number" min="1" max="24" step="1"
                    value={inputs.commercial.rolloutMonths}
                    onChange={e => setF("commercial", "rolloutMonths", e.target.value)}
                    style={iSt(false)} />
                  <small style={SM}>Savings scale linearly from 0% to 100% over this period.</small>
                </div>
              </div>
            </div>

            {/* Form footer */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                          gap: 16, flexWrap: "wrap", padding: "20px 24px",
                          background: "rgba(63,185,80,0.03)",
                          borderTop: `1px solid ${C.border2}` }}>
              <div style={{ color: C.text3, fontSize: 12, lineHeight: 1.5, maxWidth: 500,
                            fontFamily: "Outfit,sans-serif" }}>
                Effort-based model only. Savings capped at {CAP_RATIO * 100}% of team capacity
                and {OUT_CEIL}× annual license cost to keep outputs CFO-credible.
              </div>
              <div style={{ display: "flex", gap: 12 }}>
                <button onClick={handleReset}
                  style={{ padding: "11px 18px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                           cursor: "pointer", background: C.surface2, border: `1px solid ${C.border}`,
                           color: C.text2, fontFamily: "Outfit,sans-serif" }}>Reset</button>
                <button onClick={handleCalculate}
                  style={{ padding: "11px 18px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                           cursor: "pointer", background: C.green, border: `1px solid ${C.greenDim}`,
                           color: "#000", fontFamily: "Outfit,sans-serif" }}>
                  Calculate &amp; Present
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* ── Right: live preview ── */}
        <aside style={{ position: "sticky", top: 68,
                        background: `radial-gradient(circle at top right, rgba(63,185,80,0.12), transparent 40%), ${C.surface}`,
                        border: `1px solid ${C.border2}`, borderRadius: 12, padding: 22,
                        boxShadow: "0 8px 32px rgba(0,0,0,0.45)" }}>
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase",
                        letterSpacing: "0.08em", color: C.text2, marginBottom: 10,
                        fontFamily: "Outfit,sans-serif" }}>Live preview</div>
          <div style={{ fontFamily: "DM Mono,monospace", fontSize: 40, fontWeight: 500,
                        lineHeight: 1, letterSpacing: "-0.04em", color: C.text }}>
            {preview ? fCompact(preview.yr1, inputs.meta.currency) : "—"}
          </div>
          <p style={{ margin: "10px 0 16px", color: C.text2, fontSize: 13, lineHeight: 1.55,
                      fontFamily: "Outfit,sans-serif" }}>
            Year 1 net savings. Updates as you type.
          </p>
          {!preview ? (
            <div style={{ color: C.text3, fontSize: 13, lineHeight: 1.6,
                          fontFamily: "Outfit,sans-serif" }}>
              Complete the required fields to see a preview.
            </div>
          ) : (
            <div style={{ color: C.text2, fontSize: 12, fontFamily: "Outfit,sans-serif" }}>
              Year 1 view based on current inputs.
            </div>
          )}
          <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
            {[
              { label: "Payback", val: preview
                ? (preview.payback ? `${preview.payback} months` : `>${HORIZON} months`) : "—" },
              { label: "Capacity freed / month", val: preview
                ? `${fNum(preview.hrsSavedMo, 0)} hrs` : "—" },
              { label: "Year 2 savings", val: preview
                ? fCompact(preview.yr2, inputs.meta.currency) : "—" },
            ].map(pill => (
              <div key={pill.label} style={{ padding: "11px 14px", borderRadius: 10,
                                             background: C.surface2, border: `1px solid ${C.border2}`,
                                             fontSize: 12, color: C.text2,
                                             fontFamily: "Outfit,sans-serif" }}>
                {pill.label}
                <strong style={{ display: "block", fontFamily: "DM Mono,monospace", fontSize: 16,
                                 fontWeight: 500, color: C.text, marginTop: 4 }}>{pill.val}</strong>
              </div>
            ))}
          </div>
        </aside>

      </div>
    );
  }

  // ── Results screen ───────────────────────────────────────────────────────────
  function ResultsScreen() {
    if (!summary) return null;
    const cur   = inputs.meta.currency;
    const today = new Date().toLocaleDateString(undefined,
      { year: "numeric", month: "long", day: "numeric" });

    const metricCards = [
      { label: "Payback period",
        val:  summary.payback ? `${summary.payback} mo` : `>${HORIZON} mo`,
        hint: null },
      { label: "Hours freed / month",
        val:  `${fNum(summary.hrsSavedMo, 0)} hrs`,
        hint: "across all QA engineers" },
      { label: "FTE freed up",
        val:  `${fNum(summary.fte, 1)} FTE`,
        hint: null },
      { label: "Year 2 savings",
        val:  fCompact(summary.yr2, cur),
        hint: null },
    ];

    const assumptionRows = [
      ["Currency",                        cur],
      ["Manual QA headcount",             fNum(inputs.team.manualEngineers)],
      ["Automation QA headcount",         fNum(inputs.team.automationEngineers)],
      ["Manual annual cost / engineer",   fMoney(inputs.team.manualAnnualCost, cur)],
      ["Automation annual cost / eng.",   fMoney(inputs.team.automationAnnualCost, cur)],
      ["Current automation coverage",     fPct(inputs.team.currentAutomationPct)],
      ["Target automation coverage",      fPct(inputs.withTS.targetAutomationPct)],
      ["Cycles per month",                fNum(inputs.effort.cyclesPerMonth)],
      ["Manual execution hrs / cycle",    fNum(inputs.effort.manualExecutionHrsPerCycle, 1)],
      ["Automated execution hrs / cycle", fNum(inputs.effort.automationExecutionHrsPerCycle, 1)],
      ["Maintenance hrs / cycle",         fNum(inputs.effort.maintenanceHrsPerCycle, 1)],
      ["Debug hrs / cycle",               fNum(inputs.effort.debugHrsPerCycle, 1)],
      ["New authoring hrs / sprint",      fNum(inputs.effort.newAuthoringHrsPerSprint, 1)],
      ["Authoring speed multiplier",      `${fNum(inputs.withTS.authoringSpeedMultiplier, 1)}× (max 5×)`],
      ["Maintenance reduction",           fPct(inputs.withTS.maintenanceReductionPct)],
      ["Residual manual effort",          fPct(100 - inputs.withTS.targetAutomationPct)],
      ["Annual Testsigma license",        fMoney(inputs.commercial.annualLicenseCost, cur)],
      ["Rollout timeline",                `${inputs.commercial.rolloutMonths} months`],
      ["Capacity cap applied",            `${(CAP_RATIO * 100).toFixed(0)}% of total team hours`],
      ["Output ceiling applied",          `${OUT_CEIL}× annual license cost`],
      ["Current monthly cost",            fMoney(summary.base.totalMo, cur)],
      ["Testsigma steady-state monthly",  fMoney(summary.ts.totalMo, cur)],
    ];

    return (
      <div style={{ background: C.surface, border: `1px solid ${C.border2}`, borderRadius: 12,
                    padding: 26, boxShadow: "0 8px 32px rgba(0,0,0,0.45)" }}>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap",
                      justifyContent: "flex-end", marginBottom: 20 }}>
          <button onClick={() => setView("input")}
            style={{ padding: "11px 18px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                     cursor: "pointer", background: C.surface2, border: `1px solid ${C.border}`,
                     color: C.text2, fontFamily: "Outfit,sans-serif" }}>← Edit Inputs</button>
          <button onClick={() => window.print()}
            style={{ padding: "11px 18px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                     cursor: "pointer", background: C.green, border: `1px solid ${C.greenDim}`,
                     color: "#000", fontFamily: "Outfit,sans-serif" }}>Export PDF</button>
        </div>

        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between",
                      alignItems: "flex-start", gap: 16, marginBottom: 24, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontFamily: "DM Serif Display,serif", fontWeight: 400, fontSize: 36,
                          letterSpacing: "-0.04em", color: C.text }}>ROI Analysis</div>
            <p style={{ marginTop: 7, color: C.text2, fontSize: 14,
                        fontFamily: "Outfit,sans-serif" }}>
              Conservative model — outputs capped at {OUT_CEIL}× license cost.
            </p>
          </div>
          <div style={{ color: C.text3, fontSize: 12, fontWeight: 600, paddingTop: 6,
                        fontFamily: "Outfit,sans-serif" }}>{today}</div>
        </div>

        {/* Hero */}
        <div style={{ padding: 26, borderRadius: 14,
                      background: `linear-gradient(135deg, rgba(63,185,80,0.1), rgba(63,185,80,0.03)), ${C.surface}`,
                      border: "1px solid rgba(63,185,80,0.2)", marginBottom: 20 }}>
          <div style={{ textTransform: "uppercase", letterSpacing: "0.1em", fontSize: 11,
                        fontWeight: 700, color: C.green, marginBottom: 10,
                        fontFamily: "Outfit,sans-serif" }}>Net Annual Savings — Year 1</div>
          <div style={{ fontFamily: "DM Mono,monospace", fontSize: 64, lineHeight: 0.96,
                        letterSpacing: "-0.05em", fontWeight: 500, color: C.text }}>
            {fMoney(summary.yr1, cur)}
          </div>
          <p style={{ marginTop: 14, color: C.text2, fontSize: 15, lineHeight: 1.6,
                      fontFamily: "Outfit,sans-serif", maxWidth: 760 }}>
            Payback arrives in {summary.payback
              ? `${summary.payback} month${summary.payback === 1 ? "" : "s"}`
              : `more than ${HORIZON} months`},
            with savings ramping over the {inputs.commercial.rolloutMonths}-month rollout.
          </p>
        </div>

        {/* Metric cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))",
                      gap: 12, marginBottom: 20 }}>
          {metricCards.map(m => (
            <div key={m.label} style={{ padding: 16, borderRadius: 12, background: C.surface2,
                                        border: `1px solid ${C.border2}` }}>
              <span style={{ display: "block", color: C.text3, fontSize: 11, fontWeight: 600,
                             textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8,
                             fontFamily: "Outfit,sans-serif" }}>
                {m.label}
                {m.hint && (
                  <em style={{ display: "block", fontFamily: "Outfit,sans-serif", fontSize: 10,
                               color: C.text3, fontWeight: 400, fontStyle: "normal",
                               marginTop: 4, textTransform: "none", letterSpacing: 0 }}>
                    {m.hint}
                  </em>
                )}
              </span>
              <strong style={{ fontFamily: "DM Mono,monospace", fontSize: 26, fontWeight: 500,
                               letterSpacing: "-0.03em", color: C.text }}>{m.val}</strong>
            </div>
          ))}
        </div>

        {/* Chart + Snapshot */}
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.45fr) minmax(260px,0.9fr)",
                      gap: 16, marginBottom: 20 }}>
          <div style={{ padding: 18, borderRadius: 12, background: C.surface,
                        border: `1px solid ${C.border2}` }}>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: C.text, marginBottom: 6,
                         letterSpacing: "-0.01em", fontFamily: "Outfit,sans-serif" }}>
              Monthly Progression
            </h3>
            <p style={{ color: C.text2, fontSize: 13, lineHeight: 1.5, marginBottom: 14,
                        fontFamily: "Outfit,sans-serif" }}>
              Cumulative net savings over 24 months — rollout period shaded, break-even marked.
            </p>
            <SavingsChart months={summary.months} currency={cur}
              paybackMonth={summary.payback}
              rolloutMonths={inputs.commercial.rolloutMonths} />
          </div>
          <div style={{ padding: 18, borderRadius: 12, background: C.surface,
                        border: `1px solid ${C.border2}` }}>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: C.text, marginBottom: 6,
                         fontFamily: "Outfit,sans-serif" }}>Snapshot</h3>
            <p style={{ color: C.text2, fontSize: 13, lineHeight: 1.5, marginBottom: 14,
                        fontFamily: "Outfit,sans-serif" }}>One view for screen-sharing.</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 }}>
              {[
                { label: "Current monthly cost",   val: fMoney(summary.base.totalMo, cur) + " / mo" },
                { label: "Testsigma steady-state", val: fMoney(summary.ts.totalMo,  cur) + " / mo" },
                { label: "Target automation",       val: `${inputs.team.currentAutomationPct}% → ${inputs.withTS.targetAutomationPct}%` },
                { label: "Rollout",                 val: `${inputs.commercial.rolloutMonths} months` },
              ].map(box => (
                <div key={box.label} style={{ padding: 12, borderRadius: 10, background: C.surface2,
                                              border: `1px solid ${C.border2}` }}>
                  <span style={{ display: "block", color: C.text3, fontSize: 11,
                                 textTransform: "uppercase", letterSpacing: "0.06em",
                                 fontWeight: 600, fontFamily: "Outfit,sans-serif" }}>
                    {box.label}
                  </span>
                  <strong style={{ display: "block", marginTop: 6, fontFamily: "DM Mono,monospace",
                                   fontSize: 15, fontWeight: 500, color: C.text }}>{box.val}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Assumptions accordion */}
        <div style={{ border: `1px solid ${C.border2}`, borderRadius: 12, background: C.surface,
                      marginBottom: 20, overflow: "hidden" }}>
          <button onClick={() => setShowAssumptions(v => !v)}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
                     gap: 12, width: "100%", padding: "16px 20px", fontWeight: 600, fontSize: 13,
                     color: C.text2, background: "transparent", border: "none", cursor: "pointer",
                     fontFamily: "Outfit,sans-serif" }}>
            Assumptions used in this ROI model
            <span style={{ fontSize: 18, lineHeight: 1 }}>{showAssumptions ? "−" : "+"}</span>
          </button>
          {showAssumptions && (
            <div style={{ padding: "0 20px 20px" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <tbody>
                  {assumptionRows.map(([l, v]) => (
                    <tr key={l}>
                      <td style={{ padding: "9px 0", borderTop: `1px solid ${C.border2}`,
                                   color: C.text3, width: "50%",
                                   fontFamily: "Outfit,sans-serif" }}>{l}</td>
                      <td style={{ padding: "9px 0", borderTop: `1px solid ${C.border2}`,
                                   color: C.text, fontFamily: "DM Mono,monospace",
                                   fontSize: 12 }}>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Monthly table */}
        <div style={{ border: `1px solid ${C.border2}`, borderRadius: 12,
                      overflow: "hidden", background: C.surface, marginBottom: 20 }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13,
                            minWidth: 640 }}>
              <thead>
                <tr>
                  {["Month","Ramp","Baseline cost","Testsigma cost","Monthly savings","Cumulative"].map(h => (
                    <th key={h} style={{ padding: "11px 14px", textAlign: "left",
                                         borderBottom: `1px solid ${C.border2}`, fontSize: 11,
                                         textTransform: "uppercase", letterSpacing: "0.07em",
                                         color: C.text3, background: C.surface2,
                                         fontWeight: 600, fontFamily: "Outfit,sans-serif" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {summary.months.map(r => (
                  <tr key={r.month}>
                    <td style={{ padding: "11px 14px", borderBottom: `1px solid ${C.border2}`,
                                 fontFamily: "Outfit,sans-serif", fontSize: 13,
                                 color: C.text }}>M{r.month}</td>
                    <td style={{ padding: "11px 14px", borderBottom: `1px solid ${C.border2}`,
                                 fontFamily: "DM Mono,monospace", fontSize: 12,
                                 color: C.text2 }}>{fPct(r.ramp * 100)}</td>
                    <td style={{ padding: "11px 14px", borderBottom: `1px solid ${C.border2}`,
                                 fontFamily: "DM Mono,monospace", fontSize: 12,
                                 color: C.text2 }}>{fCompact(r.baseMo, cur)}</td>
                    <td style={{ padding: "11px 14px", borderBottom: `1px solid ${C.border2}`,
                                 fontFamily: "DM Mono,monospace", fontSize: 12,
                                 color: C.text2 }}>{fCompact(r.tsMo, cur)}</td>
                    <td style={{ padding: "11px 14px", borderBottom: `1px solid ${C.border2}`,
                                 fontFamily: "DM Mono,monospace", fontSize: 12,
                                 color: C.text2 }}>
                      {r.moSav >= 0 ? "+" : ""}{fCompact(r.moSav, cur)}
                    </td>
                    <td style={{ padding: "11px 14px", borderBottom: `1px solid ${C.border2}`,
                                 fontFamily: "DM Mono,monospace", fontSize: 12,
                                 color: r.cum >= 0 ? C.green : C.red }}>
                      {r.cum >= 0 ? "+" : ""}{fCompact(r.cum, cur)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ marginTop: 8, fontSize: 11, color: C.text3, textAlign: "right",
                      fontFamily: "Outfit,sans-serif" }}>
          Generated {today} · Testsigma Sales ROI Model · For internal use only
        </div>
      </div>
    );
  }

  // ── Root render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh",
                  background: `radial-gradient(circle at top left, rgba(63,185,80,0.06), transparent 28%), ${C.bg}`,
                  fontFamily: "Outfit,sans-serif" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 20px 64px" }}>

        {/* Top bar */}
        <div style={{ display: "flex", justifyContent: "space-between",
                      alignItems: "flex-start", gap: 16, marginBottom: 28,
                      paddingBottom: 24, borderBottom: `1px solid ${C.border2}` }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.04em",
                          color: C.green, marginBottom: 6 }}>● AE tool · Internal only</div>
            <h1 style={{ fontFamily: "DM Serif Display,serif", fontSize: 40, lineHeight: 1.05,
                         letterSpacing: "-0.03em", color: C.text, fontWeight: 400,
                         marginBottom: 8 }}>ROI Calculator</h1>
            <p style={{ color: C.text2, fontSize: 14, lineHeight: 1.55, maxWidth: 640 }}>
              Testsigma · Enter the prospect's current testing reality, get a credible savings story.
            </p>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6,
                        padding: "8px 14px", borderRadius: 999, background: C.greenGlow,
                        border: `1px solid ${C.greenDim}`, color: C.green, fontWeight: 600,
                        fontSize: 12, whiteSpace: "nowrap", flexShrink: 0 }}>
            Sales · Internal only
          </div>
        </div>

        {view === "input"   && InputScreen()}
        {view === "results" && ResultsScreen()}

        <div style={{ textAlign: "center", marginTop: 48, fontSize: 11, color: C.text3 }}>
          Internal use only · Testsigma Sales · Not for prospect distribution
        </div>
      </div>
    </div>
  );
}
