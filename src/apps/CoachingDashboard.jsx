// Coaching Dashboard — pulls Gong scorecard answers and shows three views:
//   1. Cross-team leaderboard (reps ranked by avg scorecard score)
//   2. Per-team breakdown: rep leaderboard + rolling weekly trend
//   3. Manager activity: calls scored this week, 10-per-week target badge.
//
// Manager tier only. Data source: /api/gong-scorecards.

import { useState, useEffect, useMemo } from "react";
import { getUserName } from "../auth";

const WEEKLY_TARGET = 10;
const DEFAULT_WEEKS = 8;

const COLORS = {
  page:      "#F5F2EE",
  surface:   "#fff",
  subtle:    "#FAFAF8",
  text:      "#1A1916",
  secondary: "#5A5650",
  muted:     "#9C978D",
  border:    "#E5E1D8",
  soft:      "#F0EDE8",
  orange:    "#D94F0A",
  orangeBg:  "#FEF3EE",
  green:     "#059669",
  greenBg:   "#F0FDF4",
  greenBorder: "#BBF7D0",
  red:       "#DC2626",
  redBg:     "#FEF2F2",
  redBorder: "#FECACA",
  amber:     "#D97706",
  amberBg:   "#FFFBEB",
  amberBorder: "#FDE68A",
  blue:      "#0284C7",
  blueBg:    "#F0F9FF",
};

const TEAM_COLOR = {
  BDR: { color: "#0284C7", bg: "#F0F9FF", border: "#BAE6FD" },
  AE:  { color: "#D94F0A", bg: "#FEF3EE", border: "#F5C9B3" },
  CSM: { color: "#059669", bg: "#F0FDF4", border: "#BBF7D0" },
};
function teamChip(team) {
  return TEAM_COLOR[team] || { color: "#7C3AED", bg: "#F5F3FF", border: "#DDD6FE" };
}

const CSS = `
  @keyframes spin { to { transform: rotate(360deg) } }
  .cd-spin { width:18px; height:18px; border:2.5px solid ${COLORS.border}; border-top-color:${COLORS.orange}; border-radius:50%; animation:spin .75s linear infinite; display:inline-block; flex-shrink:0; }
  .cd-tab { padding:8px 16px; border-radius:20px; border:1px solid ${COLORS.border}; background:${COLORS.surface}; color:${COLORS.secondary}; font-size:13px; font-weight:600; cursor:pointer; transition:all .12s; white-space:nowrap; font-family:inherit; }
  .cd-tab:hover { border-color:${COLORS.orange}; color:${COLORS.orange}; }
  .cd-tab.active { background:${COLORS.orangeBg}; border-color:${COLORS.orange}; color:${COLORS.orange}; }
  .cd-card { background:${COLORS.surface}; border:1px solid ${COLORS.border}; border-radius:14px; padding:24px; }
  .cd-row { display:flex; align-items:center; gap:14px; padding:12px 14px; border-radius:10px; transition:background .1s; }
  .cd-row:hover { background:${COLORS.subtle}; }
  .cd-btn { padding:7px 14px; border-radius:9px; border:1px solid ${COLORS.border}; background:${COLORS.surface}; color:${COLORS.secondary}; font-size:13px; font-weight:600; cursor:pointer; font-family:inherit; transition:all .12s; }
  .cd-btn:hover { border-color:${COLORS.orange}; color:${COLORS.orange}; }
  .cd-btn:disabled { opacity:.5; cursor:default; }
`;

// ── Week helpers ──────────────────────────────────────────────────────────
// Weeks start on Monday. weekStart(d) returns the Monday of d's week at 00:00.
function weekStart(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 (Sun) .. 6 (Sat)
  const diff = day === 0 ? -6 : 1 - day; // shift back to Monday
  d.setDate(d.getDate() + diff);
  return d;
}
function weekKey(date)   { return weekStart(date).toISOString().slice(0, 10); }
function weekLabel(iso)  {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
function buildWeekList(weeks) {
  const list = [];
  const start = weekStart(new Date());
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(start);
    d.setDate(d.getDate() - i * 7);
    list.push(d.toISOString().slice(0, 10));
  }
  return list;
}

function initials(name) {
  return (name || "?").split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
}
function fmtScore(n) {
  return typeof n === "number" ? n.toFixed(1) : "—";
}

