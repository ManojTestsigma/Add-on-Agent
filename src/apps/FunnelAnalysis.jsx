import { useState, useEffect, useCallback } from "react";
import { getUserName } from "../auth";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, LabelList, PieChart, Pie, Legend } from "recharts";

// ── Design tokens ──────────────────────────────────────────────────────────────
const C = {
  bg: "#F5F2EE", surface: "#fff", surfaceAlt: "#FAFAF8",
  text: "#1A1916", textSec: "#5A5650", muted: "#9C978D",
  border: "#E5E1D8", borderSub: "#F0EDE8",
  accent: "#D94F0A", accentBg: "#FEF3EE",
  green: "#059669",
  blue: "#0284C7",
  purple: "#7C3AED",
  amber: "#D97706",
  red: "#DC2626", redBg: "#FEF2F2",
};

// Lead source colors — kept for future "By Channel" stacked bars
// eslint-disable-next-line no-unused-vars
const SOURCE_COLORS = {
  "Organic Search": "#059669", "Paid Search": "#0284C7", "Organic Social": "#7C3AED",
  "Paid Social": "#6366F1", "Email Marketing": "#0891B2", "Direct Traffic": "#D97706",
  "Referral": "#DC2626", "Other Campaigns": "#9C978D", "Offline Sources": "#78716C",
  "AI Referral": "#8B5CF6",
};

// ── Helpers ────────────────────────────────────────────────────────────────────
function fmtNum(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return n.toLocaleString();
}
function fmtRev(n) {
  if (n == null || isNaN(n)) return "$0";
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return "$" + (n / 1e3).toFixed(0) + "K";
  return "$" + n.toLocaleString();
}

const CSS = `
@keyframes fa-spin { to { transform: rotate(360deg) } }
@keyframes fa-fadeup { from { opacity:0; transform:translateY(12px) } to { opacity:1; transform:translateY(0) } }
.fa-fade { animation: fa-fadeup .4s ease both }
.fa-select { appearance:none; background:#fff; border:1.5px solid ${C.border}; border-radius:10px; padding:8px 32px 8px 12px;
  font:13px/1.4 Inter,sans-serif; color:${C.text}; cursor:pointer; min-width:130px;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239C978D' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
  background-repeat:no-repeat; background-position:right 10px center; }
.fa-select:focus { outline:none; border-color:${C.accent}; box-shadow:0 0 0 3px rgba(217,79,10,0.1); }
.recharts-cartesian-axis-tick-value { font-size: 12px !important; font-weight: 500 !important; fill: ${C.textSec} !important; }
`;

// ── Custom tooltip ─────────────────────────────────────────────────────────────
function FunnelTooltip({ active, payload }) {
  if (!active || !payload || !payload[0]) return null;
  const d = payload[0].payload;
  return (
    <div style={{ background: "#fff", border: `1px solid ${C.border}`, borderRadius: 10, padding: "10px 14px",
      boxShadow: "0 4px 12px rgba(0,0,0,0.08)", fontSize: 13, fontFamily: "Inter, sans-serif" }}>
      <div style={{ fontWeight: 700, color: C.text, marginBottom: 4 }}>{d.name}</div>
      <div style={{ color: C.textSec }}>Count: <b style={{ color: C.text }}>{fmtNum(d.count)}</b></div>
      {d.amount > 0 && <div style={{ color: C.textSec }}>Amount: <b style={{ color: C.text }}>{fmtRev(d.amount)}</b></div>}
      {d.convRate && <div style={{ color: C.muted, marginTop: 2 }}>↓ {d.convRate} from previous</div>}
    </div>
  );
}