// ── Inline sparkline SVG ──────────────────────────────────────────────────
function Sparkline({ points, width = 220, height = 48, color = COLORS.orange }) {
  if (!points.length) return <div style={{ height, color: COLORS.muted, fontSize: 11 }}>No data</div>;
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const range = max - min || 1;
  const step = points.length > 1 ? width / (points.length - 1) : width;
  const path = points.map((v, i) => {
    const x = i * step;
    const y = height - ((v - min) / range) * (height - 8) - 4;
    return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((v, i) => {
        const x = i * step;
        const y = height - ((v - min) / range) * (height - 8) - 4;
        return <circle key={i} cx={x} cy={y} r="2.5" fill={color} />;
      })}
    </svg>
  );
}

// ── Main component ────────────────────────────────────────────────────────
export default function CoachingDashboard() {
  const [weeks]      = useState(DEFAULT_WEEKS);
  const [data,    setData]    = useState(null); // { answers, scorecards, users, error }
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");
  const [teamTab, setTeamTab] = useState("All");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true); setError("");
      try {
        const r = await fetch(`/api/gong-scorecards?weeks=${weeks}`);
        const d = await r.json();
        if (cancelled) return;
        if (d.error) setError(d.error);
        setData(d);
      } catch (e) {
        if (!cancelled) setError(e.message || "Failed to load scorecard data");
      }
      if (!cancelled) setLoading(false);
    }
    load();

    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tab: "CoachingDashboard",
        row: { Timestamp: new Date().toISOString(), User: getUserName() || "Unknown", Input: `weeks=${weeks}` },
      }),
    }).catch(() => {});

    return () => { cancelled = true; };
  }, [weeks]);

  const weekList = useMemo(() => buildWeekList(weeks), [weeks]);
  const thisWeek = weekList[weekList.length - 1];

  // ── Aggregations ──────────────────────────────────────────────────────
  const teams = useMemo(() => {
    if (!data?.answers) return [];
    const set = new Set(data.answers.map(a => a.team).filter(Boolean));
    return Array.from(set).sort();
  }, [data]);

  // Per-rep aggregates, filtered by team tab
  const repLeaderboard = useMemo(() => {
    if (!data?.answers) return [];
    const filtered = data.answers.filter(a =>
      (teamTab === "All" || a.team === teamTab) && typeof a.overallScore === "number" && a.callOwnerId
    );
    const byRep = {};
    for (const a of filtered) {
      const k = a.callOwnerId;
      if (!byRep[k]) byRep[k] = { id: k, name: a.callOwnerName, team: a.team, scores: [], calls: 0 };
      byRep[k].scores.push(a.overallScore);
      byRep[k].calls += 1;
    }
    return Object.values(byRep).map(r => ({
      ...r,
      avg: r.scores.reduce((t, s) => t + s, 0) / r.scores.length,
    })).sort((a, b) => b.avg - a.avg);
  }, [data, teamTab]);

  // Weekly trend per team: average score by week
  const teamTrend = useMemo(() => {
    if (!data?.answers) return { weeks: weekList, series: {} };
    const series = {};
    const counts = {};
    for (const team of [...teams, "All"]) {
      series[team] = weekList.map(() => []);
      counts[team] = weekList.map(() => 0);
    }
    for (const a of data.answers) {
      if (typeof a.overallScore !== "number" || !a.reviewTime) continue;
      const wk = weekKey(a.reviewTime);
      const idx = weekList.indexOf(wk);
      if (idx < 0) continue;
      if (series[a.team]) { series[a.team][idx].push(a.overallScore); counts[a.team][idx] += 1; }
      series.All[idx].push(a.overallScore);
      counts.All[idx] += 1;
    }
    const avg = {};
    for (const team of Object.keys(series)) {
      avg[team] = series[team].map((arr, i) => ({
        weekStart: weekList[i],
        avg: arr.length ? arr.reduce((t, s) => t + s, 0) / arr.length : null,
        count: counts[team][i],
      }));
    }
    return { weeks: weekList, series: avg };
  }, [data, teams, weekList]);

  // Manager activity — who scored how many this week
  const managerActivity = useMemo(() => {
    if (!data?.answers) return { thisWeek: [], rolling: [] };
    const byReviewer = {};
    for (const a of data.answers) {
      if (!a.reviewerId || !a.reviewTime) continue;
      const k = a.reviewerId;
      const wk = weekKey(a.reviewTime);
      if (!byReviewer[k]) byReviewer[k] = { id: k, name: a.reviewerName, byWeek: {}, total: 0 };
      byReviewer[k].byWeek[wk] = (byReviewer[k].byWeek[wk] || 0) + 1;
      byReviewer[k].total += 1;
    }
    const rolling = Object.values(byReviewer).map(m => ({
      ...m,
      thisWeek: m.byWeek[thisWeek] || 0,
      trend: weekList.map(w => m.byWeek[w] || 0),
      weeksAtTarget: weekList.filter(w => (m.byWeek[w] || 0) >= WEEKLY_TARGET).length,
    })).sort((a, b) => b.thisWeek - a.thisWeek || b.total - a.total);
    return { rolling };
  }, [data, thisWeek, weekList]);

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh", background: COLORS.page, fontFamily: "Inter, sans-serif", color: COLORS.text }}>
      <style>{CSS}</style>
      <div style={{ maxWidth: 1240, margin: "0 auto", padding: "32px 32px 64px" }}>

        {/* Header */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase", color: COLORS.orange, marginBottom: 6 }}>
            Coaching Dashboard
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: COLORS.text, marginBottom: 6 }}>
            Gong scorecards across the team
          </div>
          <div style={{ fontSize: 14, color: COLORS.muted, lineHeight: 1.6 }}>
            Leaderboards, trends, and manager activity over the last {weeks} weeks. Target: {WEEKLY_TARGET} calls scored per manager per week.
          </div>
        </div>

        {loading && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: COLORS.muted, fontSize: 14, padding: "40px 0" }}>
            <span className="cd-spin" /> Loading scorecard data from Gong…
          </div>
        )}

        {error && !loading && (
          <div style={{ background: COLORS.redBg, border: `1px solid ${COLORS.redBorder}`, color: COLORS.red, borderRadius: 10, padding: "14px 18px", fontSize: 13, marginBottom: 20 }}>
            {error}
          </div>
        )}

        {!loading && data && data.answers?.length === 0 && !error && (
          <div style={{ background: COLORS.amberBg, border: `1px solid ${COLORS.amberBorder}`, color: COLORS.amber, borderRadius: 10, padding: "14px 18px", fontSize: 13 }}>
            No scorecard answers found in the last {weeks} weeks. Check that managers are filling scorecards in Gong.
          </div>
        )}

        {!loading && data && data.answers?.length > 0 && (
          <>
            {/* ── Manager activity ── */}
            <section style={{ marginBottom: 32 }}>
              <SectionHeader
                title="Manager activity"
                subtitle={`Calls scored this week (target ${WEEKLY_TARGET}). Rolling ${weeks}-week history.`}
              />
              <div className="cd-card">
                <div style={{ display: "grid", gridTemplateColumns: "1fr 120px 240px 120px", gap: 12, padding: "0 14px 10px", fontSize: 11, fontWeight: 700, color: COLORS.muted, textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: `1px solid ${COLORS.soft}` }}>
                  <div>Manager</div>
                  <div style={{ textAlign: "right" }}>This week</div>
                  <div>Trend</div>
                  <div style={{ textAlign: "right" }}>Weeks at target</div>
                </div>
                {managerActivity.rolling.map(m => {
                  const meeting = m.thisWeek >= WEEKLY_TARGET;
                  const statusBg = meeting ? COLORS.greenBg : COLORS.redBg;
                  const statusBorder = meeting ? COLORS.greenBorder : COLORS.redBorder;
                  const statusColor = meeting ? COLORS.green : COLORS.red;
                  return (
                    <div key={m.id} className="cd-row" style={{ display: "grid", gridTemplateColumns: "1fr 120px 240px 120px", gap: 12, alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ width: 30, height: 30, borderRadius: "50%", background: COLORS.soft, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: COLORS.secondary, flexShrink: 0 }}>
                          {initials(m.name)}
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: COLORS.text }}>{m.name}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 20, background: statusBg, border: `1px solid ${statusBorder}`, color: statusColor, fontSize: 13, fontWeight: 700 }}>
                          {m.thisWeek} / {WEEKLY_TARGET}
                        </span>
                      </div>
                      <div>
                        <Sparkline points={m.trend} color={statusColor} />
                      </div>
                      <div style={{ textAlign: "right", fontSize: 13, color: COLORS.secondary, fontWeight: 600 }}>
                        {m.weeksAtTarget} / {weeks}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ── Team tabs + rep leaderboard ── */}
            <section style={{ marginBottom: 32 }}>
              <SectionHeader
                title="Rep leaderboard"
                subtitle="Reps ranked by average scorecard score. Click a team to filter."
              />
              <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
                <button className={`cd-tab ${teamTab === "All" ? "active" : ""}`} onClick={() => setTeamTab("All")}>All teams</button>
                {teams.map(t => (
                  <button key={t} className={`cd-tab ${teamTab === t ? "active" : ""}`} onClick={() => setTeamTab(t)}>{t}</button>
                ))}
              </div>

              {/* Team trend card */}
              <div className="cd-card" style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.text }}>
                      {teamTab === "All" ? "All teams" : teamTab} — average score trend
                    </div>
                    <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>
                      Rolling {weeks}-week view
                    </div>
                  </div>
                </div>
                <TrendChart
                  series={teamTrend.series[teamTab] || []}
                  weekList={weekList}
                />
              </div>

              {/* Rep leaderboard list */}
              <div className="cd-card">
                {repLeaderboard.length === 0 ? (
                  <div style={{ padding: 20, color: COLORS.muted, fontSize: 13, textAlign: "center" }}>
                    No scored calls for {teamTab === "All" ? "any team" : teamTab} yet.
                  </div>
                ) : repLeaderboard.map((rep, i) => {
                  const chip = teamChip(rep.team);
                  return (
                    <div key={rep.id} className="cd-row" style={{ borderBottom: i === repLeaderboard.length - 1 ? "none" : `1px solid ${COLORS.soft}` }}>
                      <div style={{ width: 28, fontSize: 13, fontWeight: 700, color: i < 3 ? COLORS.orange : COLORS.muted, textAlign: "center" }}>#{i + 1}</div>
                      <div style={{ width: 30, height: 30, borderRadius: "50%", background: COLORS.soft, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: COLORS.secondary, flexShrink: 0 }}>
                        {initials(rep.name)}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: COLORS.text }}>{rep.name}</div>
                        <div style={{ fontSize: 12, color: COLORS.muted }}>{rep.calls} call{rep.calls === 1 ? "" : "s"} scored</div>
                      </div>
                      {teamTab === "All" && rep.team && (
                        <span style={{ padding: "3px 10px", borderRadius: 20, background: chip.bg, border: `1px solid ${chip.border}`, color: chip.color, fontSize: 11, fontWeight: 700 }}>
                          {rep.team}
                        </span>
                      )}
                      <div style={{ width: 80, textAlign: "right", fontSize: 16, fontWeight: 700, color: COLORS.text }}>
                        {fmtScore(rep.avg)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ── Footnote ── */}
            <div style={{ marginTop: 20, fontSize: 11, color: COLORS.muted, textAlign: "center" }}>
              Data from Gong scorecards · {data.answers.length} scored calls · {data.scorecards?.length || 0} scorecard templates
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Section header ────────────────────────────────────────────────────────
function SectionHeader({ title, subtitle }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 18, fontWeight: 800, color: COLORS.text, marginBottom: 2 }}>{title}</div>
      <div style={{ fontSize: 13, color: COLORS.muted }}>{subtitle}</div>
    </div>
  );
}

// ── Trend chart with axis labels ──────────────────────────────────────────
function TrendChart({ series, weekList }) {
  const width = 960;
  const height = 140;
  const padL = 40, padR = 16, padT = 14, padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const values = series.map(p => p.avg).filter(v => v != null);
  if (values.length === 0) {
    return <div style={{ padding: 20, color: COLORS.muted, fontSize: 13, textAlign: "center" }}>No scored calls in this window.</div>;
  }
  const max = Math.max(...values, 5);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const step = series.length > 1 ? innerW / (series.length - 1) : innerW;

  const pts = series.map((p, i) => ({
    x: padL + i * step,
    y: p.avg == null ? null : padT + innerH - ((p.avg - min) / range) * innerH,
    avg: p.avg,
    count: p.count,
    week: p.weekStart,
  }));

  // Build path skipping gaps where avg is null
  let path = "";
  pts.forEach((p, i) => {
    if (p.y == null) { path += " "; return; }
    path += (path.endsWith(" ") || i === 0 ? "M" : "L") + p.x.toFixed(1) + "," + p.y.toFixed(1) + " ";
  });

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} style={{ display: "block" }}>
      {/* baseline */}
      <line x1={padL} x2={width - padR} y1={height - padB} y2={height - padB} stroke={COLORS.soft} />
      {/* trend */}
      <path d={path.trim()} fill="none" stroke={COLORS.orange} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => p.y == null ? null : (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="4" fill={COLORS.orange} />
          <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill={COLORS.text}>
            {p.avg.toFixed(1)}
          </text>
        </g>
      ))}
      {/* x-axis labels */}
      {weekList.map((w, i) => (
        <text key={w} x={padL + i * step} y={height - 8} textAnchor="middle" fontSize="10" fill={COLORS.muted}>
          {weekLabel(w)}
        </text>
      ))}
      {/* y-axis labels */}
      <text x={padL - 8} y={padT + 4} textAnchor="end" fontSize="10" fill={COLORS.muted}>{max.toFixed(1)}</text>
      <text x={padL - 8} y={height - padB} textAnchor="end" fontSize="10" fill={COLORS.muted}>{min.toFixed(1)}</text>
    </svg>
  );
}