// ── Section chart ──────────────────────────────────────────────────────────────
function SectionChart({ title, color, data, onBarClick }) {
  if (!data || data.length === 0) return null;
  const barHeight = 40;
  const chartHeight = Math.max(data.length * (barHeight + 16) + 30, 120);

  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase", color, whiteSpace: "nowrap" }}>{title}</span>
        <div style={{ flex: 1, height: 1, background: C.borderSub }} />
        <span style={{ fontSize: 10, color: C.muted, fontStyle: "italic" }}>Click a bar to see records</span>
      </div>
      <ResponsiveContainer width="100%" height={chartHeight}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 100, bottom: 0, left: 10 }} barSize={barHeight}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 13, fontWeight: 600, fill: C.text }} axisLine={false} tickLine={false} />
          <Tooltip content={<FunnelTooltip />} cursor={{ fill: "rgba(0,0,0,0.03)", radius: 6 }} />
          <Bar dataKey="count" radius={[0, 6, 6, 0]} animationDuration={600}
            onClick={(payload) => onBarClick && onBarClick(payload)}
            style={{ cursor: "pointer" }}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.barColor || color} />
            ))}
            <LabelList
              dataKey="label"
              position="right"
              style={{ fontSize: 13, fontWeight: 700, fill: C.text, fontFamily: "Inter, sans-serif" }}
              offset={10}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {/* Conversion rates below chart */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 20px", paddingLeft: 150, marginTop: 4 }}>
        {data.filter(d => d.convRate).map(d => (
          <span key={d.name} style={{ fontSize: 11, color: C.muted }}>
            {d.prevName} → {d.name}: <b style={{ color: C.textSec }}>{d.convRate}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Stat card ──────────────────────────────────────────────────────────────────
function Stat({ label, value, color }) {
  return (
    <div style={{ padding: "12px 14px", borderRadius: 12, border: `1.5px solid ${C.borderSub}`, background: C.surfaceAlt }}>
      <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: C.muted }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color, marginTop: 3 }}>{value}</div>
    </div>
  );
}

// ── Drill-down modal ───────────────────────────────────────────────────────────
function DrillModal({ drill, onClose }) {
  if (!drill) return null;
  const { title, type, records, loading: drillLoading, error: drillError } = drill;

  // Column sets per record type
  const cols = type === "account"
    ? [{ k: "name", l: "Account" }, { k: "industry", l: "Industry" }, { k: "owner", l: "Owner" }]
    : type === "lead"
    ? [{ k: "name", l: "Name" }, { k: "email", l: "Email" }, { k: "company", l: "Company" }, { k: "title", l: "Title" }, { k: "status", l: "Status" }, { k: "source", l: "Source" }, { k: "campaign", l: "Campaign" }, { k: "owner", l: "Owner" }]
    : type === "opportunity"
    ? [{ k: "name", l: "Deal" }, { k: "company", l: "Account" }, { k: "stage", l: "Stage" }, { k: "amount", l: "Amount", fmt: v => "$" + (v || 0).toLocaleString() }, { k: "source", l: "Source" }, { k: "campaign", l: "Campaign" }, { k: "owner", l: "Owner" }, { k: "closeDate", l: "Close", fmt: v => v ? v.slice(0, 10) : "—" }]
    : [{ k: "name", l: "Name" }, { k: "email", l: "Email" }, { k: "title", l: "Title" }, { k: "company", l: "Account" }, { k: "stage", l: "Lifecycle" }, { k: "source", l: "Source" }, { k: "campaign", l: "Campaign" }, { k: "owner", l: "Owner" }];

  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1000,
        display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{ background: "#fff", borderRadius: 16, width: "min(1100px, 100%)", maxHeight: "85vh",
          display: "flex", flexDirection: "column", boxShadow: "0 20px 60px rgba(0,0,0,0.3)", overflow: "hidden" }}
      >
        <div style={{ padding: "18px 24px", borderBottom: "1.5px solid #F0EDE8",
          display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800, color: "#1A1916" }}>{title}</div>
            {records && <div style={{ fontSize: 12, color: "#9C978D", marginTop: 2 }}>{records.length} records {records.length === 200 && "(showing top 200)"}</div>}
          </div>
          <button onClick={onClose} style={{ background: "transparent", border: "none", fontSize: 24, color: "#9C978D",
            cursor: "pointer", padding: 4, lineHeight: 1 }}>×</button>
        </div>
        <div style={{ overflow: "auto", flex: 1 }}>
          {drillLoading && (
            <div style={{ padding: 64, textAlign: "center", color: "#9C978D", fontSize: 13 }}>Loading records...</div>
          )}
          {drillError && (
            <div style={{ padding: 24, color: "#DC2626", fontSize: 13 }}>{drillError}</div>
          )}
          {!drillLoading && !drillError && records && records.length > 0 && (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead style={{ position: "sticky", top: 0, background: "#FAFAF8" }}>
                <tr>
                  {cols.map(c => (
                    <th key={c.k} style={{ textAlign: "left", padding: "10px 16px", fontWeight: 700,
                      color: "#5A5650", fontSize: 11, textTransform: "uppercase", letterSpacing: 1,
                      borderBottom: "1.5px solid #E5E1D8" }}>{c.l}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {records.map(r => (
                  <tr key={r.id} style={{ borderBottom: "1px solid #F0EDE8" }}>
                    {cols.map(c => (
                      <td key={c.k} style={{ padding: "10px 16px", color: "#1A1916" }}>
                        {c.fmt ? c.fmt(r[c.k]) : (r[c.k] || "—")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!drillLoading && !drillError && records && records.length === 0 && (
            <div style={{ padding: 48, textAlign: "center", color: "#9C978D", fontSize: 13 }}>No records found.</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Campaigns view ─────────────────────────────────────────────────────────────
const PIE_COLORS = ["#D94F0A", "#0284C7", "#059669", "#7C3AED", "#D97706", "#DC2626", "#6366F1", "#0891B2", "#78716C", "#8B5CF6", "#F59E0B", "#10B981"];

function CampaignsView({ period, setPeriod, value, setValue, metric, setMetric, campaigns, loading, onCampaignClick }) {
  const now = new Date();
  const curY = now.getFullYear();
  const curQ = Math.ceil((now.getMonth() + 1) / 3);
  let valueOptions = [];
  if (period === "year") {
    for (let y = curY; y >= curY - 3; y--) valueOptions.push(String(y));
  } else if (period === "quarter") {
    for (let i = 0; i < 8; i++) {
      let q = curQ - i; let y = curY;
      while (q <= 0) { q += 4; y--; }
      valueOptions.push(`Q${q}-${y}`);
    }
  } else {
    for (let i = 0; i < 12; i++) {
      const d = new Date(curY, now.getMonth() - i, 1);
      valueOptions.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }
  }

  const metricInfo = {
    wonAmount:     { label: "Closed Won Revenue", fmt: fmtRev },
    pipelineAmount:{ label: "Pipeline Amount",    fmt: fmtRev },
    totalOpps:     { label: "Total Opportunities", fmt: fmtNum },
    wonCount:      { label: "Closed Won Count",   fmt: fmtNum },
  };

  const sorted = (campaigns || []).slice().sort((a, b) => b[metric] - a[metric]);
  const topTen = sorted.slice(0, 10);
  const others = sorted.slice(10);
  const othersSum = others.reduce((s, c) => s + c[metric], 0);
  const pieData = topTen.filter(c => c[metric] > 0).map(c => ({ name: c.name, value: c[metric], id: c.id, raw: c }));
  if (othersSum > 0) pieData.push({ name: `Others (${others.length})`, value: othersSum, id: null });

  const total = sorted.reduce((s, c) => s + c[metric], 0);

  return (
    <div className="fa-fade">
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20, padding: "12px 16px",
        background: C.surface, borderRadius: 14, border: `1.5px solid ${C.border}` }}>
        <select className="fa-select" value={period} onChange={e => {
          const newPeriod = e.target.value;
          setPeriod(newPeriod);
          if (newPeriod === "year") setValue(String(curY));
          else if (newPeriod === "quarter") setValue(`Q${curQ}-${curY}`);
          else setValue(`${curY}-${String(now.getMonth() + 1).padStart(2, "0")}`);
        }}>
          <option value="year">By Year</option>
          <option value="quarter">By Quarter</option>
          <option value="month">By Month</option>
        </select>
        <select className="fa-select" value={value} onChange={e => setValue(e.target.value)}>
          {valueOptions.map(v => <option key={v} value={v}>{v}</option>)}
        </select>
        <select className="fa-select" value={metric} onChange={e => setMetric(e.target.value)}>
          <option value="wonAmount">Closed Won Revenue</option>
          <option value="pipelineAmount">Pipeline Amount</option>
          <option value="totalOpps">Opportunity Count</option>
          <option value="wonCount">Won Deal Count</option>
        </select>
      </div>

      {loading && (
        <div style={{ textAlign: "center", padding: 64 }}>
          <div style={{ width: 22, height: 22, border: `3px solid ${C.border}`, borderTopColor: C.accent,
            borderRadius: "50%", animation: "fa-spin .75s linear infinite", margin: "0 auto 12px" }} />
          <div style={{ color: C.muted, fontSize: 13 }}>Loading campaigns...</div>
        </div>
      )}

      {!loading && campaigns && campaigns.length === 0 && (
        <div style={{ textAlign: "center", padding: 64, color: C.muted, fontSize: 13 }}>
          No campaigns found in this period.
        </div>
      )}

      {!loading && campaigns && campaigns.length > 0 && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 20 }}>
            <Stat label="Campaigns" value={fmtNum(campaigns.length)} color={C.blue} />
            <Stat label={metricInfo[metric].label} value={metricInfo[metric].fmt(total)} color={C.accent} />
            <Stat label="Total Opps" value={fmtNum(campaigns.reduce((s, c) => s + c.totalOpps, 0))} color={C.purple} />
            <Stat label="Total Won" value={fmtNum(campaigns.reduce((s, c) => s + c.wonCount, 0))} color={C.green} />
          </div>

          <div style={{ padding: "20px 24px 28px", background: C.surface, borderRadius: 16,
            border: `1.5px solid ${C.border}`, marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase", color: C.accent }}>
                Top Campaigns by {metricInfo[metric].label}
              </span>
              <div style={{ flex: 1, height: 1, background: C.borderSub }} />
              <span style={{ fontSize: 10, color: C.muted, fontStyle: "italic" }}>Click a slice to see opportunities</span>
            </div>
            {pieData.length === 0 ? (
              <div style={{ textAlign: "center", padding: 48, color: C.muted, fontSize: 13 }}>
                No campaigns with {metricInfo[metric].label.toLowerCase()} in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={360}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="35%" cy="50%" outerRadius={130}
                    labelLine={false}
                    onClick={(entry) => entry.raw && onCampaignClick(entry.raw)}
                    style={{ cursor: "pointer" }}>
                    {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(val) => metricInfo[metric].fmt(val)} />
                  <Legend layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ fontSize: 12, paddingLeft: 20 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div style={{ padding: "20px 24px 28px", background: C.surface, borderRadius: 16, border: `1.5px solid ${C.border}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase", color: C.accent }}>
                All Campaigns — Ranked
              </span>
              <div style={{ flex: 1, height: 1, background: C.borderSub }} />
              <span style={{ fontSize: 10, color: C.muted, fontStyle: "italic" }}>Click a row to see opportunities</span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr>
                  {["Campaign", "Opps", "Won", "Lost", "Win Rate", "Pipeline", "Revenue"].map(h => (
                    <th key={h} style={{ textAlign: h === "Campaign" ? "left" : "right", padding: "10px 12px",
                      fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1,
                      borderBottom: `1.5px solid ${C.border}` }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map(c => (
                  <tr key={c.id} onClick={() => onCampaignClick(c)} style={{
                    cursor: "pointer", borderBottom: `1px solid ${C.borderSub}`,
                  }}>
                    <td style={{ padding: "10px 12px", color: C.text, fontWeight: 600 }}>{c.name}</td>
                    <td style={{ padding: "10px 12px", textAlign: "right", color: C.textSec }}>{fmtNum(c.totalOpps)}</td>
                    <td style={{ padding: "10px 12px", textAlign: "right", color: C.green, fontWeight: 600 }}>{fmtNum(c.wonCount)}</td>
                    <td style={{ padding: "10px 12px", textAlign: "right", color: C.red }}>{fmtNum(c.lostCount)}</td>
                    <td style={{ padding: "10px 12px", textAlign: "right", color: C.textSec }}>{c.winRate}%</td>
                    <td style={{ padding: "10px 12px", textAlign: "right", color: C.amber, fontWeight: 600 }}>{fmtRev(c.pipelineAmount)}</td>
                    <td style={{ padding: "10px 12px", textAlign: "right", color: C.green, fontWeight: 700 }}>{fmtRev(c.wonAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function FunnelAnalysis() {
  const [view, setView] = useState("funnel"); // "funnel" | "campaigns"
  const [filterOpts, setFilterOpts] = useState(null);
  const [filters, setFilters] = useState({ quarter: "", rep: "", campaign: "", leadSource: "", pipelineSource: "", motion: "" });
  const [funnel, setFunnel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [drill, setDrill] = useState(null);
  // Campaign view state
  const currentYear = new Date().getFullYear();
  const [campPeriod, setCampPeriod] = useState("year");
  const [campValue, setCampValue] = useState(String(currentYear));
  const [campMetric, setCampMetric] = useState("wonAmount"); // wonAmount | pipelineAmount | totalOpps
  const [campaigns, setCampaigns] = useState(null);
  const [campLoading, setCampLoading] = useState(false);

  useEffect(() => {
    fetch("/api/salesforce?action=filters")
      .then(r => r.json())
      .then(d => { if (d.ok) setFilterOpts(d.filters); else setError(d.error || "Failed to load filters"); })
      .catch(e => setError(e.message));
  }, []);

  const fetchFunnel = useCallback(() => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ action: "funnel" });
    if (filters.quarter) params.set("quarter", filters.quarter);
    if (filters.rep) params.set("rep", filters.rep);
    if (filters.campaign) params.set("campaign", filters.campaign);
    if (filters.leadSource) params.set("leadSource", filters.leadSource);
    if (filters.pipelineSource) params.set("pipelineSource", filters.pipelineSource);
    if (filters.motion) params.set("motion", filters.motion);

    fetch(`/api/salesforce?${params}`)
      .then(r => r.json())
      .then(d => {
        if (d.ok) setFunnel(d.funnel);
        else setError(d.error || "Failed to load funnel data");
        setLoading(false);
      })
      .catch(e => { setError(e.message); setLoading(false); });
  }, [filters]);

  useEffect(() => { fetchFunnel(); }, [fetchFunnel]);

  // Fetch campaigns when in campaign view
  const fetchCampaigns = useCallback(() => {
    if (view !== "campaigns") return;
    setCampLoading(true);
    const params = new URLSearchParams({ action: "campaigns", period: campPeriod, value: campValue });
    if (filters.rep) params.set("rep", filters.rep);
    if (filters.pipelineSource) params.set("pipelineSource", filters.pipelineSource);
    if (filters.motion) params.set("motion", filters.motion);
    fetch(`/api/salesforce?${params}`)
      .then(r => r.json())
      .then(d => { if (d.ok) setCampaigns(d.campaigns); setCampLoading(false); })
      .catch(() => setCampLoading(false));
  }, [view, campPeriod, campValue, filters]);

  useEffect(() => { fetchCampaigns(); }, [fetchCampaigns]);

  useEffect(() => {
    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tab: "FunnelAnalysis",
        row: { Timestamp: new Date().toISOString(), User: getUserName() || "Unknown", Input: JSON.stringify(filters) },
      }),
    }).catch(() => {});
  }, [filters]);

  const setFilter = (key, val) => setFilters(prev => ({ ...prev, [key]: val }));

  // ── Build chart data sections ──
  let chartSections = [];

  if (funnel) {
    // Helper: add conversion rate to each row
    const addConv = (rows) => {
      return rows.map((r, i) => {
        if (i === 0) return r;
        const prev = rows[i - 1];
        const rate = prev.count > 0 && r.count <= prev.count
          ? ((r.count / prev.count) * 100).toFixed(1) + "%"
          : null;
        return { ...r, convRate: rate, prevName: prev.name };
      });
    };

    // Deal stages — active pipeline only (drill into Opportunities with that stage)
    const dealData = addConv(
      funnel.dealStages
        .filter(d => d.stage !== "Closed Won" && d.stage !== "Closed Lost" && d.count > 0)
        .map(d => ({ name: d.stage, count: d.count, amount: d.amount,
          label: `${fmtNum(d.count)}  ·  ${fmtRev(d.amount)}`,
          drillType: "opportunity", drillStage: d.stage }))
    );
    if (dealData.length > 0) chartSections.push({ title: "Pipeline Stages", color: C.amber, data: dealData });

    // Closed
    const closedData = [];
    if (funnel.closedWon.count > 0) {
      closedData.push({ name: "Closed Won", count: funnel.closedWon.count, amount: funnel.closedWon.amount,
        label: `${fmtNum(funnel.closedWon.count)}  ·  ${fmtRev(funnel.closedWon.amount)}`, barColor: C.green,
        drillType: "opportunity", drillStage: "Closed Won" });
    }
    const closedLost = funnel.dealStages.find(d => d.stage === "Closed Lost");
    if (closedLost && closedLost.count > 0) {
      closedData.push({ name: "Closed Lost", count: closedLost.count, amount: closedLost.amount,
        label: `${fmtNum(closedLost.count)}  ·  ${fmtRev(closedLost.amount)}`, barColor: C.red,
        drillType: "opportunity", drillStage: "Closed Lost" });
    }
    if (closedData.length > 0) chartSections.push({ title: "Closed", color: C.green, data: closedData });
  }

  // Bar click handler
  const onBarClick = (payload) => {
    if (!payload || !payload.drillType) return;
    const { drillType, drillStage, name } = payload;
    const title = drillStage ? `${name} — ${fmtNum(payload.count)} records` : `${name} — ${fmtNum(payload.count)} records`;
    setDrill({ title, type: drillType, stage: drillStage || "", records: null, loading: true, error: null });

    const params = new URLSearchParams({ action: "records", type: drillType });
    if (drillStage) params.set("stage", drillStage);
    if (filters.quarter) params.set("quarter", filters.quarter);
    if (filters.rep) params.set("rep", filters.rep);
    if (filters.campaign) params.set("campaign", filters.campaign);
    if (filters.leadSource) params.set("leadSource", filters.leadSource);
    if (filters.pipelineSource) params.set("pipelineSource", filters.pipelineSource);
    if (filters.motion) params.set("motion", filters.motion);

    fetch(`/api/salesforce?${params}`)
      .then(r => r.json())
      .then(d => {
        if (d.ok) setDrill(prev => prev ? { ...prev, records: d.records, loading: false } : null);
        else setDrill(prev => prev ? { ...prev, error: d.error || "Failed to load records", loading: false } : null);
      })
      .catch(e => setDrill(prev => prev ? { ...prev, error: e.message, loading: false } : null));
  };

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "Inter, sans-serif" }}>
      <style>{CSS}</style>
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "32px 24px 64px" }}>

        {/* Header */}
        <div className="fa-fade" style={{ marginBottom: 20, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: C.text, margin: 0 }}>📊 Funnel Analysis</h1>
            <p style={{ fontSize: 13, color: C.textSec, margin: "4px 0 0" }}>
              {view === "funnel"
                ? "Pipeline analysis · Deal stages → Revenue"
                : "Campaign-wise performance — pipeline and revenue by campaign"}
            </p>
          </div>
          {/* View toggle */}
          <div style={{ display: "flex", gap: 0, background: C.surface, borderRadius: 12,
            padding: 4, border: `1.5px solid ${C.border}`, width: "fit-content" }}>
            {[
              { v: "funnel", label: "Funnel" },
              { v: "campaigns", label: "Campaigns" },
            ].map(opt => (
              <button key={opt.v} onClick={() => setView(opt.v)} style={{
                padding: "8px 18px", borderRadius: 9, fontSize: 13, fontWeight: 600,
                cursor: "pointer", border: "none",
                background: view === opt.v ? C.accent : "transparent",
                color: view === opt.v ? "#fff" : C.textSec,
                transition: "all 0.15s ease",
              }}>{opt.label}</button>
            ))}
          </div>
        </div>

        {/* Motion toggle — primary lens */}
        {filterOpts && (
          <div className="fa-fade" style={{ display: "flex", gap: 0, marginBottom: 12,
            background: C.surface, borderRadius: 12, padding: 4, border: `1.5px solid ${C.border}`, width: "fit-content" }}>
            {[
              { value: "", label: "All" },
              { value: "inbound", label: "Inbound" },
              { value: "outbound", label: "Outbound" },
            ].map(opt => (
              <button
                key={opt.value}
                onClick={() => setFilter("motion", opt.value)}
                style={{
                  padding: "8px 18px", borderRadius: 9, fontSize: 13, fontWeight: 600,
                  cursor: "pointer", border: "none",
                  background: filters.motion === opt.value ? C.accent : "transparent",
                  color: filters.motion === opt.value ? "#fff" : C.textSec,
                  transition: "all 0.15s ease",
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Filters */}
        {filterOpts && (
          <div className="fa-fade" style={{
            display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center",
            padding: "12px 16px", background: C.surface, borderRadius: 14,
            border: `1.5px solid ${C.border}`, marginBottom: 24,
          }}>
            <select className="fa-select" value={filters.quarter} onChange={e => setFilter("quarter", e.target.value)}>
              <option value="">All time</option>
              {filterOpts.quarters.map(q => <option key={q} value={q}>{q}</option>)}
            </select>
            <select className="fa-select" value={filters.rep} onChange={e => setFilter("rep", e.target.value)}>
              <option value="">All reps</option>
              {filterOpts.reps.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <select className="fa-select" value={filters.campaign} onChange={e => setFilter("campaign", e.target.value)}>
              <option value="">All campaigns</option>
              {filterOpts.campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select className="fa-select" value={filters.leadSource} onChange={e => setFilter("leadSource", e.target.value)}>
              <option value="">All lead sources</option>
              {filterOpts.leadSources.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            {filterOpts.pipelineSources && filterOpts.pipelineSources.length > 0 && (
              <select className="fa-select" value={filters.pipelineSource} onChange={e => setFilter("pipelineSource", e.target.value)}>
                <option value="">All pipeline sources</option>
                {filterOpts.pipelineSources.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{ padding: "14px 18px", background: C.redBg, border: "1.5px solid #FECACA",
            borderRadius: 12, color: C.red, fontSize: 13, marginBottom: 20 }}>
            {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div style={{ textAlign: "center", padding: 64 }}>
            <div style={{ width: 22, height: 22, border: `3px solid ${C.border}`, borderTopColor: C.accent,
              borderRadius: "50%", animation: "fa-spin .75s linear infinite", margin: "0 auto 12px" }} />
            <div style={{ color: C.muted, fontSize: 13 }}>Loading Salesforce data...</div>
          </div>
        )}

        {/* Funnel view */}
        {view === "funnel" && !loading && funnel && (
          <div className="fa-fade">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 24 }}>
              {(() => {
                const totalOpps = funnel.totalOpportunities || 0;
                const closedLost = funnel.dealStages.find(d => d.stage === "Closed Lost") || { count: 0 };
                const decided = funnel.closedWon.count + closedLost.count;
                const winRate = decided > 0 ? ((funnel.closedWon.count / decided) * 100).toFixed(1) : "—";
                const avgDeal = funnel.closedWon.count > 0 ? funnel.closedWon.amount / funnel.closedWon.count : 0;
                return (
                  <>
                    <Stat label="Open Opps" value={fmtNum(funnel.pipeline.count)} color={C.blue} />
                    <Stat label="Pipeline" value={fmtRev(funnel.pipeline.amount)} color={C.amber} />
                    <Stat label="Closed Won" value={fmtNum(funnel.closedWon.count)} color={C.green} />
                    <Stat label="Revenue" value={fmtRev(funnel.closedWon.amount)} color={C.green} />
                    <Stat label="Win Rate" value={winRate === "—" ? "—" : winRate + "%"} color={C.purple} />
                    <Stat label="Avg Deal" value={fmtRev(avgDeal)} color={C.accent} />
                    <Stat label="Total Opps" value={fmtNum(totalOpps)} color={C.textSec} />
                  </>
                );
              })()}
            </div>

            <div style={{ padding: "20px 24px 28px", background: C.surface, borderRadius: 16, border: `1.5px solid ${C.border}` }}>
              {chartSections.map(section => (
                <SectionChart
                  key={section.title}
                  title={section.title}
                  color={section.color}
                  data={section.data}
                  onBarClick={onBarClick}
                />
              ))}
            </div>
          </div>
        )}

        {/* Campaigns view */}
        {view === "campaigns" && (
          <CampaignsView
            period={campPeriod} setPeriod={setCampPeriod}
            value={campValue} setValue={setCampValue}
            metric={campMetric} setMetric={setCampMetric}
            campaigns={campaigns} loading={campLoading}
            onCampaignClick={(camp) => {
              // Drill into opportunities for this campaign
              setDrill({ title: `${camp.name} — opportunities`, type: "opportunity", stage: "", records: null, loading: true, error: null });
              const params = new URLSearchParams({ action: "records", type: "opportunity", campaign: camp.id });
              if (filters.rep) params.set("rep", filters.rep);
              if (filters.pipelineSource) params.set("pipelineSource", filters.pipelineSource);
              if (filters.motion) params.set("motion", filters.motion);
              fetch(`/api/salesforce?${params}`)
                .then(r => r.json())
                .then(d => {
                  if (d.ok) setDrill(prev => prev ? { ...prev, records: d.records, loading: false } : null);
                  else setDrill(prev => prev ? { ...prev, error: d.error || "Failed", loading: false } : null);
                })
                .catch(e => setDrill(prev => prev ? { ...prev, error: e.message, loading: false } : null));
            }}
          />
        )}

        {/* Empty */}
        {view === "funnel" && !loading && !funnel && !error && (
          <div style={{ textAlign: "center", padding: 64, color: C.muted }}>
            No funnel data found for the selected filters.
          </div>
        )}
      </div>

      <DrillModal drill={drill} onClose={() => setDrill(null)} />
    </div>
  );
}
