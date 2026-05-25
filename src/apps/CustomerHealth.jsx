// CustomerHealth.jsx — CSM Command Centre
// Data sources: Custify (health + usage) · G2 (intent signals) · Gong (call history, on-demand)

import { useState, useEffect, useMemo } from "react";
import AppNav from "../AppNav";

// ── Score config ───────────────────────────────────────────────────────────────
const SCORES = {
  critical:    { label: "Critical", color: "#DC2626", bg: "#FEF2F2", border: "#FECACA", dot: "#EF4444" },
  risk:        { label: "At Risk",  color: "#D97706", bg: "#FFFBEB", border: "#FDE68A", dot: "#F59E0B" },
  watch:       { label: "Watch",    color: "#2563EB", bg: "#EFF6FF", border: "#BFDBFE", dot: "#3B82F6" },
  opportunity: { label: "Expand",   color: "#7C3AED", bg: "#F5F3FF", border: "#DDD6FE", dot: "#8B5CF6" },
  healthy:     { label: "Healthy",  color: "#059669", bg: "#F0FDF4", border: "#A7F3D0", dot: "#10B981" },
};
const SCORE_ORDER = ["critical", "risk", "watch", "opportunity", "healthy"];
const SCORE_RANK  = { critical: 0, risk: 1, watch: 2, opportunity: 3, healthy: 4 };

// ── G2 signal config ───────────────────────────────────────────────────────────
const G2_LABELS = {
  competitor_comparison: { icon: "⚔️", label: "Comparing",   color: "#DC2626", bg: "#FEF2F2" },
  pricing_view:          { icon: "💰", label: "Pricing",     color: "#D97706", bg: "#FFFBEB" },
  profile_view:          { icon: "👀", label: "Researching", color: "#2563EB", bg: "#EFF6FF" },
  category_browse:       { icon: "🔍", label: "Browsing",    color: "#6B7280", bg: "#F3F4F6" },
};

// ── Normalize Custify company ──────────────────────────────────────────────────
// Field names are Salesforce __c suffixed — matched exactly from console inspection.
function normalizeCompany(c) {
  const ca = c.customAttributes || {};
  const hs = c.healthScores     || {};

  const num = (key) => {
    const v = parseFloat(String(ca[key] || "").replace(/[^0-9.-]/g, ""));
    return isNaN(v) ? 0 : v;
  };
  const str = (key) => String(ca[key] || "");

  // Health scores: keyed by Custify metric IDs — average all non-zero scores
  const hsVals = Object.values(hs)
    .map(h => (typeof h === "object" ? h.score : h))
    .filter(s => typeof s === "number" && s > 0);
  const avgHealth = hsVals.length > 0
    ? Math.round(hsVals.reduce((a, b) => a + b, 0) / hsVals.length) : 0;

  const globalHealth = num("ghs__c") || avgHealth;

  // Risk rating is a string: Low / Medium / High / Critical
  const riskStr  = str("risk_rating__c").trim().toLowerCase();
  const riskScore = riskStr === "critical" ? 90
                  : riskStr === "high"     ? 70
                  : riskStr === "medium"   ? 45
                  : riskStr === "low"      ? 15
                  : 0;

  const activeUsers30  = num("number_of_active_users__c");
  const activeUsers7   = num("last_7_days_activities__c");
  const meetings30     = num("last_30_days_activities__c");
  const daysSinceTouch = Math.max(num("inactive_days__c"), Math.ceil(num("inactive_days_eac__c")));
  const activeLicenses = num("of_license__c") || num("number_of_active_licenses__c");
  const adoptionRate   = activeLicenses > 0 ? Math.round((activeUsers30 / activeLicenses) * 100) : null;
  const unpaidInvoices = num("outstanding_invoices__c") || num("due_invoices_count");
  const npsScore       = num("nps__c");
  const csmRating      = num("overall_csat__c");

  // ARR — prefer __c field, fall back to what custify.js computed
  const arrRaw = num("arr__c") || c.arr || 0;
  const arrLabel = arrRaw >= 1000000 ? "$" + (arrRaw / 1000000).toFixed(1) + "M"
                 : arrRaw >= 1000    ? "$" + Math.round(arrRaw / 1000) + "K"
                 : arrRaw > 0        ? "$" + arrRaw
                 : c.arrLabel || "—";

  // Renewal date — actual Salesforce field
  const renewalRaw = str("renewal_date__c") || c.renewalDate || "";
  const renewalDate = (() => {
    if (!renewalRaw || renewalRaw === "TBC") return "TBC";
    try { return new Date(renewalRaw).toISOString().split("T")[0]; }
    catch { return "TBC"; }
  })();

  // Score logic
  let score = "healthy";
  if      (unpaidInvoices > 0)                                              score = "critical";
  else if (riskScore >= 70)                                                  score = "risk";
  else if (riskScore >= 45)                                                  score = "watch";
  else if (globalHealth >= 70 && activeUsers30 > 0)                         score = "opportunity";
  else if (globalHealth >= 50)                                               score = "healthy";
  else if ((globalHealth > 0 && globalHealth < 30) || daysSinceTouch > 60)  score = "watch";

  return {
    id: c.custifyId || c.companyId || c.name,
    name: c.name, domain: c.domain,
    industry: c.industry || str("industry"),
    plan: str("plan_code__c") || c.plan || "",
    arr: arrRaw, arrLabel, renewalDate,
    csm: c.csm || "Unassigned",
    subscriptionStatus: str("subscription_status__c"),
    paymentStatus: str("payment_status"),
    score, globalHealth, riskScore, riskLabel: str("risk_rating__c"),
    csmRating, npsScore,
    activeUsers30, activeUsers7, activeLicenses, adoptionRate,
    daysSinceTouch, meetings30, unpaidInvoices,
    lastTouchpoint: str("last_activity_date__c") || str("last_engagement_date__c"),
    lastEmail: str("last_email_sent_date_eac__c") || str("last_email_date_eac__c"),
  };
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function daysUntil(dateStr) {
  if (!dateStr || dateStr === "TBC") return null;
  try { return Math.ceil((new Date(dateStr) - Date.now()) / 86400000); }
  catch { return null; }
}

function fmtArr(n) {
  if (!n) return "—";
  if (n >= 1000000) return "$" + (n / 1000000).toFixed(1) + "M";
  if (n >= 1000)    return "$" + Math.round(n / 1000) + "K";
  return "$" + n;
}

function sumArr(list) { return list.reduce((s, a) => s + (a.arr || 0), 0); }

// ── Shared small components ────────────────────────────────────────────────────
function ScoreBadge({ score }) {
  const s = SCORES[score] || SCORES.healthy;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      whiteSpace: "nowrap",
    }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: s.dot, flexShrink: 0 }} />
      {s.label}
    </span>
  );
}

function G2Pill({ type }) {
  const g = G2_LABELS[type] || G2_LABELS.profile_view;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 3,
      padding: "2px 8px", borderRadius: 10, fontSize: 10, fontWeight: 600,
      background: g.bg, color: g.color, whiteSpace: "nowrap",
    }}>
      {g.icon} {g.label}
    </span>
  );
}

function RenewalBadge({ dateStr }) {
  const days = daysUntil(dateStr);
  if (days === null) return <span style={{ color: "#9C978D", fontSize: 12 }}>TBC</span>;
  const color = days < 0 ? "#DC2626" : days <= 30 ? "#D97706" : days <= 90 ? "#2563EB" : "#059669";
  const label = days < 0 ? `${Math.abs(days)}d overdue` : `${days}d`;
  return <span style={{ fontSize: 12, fontWeight: 700, color }}>{label}</span>;
}

function SectionLabel({ children }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 700, color: "#9C978D",
      textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10,
    }}>
      {children}
    </div>
  );
}

// ── Account Drawer ─────────────────────────────────────────────────────────────
function AccountDrawer({ account, g2Data, onClose }) {
  const [gong,       setGong]       = useState(null);
  const [gongLoad,   setGongLoad]   = useState(false);
  const [gongDone,   setGongDone]   = useState(false);

  const g2 = g2Data?.[account.domain || ""] || null;

  const loadGong = async () => {
    if (gongDone || gongLoad) return;
    setGongLoad(true);
    try {
      const r = await fetch(`/api/gong?account=${encodeURIComponent(account.name)}`);
      if (r.ok) setGong(await r.json());
    } catch {}
    setGongLoad(false);
    setGongDone(true);
  };

  const metrics = [
    { label: "Global Health",    value: account.globalHealth   ? `${account.globalHealth}/100`                         : "—" },
    { label: "Risk Rating",      value: account.riskLabel      || (account.riskScore ? `${account.riskScore}` : "—")  },
    { label: "CSAT",             value: account.csmRating      ? `${account.csmRating}`          : "—" },
    { label: "Product Usage",    value: account.productUsage   ? `${account.productUsage}/100`   : "—" },
    { label: "NPS",              value: account.npsScore       ? `${account.npsScore}`           : "—" },
    { label: "Active (30d)",     value: account.activeUsers30  || "—" },
    { label: "Active (7d)",      value: account.activeUsers7   || "—" },
    { label: "Days Since Touch", value: account.daysSinceTouch ? `${account.daysSinceTouch}d`    : "—" },
    { label: "Meetings (30d)",   value: account.meetings30     || "—" },
    { label: "Test Runs",        value: account.testRuns       || "—" },
    { label: "Pass Rate",        value: account.passPct        ? `${account.passPct}%`           : "—" },
    { label: "Unpaid Invoices",  value: account.unpaidInvoices || "—",
      highlight: account.unpaidInvoices > 0 },
  ];

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 200 }} />
      <div style={{
        position: "fixed", top: 0, right: 0, bottom: 0, width: 440,
        background: "#fff", zIndex: 201, overflowY: "auto",
        boxShadow: "-4px 0 32px rgba(0,0,0,0.12)",
        display: "flex", flexDirection: "column",
      }}>
        {/* Header */}
        <div style={{ padding: "20px 24px 16px", borderBottom: "1px solid #F0ECE6", flexShrink: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#1A1916", lineHeight: 1.2 }}>{account.name}</div>
              {account.domain && <div style={{ fontSize: 11, color: "#9C978D", marginTop: 3 }}>{account.domain}</div>}
            </div>
            <button onClick={onClose} style={{
              background: "none", border: "none", fontSize: 18, cursor: "pointer",
              color: "#C0BAB0", padding: "2px 4px", lineHeight: 1, flexShrink: 0,
            }}>✕</button>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <ScoreBadge score={account.score} />
            <span style={{ fontSize: 12, color: "#5A5650" }}>{account.arrLabel} ARR</span>
            <span style={{ color: "#D4CFC8" }}>·</span>
            <span style={{ fontSize: 12, color: "#5A5650" }}>{account.csm}</span>
            {account.renewalDate !== "TBC" && (
              <>
                <span style={{ color: "#D4CFC8" }}>·</span>
                <span style={{ fontSize: 11, color: "#9C978D" }}>Renewal: </span>
                <RenewalBadge dateStr={account.renewalDate} />
              </>
            )}
          </div>
        </div>

        <div style={{ flex: 1, padding: "20px 24px", display: "flex", flexDirection: "column", gap: 24 }}>

          {/* Health Metrics */}
          <section>
            <SectionLabel>Health Metrics</SectionLabel>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              {metrics.map(m => (
                <div key={m.label} style={{
                  background: m.highlight ? "#FEF2F2" : "#FAF8F5",
                  borderRadius: 8, padding: "8px 10px",
                  border: m.highlight ? "1px solid #FECACA" : "1px solid transparent",
                }}>
                  <div style={{ fontSize: 10, color: m.highlight ? "#DC2626" : "#9C978D", marginBottom: 3 }}>{m.label}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: m.highlight ? "#DC2626" : "#1A1916" }}>{m.value}</div>
                </div>
              ))}
            </div>
          </section>

          {/* G2 Intent */}
          {g2?.signals?.length > 0 && (
            <section>
              <SectionLabel>G2 Intent Signals</SectionLabel>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {g2.signals.map((sig, i) => {
                  const gl = G2_LABELS[sig.type] || G2_LABELS.profile_view;
                  return (
                    <div key={i} style={{
                      display: "flex", alignItems: "center", gap: 10,
                      padding: "9px 12px", borderRadius: 8, background: gl.bg,
                    }}>
                      <span style={{ fontSize: 16 }}>{gl.icon}</span>
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: gl.color }}>{gl.label}</span>
                        {sig.competitor && <span style={{ fontSize: 11, color: "#5A5650" }}> vs {sig.competitor}</span>}
                      </div>
                      <span style={{ fontSize: 11, color: "#9C978D", flexShrink: 0 }}>{sig.date}</span>
                    </div>
                  );
                })}
              </div>
              {g2.buyingStage && (
                <div style={{ marginTop: 8, fontSize: 11, color: "#5A5650" }}>
                  Buying stage: <strong>{g2.buyingStage}</strong>
                  {g2.activityLevel && <> · Activity: <strong>{g2.activityLevel}</strong></>}
                </div>
              )}
            </section>
          )}

          {/* Gong */}
          <section>
            <SectionLabel>Gong Call Intel</SectionLabel>
            {!gongDone ? (
              <button onClick={loadGong} disabled={gongLoad} style={{
                padding: "8px 16px", borderRadius: 8, border: "1px solid #E5E1D8",
                background: "#fff", color: "#5A5650", fontSize: 12, fontWeight: 600,
                cursor: gongLoad ? "default" : "pointer", fontFamily: "inherit",
                opacity: gongLoad ? 0.6 : 1,
              }}>
                {gongLoad ? "Loading…" : "Load Gong history →"}
              </button>
            ) : gong?.found ? (
              <div style={{ fontSize: 12, color: "#3A3730", lineHeight: 1.7 }}>
                <div style={{ fontSize: 11, color: "#9C978D", marginBottom: 6 }}>
                  {gong.callCount} call{gong.callCount !== 1 ? "s" : ""} found
                </div>
                {gong.preFilled?.rawSummary && (
                  <p style={{ margin: "0 0 10px", color: "#1A1916" }}>{gong.preFilled.rawSummary}</p>
                )}
                {gong.preFilled?.painPoints && (
                  <div style={{ marginBottom: 6 }}><strong>Pain points:</strong> {gong.preFilled.painPoints}</div>
                )}
                {gong.preFilled?.competitors?.length > 0 && (
                  <div style={{ marginBottom: 6 }}><strong>Competitors mentioned:</strong> {gong.preFilled.competitors.join(", ")}</div>
                )}
                {gong.preFilled?.nextSteps && (
                  <div><strong>Next steps:</strong> {gong.preFilled.nextSteps}</div>
                )}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: "#9C978D" }}>No Gong calls found for this account.</div>
            )}
          </section>

        </div>
      </div>
    </>
  );
}

// ── Dashboard tab ──────────────────────────────────────────────────────────────
function Dashboard({ accounts, g2ByDomain }) {
  const byScore = useMemo(() => {
    const out = {};
    SCORE_ORDER.forEach(k => { out[k] = { count: 0, arr: 0 }; });
    accounts.forEach(a => {
      if (out[a.score]) { out[a.score].count++; out[a.score].arr += a.arr || 0; }
    });
    return out;
  }, [accounts]);

  const renewal = useMemo(() => {
    const b = { overdue: [], d30: [], d60: [], d90: [], later: [], tbc: [] };
    accounts.forEach(a => {
      const d = daysUntil(a.renewalDate);
      if (d === null)   b.tbc.push(a);
      else if (d < 0)   b.overdue.push(a);
      else if (d <= 30) b.d30.push(a);
      else if (d <= 60) b.d60.push(a);
      else if (d <= 90) b.d90.push(a);
      else              b.later.push(a);
    });
    return b;
  }, [accounts]);

  const topUsage = useMemo(() =>
    [...accounts].filter(a => a.activeUsers30 > 0)
      .sort((a, b) => b.activeUsers30 - a.activeUsers30).slice(0, 8),
    [accounts]);

  const zeroUsage = useMemo(() =>
    accounts.filter(a => a.activeUsers30 === 0 && a.arr > 0),
    [accounts]);

  const maxUsers = topUsage[0]?.activeUsers30 || 1;

  const RENEWAL_ROWS = [
    { label: "Overdue",    key: "overdue", color: "#DC2626", bg: "#FEF2F2" },
    { label: "< 30 days",  key: "d30",     color: "#D97706", bg: "#FFFBEB" },
    { label: "30–60 days", key: "d60",     color: "#2563EB", bg: "#EFF6FF" },
    { label: "60–90 days", key: "d90",     color: "#059669", bg: "#F0FDF4" },
    { label: "TBC",        key: "tbc",     color: "#9C978D", bg: "#F9F7F4" },
  ];

  return (
    <div style={{ padding: "24px", maxWidth: 1100, margin: "0 auto" }}>

      {/* Score summary cards */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#5A5650", marginBottom: 12 }}>Account Health Overview</div>
        <div style={{ display: "flex", gap: 12 }}>
          {SCORE_ORDER.map(key => {
            const s = SCORES[key];
            const d = byScore[key];
            return (
              <div key={key} style={{
                flex: 1, padding: "16px 18px", borderRadius: 12,
                background: s.bg, border: `1px solid ${s.border}`,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: s.dot }} />
                  <span style={{ fontSize: 11, fontWeight: 700, color: s.color }}>{s.label}</span>
                </div>
                <div style={{ fontSize: 30, fontWeight: 800, color: "#1A1916", lineHeight: 1 }}>{d.count}</div>
                <div style={{ fontSize: 11, color: s.color, marginTop: 4 }}>{fmtArr(d.arr)} ARR</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lower row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>

        {/* Renewal Pipeline */}
        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E5E1D8", padding: "18px 20px" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#5A5650", marginBottom: 14 }}>Renewal Pipeline</div>
          {RENEWAL_ROWS.map(row => {
            const list = renewal[row.key];
            return (
              <div key={row.key} style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "9px 12px", borderRadius: 8, background: row.bg, marginBottom: 6,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: row.color }}>{row.label}</span>
                  <span style={{ fontSize: 11, color: "#9C978D" }}>{list.length} account{list.length !== 1 ? "s" : ""}</span>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: row.color }}>{fmtArr(sumArr(list))}</span>
              </div>
            );
          })}
        </div>

        {/* Usage */}
        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E5E1D8", padding: "18px 20px" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#5A5650", marginBottom: 14 }}>Usage — Active Users (30d)</div>
          {topUsage.length === 0 ? (
            <div style={{ fontSize: 12, color: "#9C978D" }}>No usage data</div>
          ) : (
            <>
              {topUsage.map(a => (
                <div key={a.id} style={{ marginBottom: 9 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                    <span style={{ fontSize: 12, color: "#3A3730" }}>{a.name}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#1A1916" }}>{a.activeUsers30}</span>
                  </div>
                  <div style={{ height: 4, background: "#F0ECE6", borderRadius: 2 }}>
                    <div style={{
                      width: `${(a.activeUsers30 / maxUsers) * 100}%`,
                      height: "100%", background: "#D94F0A", borderRadius: 2,
                    }} />
                  </div>
                </div>
              ))}
              {zeroUsage.length > 0 && (
                <div style={{ marginTop: 12, padding: "10px 12px", background: "#FEF2F2", borderRadius: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#DC2626", marginBottom: 3 }}>
                    ⚠️ {zeroUsage.length} account{zeroUsage.length !== 1 ? "s" : ""} with zero usage
                  </div>
                  <div style={{ fontSize: 11, color: "#9C978D" }}>
                    {zeroUsage.slice(0, 4).map(a => a.name).join(", ")}
                    {zeroUsage.length > 4 ? ` +${zeroUsage.length - 4} more` : ""}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* G2 Competitor Activity */}
      <G2CompetitorCard accounts={accounts} g2ByDomain={g2ByDomain} />

      {/* Hiring Intelligence */}
      <HiringSignalsCard accounts={accounts} />

    </div>
  );
}

// ── G2 Competitor card ─────────────────────────────────────────────────────────
function G2CompetitorCard({ accounts, g2ByDomain }) {
  const rows = useMemo(() => {
    const out = [];
    accounts.forEach(a => {
      const g2 = g2ByDomain[a.domain || ""];
      if (!g2?.signals) return;
      const compSignals = g2.signals.filter(s => s.type === "competitor_comparison");
      const pricingSignals = g2.signals.filter(s => s.type === "pricing_view");
      if (compSignals.length === 0 && pricingSignals.length === 0) return;
      out.push({ account: a, compSignals, pricingSignals,
        lastSeen: compSignals[0]?.date || pricingSignals[0]?.date || "",
      });
    });
    return out.sort((a, b) => (b.account.arr || 0) - (a.account.arr || 0));
  }, [accounts, g2ByDomain]);

  if (!rows.length) return null;

  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #FECACA", padding: "18px 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
          <span style={{ fontSize: 16 }}>⚔️</span>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#DC2626" }}>
            Customers Eyeing Competitors on G2
          </div>
          <span style={{
            marginLeft: "auto", fontSize: 11, fontWeight: 700, color: "#DC2626",
            background: "#FEF2F2", border: "1px solid #FECACA",
            padding: "2px 8px", borderRadius: 20,
          }}>
            {rows.length} account{rows.length !== 1 ? "s" : ""}
          </span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 10 }}>
          {rows.map(({ account: a, compSignals, pricingSignals, lastSeen }) => (
            <div key={a.id} style={{
              padding: "12px 14px", borderRadius: 10,
              background: "#FEF9F9", border: "1px solid #FECACA",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#1A1916" }}>{a.name}</div>
                  <div style={{ fontSize: 11, color: "#9C978D", marginTop: 1 }}>{a.arrLabel} ARR · {a.csm}</div>
                </div>
                <ScoreBadge score={a.score} />
              </div>

              {compSignals.length > 0 && (
                <div style={{ marginBottom: 4 }}>
                  {compSignals.map((sig, i) => (
                    <div key={i} style={{ fontSize: 12, color: "#DC2626", fontWeight: 600 }}>
                      ⚔️ Comparing{sig.competitor ? ` vs ${sig.competitor}` : " competitors"}
                      <span style={{ fontWeight: 400, color: "#9C978D" }}> · {sig.date}</span>
                    </div>
                  ))}
                </div>
              )}

              {pricingSignals.length > 0 && (
                <div style={{ fontSize: 12, color: "#D97706", fontWeight: 600 }}>
                  💰 Viewed pricing
                  <span style={{ fontWeight: 400, color: "#9C978D" }}> · {pricingSignals[0].date}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Hiring Signals card ────────────────────────────────────────────────────────
const INTERNAL_TOKEN = process.env.REACT_APP_INTERNAL_API_TOKEN || "";

const RISK_CONFIG = {
  critical: { label: "Direct Competitor",  color: "#DC2626", bg: "#FEF2F2", dot: "#EF4444" },
  risk:     { label: "Open Source / DIY",  color: "#D97706", bg: "#FFFBEB", dot: "#F59E0B" },
  watch:    { label: "Adjacent Tool",      color: "#2563EB", bg: "#EFF6FF", dot: "#3B82F6" },
};


function HiringSignalsCard({ accounts }) {
  const [status,   setStatus]   = useState("idle"); // idle | loading | done
  const [results,  setResults]  = useState([]);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  // Cache results in sessionStorage so re-opening the tab doesn't re-run
  const CACHE_KEY = "ts_hiring_signals_v1";

  useEffect(() => {
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) { setResults(JSON.parse(cached)); setStatus("done"); }
    } catch {}
  }, []);

  const runScan = async () => {
    // Top 20 accounts by ARR that have a domain
    const targets = [...accounts]
      .filter(a => a.domain)
      .sort((a, b) => (b.arr || 0) - (a.arr || 0))
      .slice(0, 20);

    setStatus("loading");
    setProgress({ done: 0, total: targets.length });
    setResults([]);

    const found = [];

    await Promise.allSettled(
      targets.map(async (a) => {
        try {
          const r = await fetch("/api/job-signals", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-internal-token": INTERNAL_TOKEN },
            body: JSON.stringify({ companyName: a.name, domain: a.domain }),
          });
          if (r.ok) {
            const d = await r.json();
            if (d.hasSignal && d.jobs?.length > 0) {
              found.push({ account: a, jobs: d.jobs });
              setResults(prev => [...prev, { account: a, jobs: d.jobs }]);
            }
          }
        } catch {}
        setProgress(prev => ({ ...prev, done: prev.done + 1 }));
      })
    );

    const sorted = found.sort((a, b) => {
      const rank = j => j.some(x => x.riskLevel === "critical") ? 0 : j.some(x => x.riskLevel === "risk") ? 1 : 2;
      return rank(a.jobs) - rank(b.jobs);
    });
    setResults(sorted);
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(sorted)); } catch {}
    setStatus("done");
  };

  const highestRisk = (jobs) =>
    jobs.some(j => j.riskLevel === "critical") ? "critical"
    : jobs.some(j => j.riskLevel === "risk")   ? "risk"
    : "watch";

  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E5E1D8", padding: "18px 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: status === "idle" ? 0 : 16 }}>
          <span style={{ fontSize: 16 }}>🧑‍💻</span>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#1A1916" }}>Hiring Intelligence</div>
          <span style={{ fontSize: 11, color: "#9C978D" }}>— customers hiring for competing tool expertise</span>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
            {status === "loading" && (
              <span style={{ fontSize: 11, color: "#9C978D" }}>
                Scanning {progress.done}/{progress.total} accounts…
              </span>
            )}
            {status === "done" && results.length > 0 && (
              <span style={{
                fontSize: 11, fontWeight: 700, color: "#D97706",
                background: "#FFFBEB", border: "1px solid #FDE68A",
                padding: "2px 8px", borderRadius: 20,
              }}>
                {results.length} account{results.length !== 1 ? "s" : ""} flagged
              </span>
            )}
            <button
              onClick={status === "idle" || status === "done" ? runScan : undefined}
              disabled={status === "loading"}
              style={{
                padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600,
                border: "1px solid #E5E1D8", background: status === "loading" ? "#F9F7F4" : "#1A1916",
                color: status === "loading" ? "#9C978D" : "#fff",
                cursor: status === "loading" ? "default" : "pointer", fontFamily: "inherit",
              }}
            >
              {status === "loading" ? "Scanning…" : status === "done" ? "Re-scan" : "Scan top 20 accounts →"}
            </button>
          </div>
        </div>

        {status === "loading" && progress.total > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ height: 4, background: "#F0ECE6", borderRadius: 2 }}>
              <div style={{
                width: `${(progress.done / progress.total) * 100}%`,
                height: "100%", background: "#D94F0A", borderRadius: 2,
                transition: "width .3s",
              }} />
            </div>
            {results.length > 0 && (
              <div style={{ fontSize: 11, color: "#D94F0A", marginTop: 6 }}>
                {results.length} signal{results.length !== 1 ? "s" : ""} found so far…
              </div>
            )}
          </div>
        )}

        {status === "done" && results.length === 0 && (
          <div style={{ fontSize: 13, color: "#9C978D", paddingTop: 4 }}>
            No competing tool hiring signals found in top 20 accounts.
          </div>
        )}

        {results.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {results.map(({ account: a, jobs }) => {
              const topRisk = highestRisk(jobs);
              const rc = RISK_CONFIG[topRisk];
              return (
                <div key={a.id} style={{
                  padding: "12px 16px", borderRadius: 10,
                  background: rc.bg, border: `1px solid ${rc.color}22`,
                }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 8 }}>
                    <div>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "#1A1916" }}>{a.name}</span>
                      <span style={{ fontSize: 11, color: "#9C978D", marginLeft: 8 }}>{a.arrLabel} ARR · {a.csm}</span>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <ScoreBadge score={a.score} />
                      <span style={{
                        fontSize: 10, fontWeight: 700, color: rc.color,
                        background: "#fff", border: `1px solid ${rc.color}44`,
                        padding: "2px 7px", borderRadius: 10,
                      }}>{rc.label}</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    {jobs.map((job, i) => {
                      const jrc = RISK_CONFIG[job.riskLevel] || RISK_CONFIG.watch;
                      return (
                        <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                          <span style={{ width: 8, height: 8, borderRadius: "50%", background: jrc.dot, flexShrink: 0, marginTop: 4 }} />
                          <div>
                            <span style={{ fontSize: 12, fontWeight: 600, color: "#1A1916" }}>{job.title}</span>
                            {job.tools?.length > 0 && (
                              <span style={{ fontSize: 11, color: jrc.color, marginLeft: 6 }}>
                                [{job.tools.join(", ")}]
                              </span>
                            )}
                            {job.snippet && (
                              <div style={{ fontSize: 11, color: "#5A5650", marginTop: 1 }}>{job.snippet}</div>
                            )}
                          </div>
                          {job.postedDate && (
                            <span style={{ fontSize: 10, color: "#9C978D", marginLeft: "auto", flexShrink: 0 }}>{job.postedDate}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Usage tab ─────────────────────────────────────────────────────────────────
function UsageTab({ accounts, onAccountClick }) {
  const [sortBy,  setSortBy]  = useState("users");
  const [sortDir, setSortDir] = useState("desc");
  const [filter,  setFilter]  = useState("all"); // all | zero | low | healthy

  const handleSort = (col) => {
    if (sortBy === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortBy(col); setSortDir(col === "name" ? "asc" : "desc"); }
  };

  // Summary stats
  const stats = useMemo(() => {
    const withUsers    = accounts.filter(a => a.activeUsers30 > 0);
    const zeroUsers    = accounts.filter(a => a.activeUsers30 === 0 && a.arr > 0);
    const withLicenses = accounts.filter(a => a.activeLicenses > 0);
    const totalUsers   = accounts.reduce((s, a) => s + (a.activeUsers30 || 0), 0);
    const totalLicenses= accounts.reduce((s, a) => s + (a.activeLicenses || 0), 0);
    const adoptionRates= withLicenses.map(a => a.adoptionRate).filter(r => r !== null);
    const avgAdoption  = adoptionRates.length > 0
      ? Math.round(adoptionRates.reduce((a, b) => a + b, 0) / adoptionRates.length) : 0;
    const arrAtRisk    = zeroUsers.reduce((s, a) => s + (a.arr || 0), 0);
    return { withUsers: withUsers.length, zeroUsers: zeroUsers.length, totalUsers, totalLicenses, avgAdoption, arrAtRisk };
  }, [accounts]);

  const sorted = useMemo(() => {
    let list = [...accounts];
    if (filter === "zero")    list = list.filter(a => a.activeUsers30 === 0 && a.arr > 0);
    if (filter === "low")     list = list.filter(a => a.activeUsers30 > 0 && (a.adoptionRate ?? 100) < 50);
    if (filter === "healthy") list = list.filter(a => (a.adoptionRate ?? 0) >= 70);

    return list.sort((a, b) => {
      let v = 0;
      if (sortBy === "name")     v = a.name.localeCompare(b.name);
      if (sortBy === "users")    v = (a.activeUsers30 || 0) - (b.activeUsers30 || 0);
      if (sortBy === "users7")   v = (a.activeUsers7 || 0) - (b.activeUsers7 || 0);
      if (sortBy === "licenses") v = (a.activeLicenses || 0) - (b.activeLicenses || 0);
      if (sortBy === "adoption") v = (a.adoptionRate ?? -1) - (b.adoptionRate ?? -1);
      if (sortBy === "inactive") v = (a.daysSinceTouch || 0) - (b.daysSinceTouch || 0);
      if (sortBy === "score")    v = (SCORE_RANK[a.score] ?? 5) - (SCORE_RANK[b.score] ?? 5);
      if (sortBy === "arr")      v = (a.arr || 0) - (b.arr || 0);
      return sortDir === "asc" ? v : -v;
    });
  }, [accounts, sortBy, sortDir, filter]);

  const adoptionColor = (rate) => {
    if (rate === null) return "#9C978D";
    if (rate >= 80) return "#059669";
    if (rate >= 50) return "#D97706";
    return "#DC2626";
  };

  const COLS = "2fr 90px 80px 80px 90px 80px 80px 100px";

  const ColHeader = ({ col, label }) => {
    const active = sortBy === col;
    const arrow  = active ? (sortDir === "asc" ? " ↑" : " ↓") : "";
    return (
      <span
        onClick={() => handleSort(col)}
        style={{
          fontSize: 10, fontWeight: 700, color: active ? "#1A1916" : "#9C978D",
          textTransform: "uppercase", letterSpacing: "0.05em",
          cursor: "pointer", userSelect: "none", display: "flex", alignItems: "center", gap: 2,
        }}
      >
        {label}{arrow && <span style={{ fontWeight: 900, fontSize: 11 }}>{arrow}</span>}
      </span>
    );
  };

  const FILTERS = [
    { key: "all",     label: "All" },
    { key: "zero",    label: "⚠️ Zero Usage" },
    { key: "low",     label: "↓ Low Adoption" },
    { key: "healthy", label: "✓ Healthy" },
  ];

  return (
    <div style={{ padding: "16px 24px" }}>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12, marginBottom: 20 }}>
        {[
          { label: "Active Accounts",   value: stats.withUsers,    sub: `of ${accounts.length} total`,    color: "#059669" },
          { label: "Total Active Users", value: stats.totalUsers,   sub: "across all accounts",            color: "#1A1916" },
          { label: "Total Licenses",    value: stats.totalLicenses,sub: "purchased",                      color: "#1A1916" },
          { label: "Avg Adoption Rate", value: stats.avgAdoption ? `${stats.avgAdoption}%` : "—", sub: "users / licenses", color: adoptionColor(stats.avgAdoption) },
          { label: "ARR at Risk",       value: fmtArr(stats.arrAtRisk), sub: `${stats.zeroUsers} accts w/ zero usage`, color: stats.arrAtRisk > 0 ? "#DC2626" : "#059669" },
        ].map(c => (
          <div key={c.label} style={{ background: "#fff", borderRadius: 12, border: "1px solid #E5E1D8", padding: "14px 16px" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#9C978D", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>{c.label}</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: c.color, lineHeight: 1 }}>{c.value}</div>
            <div style={{ fontSize: 11, color: "#9C978D", marginTop: 4 }}>{c.sub}</div>
          </div>
        ))}
      </div>

      {/* Filter bar */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 6 }}>
          {FILTERS.map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)} style={{
              padding: "5px 12px", borderRadius: 20, fontSize: 11, fontWeight: 600,
              border: filter === f.key ? "1px solid transparent" : "1px solid #E5E1D8",
              background: filter === f.key ? "#1A1916" : "#fff",
              color: filter === f.key ? "#fff" : "#5A5650",
              cursor: "pointer", fontFamily: "inherit",
            }}>{f.label}</button>
          ))}
        </div>
        <span style={{ marginLeft: "auto", fontSize: 11, color: "#9C978D" }}>{sorted.length} accounts</span>
      </div>

      {/* Table */}
      <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E5E1D8", overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: COLS, padding: "10px 16px", background: "#F9F7F4", borderBottom: "1px solid #E5E1D8" }}>
          <ColHeader col="name"     label="Account"     />
          <ColHeader col="users"    label="Active (30d)" />
          <ColHeader col="users7"   label="Active (7d)"  />
          <ColHeader col="licenses" label="Licenses"     />
          <ColHeader col="adoption" label="Adoption"     />
          <ColHeader col="inactive" label="Inactive"     />
          <ColHeader col="score"    label="Health"       />
          <ColHeader col="arr"      label="ARR"          />
        </div>

        {sorted.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px", color: "#9C978D", fontSize: 13 }}>No accounts match this filter</div>
        ) : sorted.map((a, i) => {
          const adoption = a.adoptionRate;
          const aColor   = adoptionColor(adoption);
          const isZero   = a.activeUsers30 === 0;
          return (
            <div
              key={a.id}
              onClick={() => onAccountClick(a)}
              style={{
                display: "grid", gridTemplateColumns: COLS, padding: "11px 16px",
                borderBottom: i < sorted.length - 1 ? "1px solid #F0ECE6" : "none",
                background: isZero && a.arr > 0 ? "#FFFBEB" : "#fff",
                cursor: "pointer", transition: "background .1s", alignItems: "center",
              }}
              onMouseEnter={e => e.currentTarget.style.background = "#FAF8F5"}
              onMouseLeave={e => e.currentTarget.style.background = isZero && a.arr > 0 ? "#FFFBEB" : "#fff"}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#1A1916" }}>{a.name}</div>
                <div style={{ fontSize: 11, color: "#9C978D" }}>{a.csm}</div>
              </div>

              {/* Active users 30d — bar */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: isZero ? "#DC2626" : "#1A1916" }}>
                  {isZero ? "—" : a.activeUsers30}
                </div>
                {!isZero && a.activeLicenses > 0 && (
                  <div style={{ height: 3, background: "#F0ECE6", borderRadius: 2, marginTop: 3, width: 60 }}>
                    <div style={{
                      width: `${Math.min(100, (a.activeUsers30 / a.activeLicenses) * 100)}%`,
                      height: "100%", background: aColor, borderRadius: 2,
                    }} />
                  </div>
                )}
              </div>

              <div style={{ fontSize: 13, color: "#5A5650" }}>{a.activeUsers7 || "—"}</div>

              <div style={{ fontSize: 13, color: "#5A5650" }}>{a.activeLicenses || "—"}</div>

              {/* Adoption rate */}
              <div style={{ fontSize: 13, fontWeight: 700, color: adoption !== null ? aColor : "#9C978D" }}>
                {adoption !== null ? `${adoption}%` : "—"}
              </div>

              <div style={{ fontSize: 12, color: a.daysSinceTouch > 45 ? "#D97706" : "#5A5650", fontWeight: a.daysSinceTouch > 45 ? 600 : 400 }}>
                {a.daysSinceTouch ? `${a.daysSinceTouch}d` : "—"}
              </div>

              <div><ScoreBadge score={a.score} /></div>

              <div style={{ fontSize: 13, fontWeight: 600, color: "#1A1916" }}>{a.arrLabel}</div>
            </div>
          );
        })}
      </div>

      {/* Zero usage callout */}
      {stats.zeroUsers > 0 && filter === "all" && (
        <div style={{
          marginTop: 14, padding: "12px 16px", borderRadius: 10,
          background: "#FFFBEB", border: "1px solid #FDE68A",
          display: "flex", alignItems: "center", gap: 10, fontSize: 12,
        }}>
          <span style={{ fontSize: 18 }}>⚠️</span>
          <span style={{ color: "#D97706" }}>
            <strong>{stats.zeroUsers} paying accounts</strong> have zero active users in the last 30 days
            {stats.arrAtRisk > 0 && <> — <strong>{fmtArr(stats.arrAtRisk)} ARR</strong> at churn risk</>}.
          </span>
          <button onClick={() => setFilter("zero")} style={{
            marginLeft: "auto", padding: "5px 12px", borderRadius: 8, fontSize: 11, fontWeight: 600,
            border: "1px solid #FDE68A", background: "#fff", color: "#D97706",
            cursor: "pointer", fontFamily: "inherit",
          }}>View all →</button>
        </div>
      )}
    </div>
  );
}

// ── Signals feed ───────────────────────────────────────────────────────────────
const SIGNAL_FILTERS = [
  { key: "all",      label: "All" },
  { key: "unpaid",   label: "💳 Unpaid",       color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" },
  { key: "overdue",  label: "🚨 Overdue",       color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" },
  { key: "renewal",  label: "🔄 Renewal",       color: "#D97706", bg: "#FFFBEB", border: "#FDE68A" },
  { key: "g2",       label: "⚔️ G2 Activity",   color: "#2563EB", bg: "#EFF6FF", border: "#BFDBFE" },
  { key: "usage",    label: "📉 Low Usage",      color: "#7C3AED", bg: "#F5F3FF", border: "#DDD6FE" },
  { key: "noTouch",  label: "💤 No CSM Touch",   color: "#6B7280", bg: "#F3F4F6", border: "#E5E7EB" },
];

function SignalsFeed({ accounts, g2ByDomain, onAccountClick }) {
  const [activeFilter, setActiveFilter] = useState("all");

  const allSignals = useMemo(() => {
    const items = [];

    accounts.forEach(a => {
      const days = daysUntil(a.renewalDate);

      // Unpaid invoices — highest priority
      if (a.unpaidInvoices > 0) {
        items.push({
          category: "unpaid", priority: 0, icon: "💳", color: "#DC2626", bg: "#FEF2F2",
          text: `${a.name} has unpaid invoices`,
          sub: `${a.arrLabel} ARR · CSM: ${a.csm}`,
          account: a,
        });
      }

      // Overdue renewal
      if (days !== null && days < 0) {
        items.push({
          category: "overdue", priority: 0, icon: "🚨", color: "#DC2626", bg: "#FEF2F2",
          text: `${a.name} renewal is ${Math.abs(days)} day${Math.abs(days) !== 1 ? "s" : ""} overdue`,
          sub: `${a.arrLabel} ARR · CSM: ${a.csm}`,
          account: a,
        });
      }

      // G2 competitor comparison
      const g2 = g2ByDomain[a.domain || ""];
      if (g2?.signals) {
        g2.signals.forEach(sig => {
          const gl = G2_LABELS[sig.type];
          if (!gl) return;
          const isUrgent = sig.type === "competitor_comparison" || sig.type === "pricing_view";
          items.push({
            category: "g2",
            priority: sig.type === "competitor_comparison" ? 1 : sig.type === "pricing_view" ? 2 : 5,
            icon: gl.icon, color: gl.color, bg: gl.bg,
            text: sig.type === "competitor_comparison"
              ? `${a.name} is comparing${sig.competitor ? ` vs ${sig.competitor}` : " competitors"} on G2`
              : sig.type === "pricing_view"
              ? `${a.name} viewed Testsigma pricing on G2`
              : `${a.name} is researching Testsigma on G2`,
            sub: sig.date + (isUrgent ? ` · ${a.arrLabel} ARR` : ""),
            account: a,
          });
        });
      }

      // Upcoming renewal
      if (days !== null && days >= 0 && days <= 30) {
        items.push({
          category: "renewal", priority: days <= 14 ? 2 : 3, icon: "🔄",
          color: days <= 14 ? "#DC2626" : "#D97706", bg: "#FFFBEB",
          text: `${a.name} renewal in ${days} day${days !== 1 ? "s" : ""}`,
          sub: `${a.arrLabel} ARR · CSM: ${a.csm}`,
          account: a,
        });
      }

      // Zero / low usage (paying accounts)
      if (a.arr > 0 && a.activeUsers30 === 0) {
        items.push({
          category: "usage", priority: 3, icon: "📉", color: "#7C3AED", bg: "#F5F3FF",
          text: `${a.name} has zero active users in the last 30 days`,
          sub: `${a.arrLabel} ARR · CSM: ${a.csm}`,
          account: a,
        });
      } else if (a.activeLicenses > 0 && a.adoptionRate !== null && a.adoptionRate < 30) {
        items.push({
          category: "usage", priority: 4, icon: "📉", color: "#7C3AED", bg: "#F5F3FF",
          text: `${a.name} adoption is critically low at ${a.adoptionRate}%`,
          sub: `${a.activeUsers30} of ${a.activeLicenses} licenses active · CSM: ${a.csm}`,
          account: a,
        });
      }

      // No CSM touch > 45 days
      if (a.daysSinceTouch > 45) {
        items.push({
          category: "noTouch", priority: a.daysSinceTouch > 60 ? 3 : 4, icon: "💤",
          color: "#6B7280", bg: "#F3F4F6",
          text: `${a.name} hasn't been touched in ${a.daysSinceTouch} days`,
          sub: `CSM: ${a.csm} · ${a.arrLabel} ARR`,
          account: a,
        });
      }
    });

    return items.sort((a, b) => a.priority - b.priority);
  }, [accounts, g2ByDomain]);

  // Count per category for the pills
  const counts = useMemo(() => {
    const c = { all: allSignals.length };
    SIGNAL_FILTERS.forEach(f => {
      if (f.key !== "all") c[f.key] = allSignals.filter(s => s.category === f.key).length;
    });
    return c;
  }, [allSignals]);

  const signals = useMemo(() =>
    activeFilter === "all" ? allSignals : allSignals.filter(s => s.category === activeFilter),
    [allSignals, activeFilter]
  );

  return (
    <div style={{ padding: "20px 24px", maxWidth: 860, margin: "0 auto" }}>

      {/* Filter pills */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
        {SIGNAL_FILTERS.map(f => {
          const isActive = activeFilter === f.key;
          const count    = counts[f.key] || 0;
          if (f.key !== "all" && count === 0) return null;
          return (
            <button
              key={f.key}
              onClick={() => setActiveFilter(f.key)}
              style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                padding: "5px 12px", borderRadius: 20, fontSize: 11, fontWeight: 600,
                cursor: "pointer", fontFamily: "inherit", transition: "all .1s",
                border: isActive
                  ? `1px solid ${f.border || "#1A1916"}`
                  : "1px solid #E5E1D8",
                background: isActive ? (f.bg || "#1A1916") : "#fff",
                color: isActive ? (f.color || "#fff") : "#5A5650",
              }}
            >
              {f.label}
              <span style={{
                fontSize: 10, fontWeight: 700, lineHeight: 1,
                background: isActive ? "rgba(0,0,0,0.12)" : "#F0ECE6",
                color: isActive ? (f.color || "#fff") : "#9C978D",
                padding: "2px 6px", borderRadius: 10,
              }}>{count}</span>
            </button>
          );
        })}
      </div>

      {signals.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 24px", color: "#9C978D" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>✅</div>
          <div style={{ fontSize: 14 }}>No signals in this category</div>
        </div>
      ) : (
        <>
          <div style={{ fontSize: 11, color: "#9C978D", marginBottom: 10 }}>
            {signals.length} signal{signals.length !== 1 ? "s" : ""} · sorted by urgency
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {signals.map((sig, i) => (
              <div
                key={i}
                onClick={() => sig.account && onAccountClick(sig.account)}
                style={{
                  display: "flex", alignItems: "flex-start", gap: 12,
                  padding: "12px 16px", borderRadius: 10, background: sig.bg,
                  cursor: "pointer", transition: "opacity .1s",
                }}
                onMouseEnter={e => e.currentTarget.style.opacity = "0.8"}
                onMouseLeave={e => e.currentTarget.style.opacity = "1"}
              >
                <span style={{ fontSize: 18, flexShrink: 0 }}>{sig.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: sig.color }}>{sig.text}</div>
                  {sig.sub && <div style={{ fontSize: 11, color: "#9C978D", marginTop: 2 }}>{sig.sub}</div>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── Renewals tab ──────────────────────────────────────────────────────────────
function RenewalsTab({ accounts, g2ByDomain, onAccountClick }) {

  // Build quarter list: overdue + 5 rolling quarters centred on current
  const quarters = useMemo(() => {
    const now = new Date();
    const cy  = now.getFullYear();
    const cq  = Math.floor(now.getMonth() / 3);
    const list = [{ key: "overdue", label: "🚨 Overdue", isOverdue: true }];
    for (let offset = -1; offset <= 3; offset++) {
      let q = cq + offset, y = cy;
      while (q < 0) { q += 4; y--; }
      while (q > 3) { q -= 4; y++; }
      list.push({
        key: `${y}-Q${q + 1}`, label: `Q${q + 1} ${y}`,
        start: new Date(y, q * 3, 1),
        end:   new Date(y, q * 3 + 3, 0, 23, 59, 59),
        isCurrent: q === cq && y === cy,
      });
    }
    return list;
  }, []);

  const [selectedQ, setSelectedQ] = useState(
    () => (quarters.find(q => q.isCurrent) || quarters[1]).key
  );

  const qDef = quarters.find(q => q.key === selectedQ);

  // Signal chips per account
  const getSignals = (a) => {
    const sigs = [];
    if (a.unpaidInvoices > 0)
      sigs.push({ icon: "💳", label: "Unpaid invoices",          color: "#DC2626", bg: "#FEF2F2" });
    const g2      = g2ByDomain[a.domain || ""];
    const compSig = g2?.signals?.find(s => s.type === "competitor_comparison");
    if (compSig)
      sigs.push({ icon: "⚔️", label: `Comparing${compSig.competitor ? ` vs ${compSig.competitor}` : " on G2"}`, color: "#DC2626", bg: "#FEF2F2" });
    else if (g2?.signals?.find(s => s.type === "pricing_view"))
      sigs.push({ icon: "💰", label: "Viewed pricing on G2",     color: "#D97706", bg: "#FFFBEB" });
    if (a.activeUsers30 === 0 && a.arr > 0)
      sigs.push({ icon: "📉", label: "Zero active users",         color: "#7C3AED", bg: "#F5F3FF" });
    else if (a.adoptionRate !== null && a.adoptionRate < 30)
      sigs.push({ icon: "📉", label: `${a.adoptionRate}% adoption`, color: "#7C3AED", bg: "#F5F3FF" });
    if (a.daysSinceTouch > 60)
      sigs.push({ icon: "💤", label: `No touch — ${a.daysSinceTouch}d`, color: "#6B7280", bg: "#F3F4F6" });
    return sigs;
  };

  // Accounts in selected quarter
  const quarterAccounts = useMemo(() => {
    let list;
    if (qDef?.isOverdue) {
      list = accounts.filter(a => (daysUntil(a.renewalDate) ?? 0) < 0);
    } else if (qDef) {
      list = accounts.filter(a => {
        if (!a.renewalDate || a.renewalDate === "TBC") return false;
        const d = new Date(a.renewalDate);
        return d >= qDef.start && d <= qDef.end;
      });
    } else { list = []; }
    return [...list].sort((a, b) =>
      (daysUntil(a.renewalDate) ?? 9999) - (daysUntil(b.renewalDate) ?? 9999)
    );
  }, [accounts, qDef]);

  // Summary stats
  const stats = useMemo(() => ({
    count:    quarterAccounts.length,
    totalArr: quarterAccounts.reduce((s, a) => s + (a.arr || 0), 0),
    atRisk:   quarterAccounts.filter(a => a.score === "critical" || a.score === "risk").length,
    withSigs: quarterAccounts.filter(a => getSignals(a).length > 0).length,
  }), [quarterAccounts]); // eslint-disable-line react-hooks/exhaustive-deps

  // Count per quarter for pill badges
  const qCount = (q) => {
    if (q.isOverdue) return accounts.filter(a => (daysUntil(a.renewalDate) ?? 0) < 0).length;
    if (!q.start) return 0;
    return accounts.filter(a => {
      if (!a.renewalDate || a.renewalDate === "TBC") return false;
      const d = new Date(a.renewalDate);
      return d >= q.start && d <= q.end;
    }).length;
  };

  // Timeline helpers
  const timelinePct = (dateStr) => {
    if (!qDef?.start || !qDef?.end) return 0;
    const d = new Date(dateStr);
    return Math.max(0, Math.min(100, ((d - qDef.start) / (qDef.end - qDef.start)) * 100));
  };

  const monthTicks = qDef?.start ? [0, 1, 2].map(i => {
    const d = new Date(qDef.start.getFullYear(), qDef.start.getMonth() + i, 1);
    return { label: d.toLocaleDateString("en", { month: "short" }), pct: (i / 3) * 100 };
  }) : [];

  const todayPct = qDef?.start
    ? Math.max(-1, Math.min(101, ((Date.now() - qDef.start) / (qDef.end - qDef.start)) * 100))
    : null;

  return (
    <div style={{ padding: "16px 24px" }}>

      {/* Quarter selector */}
      <div style={{ display: "flex", gap: 6, marginBottom: 20, flexWrap: "wrap", alignItems: "center" }}>
        {quarters.map(q => {
          const cnt    = qCount(q);
          const active = selectedQ === q.key;
          return (
            <button key={q.key} onClick={() => setSelectedQ(q.key)} style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              padding: "6px 14px", borderRadius: 20, fontSize: 12, fontWeight: 600,
              cursor: "pointer", fontFamily: "inherit", transition: "all .12s",
              border: active ? "none"
                : q.isCurrent ? "1px solid #D94F0A" : "1px solid #E5E1D8",
              background: active ? "#1A1916" : "#fff",
              color: active ? "#fff" : q.isCurrent ? "#D94F0A" : "#5A5650",
            }}>
              {q.label}
              {cnt > 0 && (
                <span style={{
                  fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 10,
                  background: active ? "rgba(255,255,255,0.18)" : "#F0ECE6",
                  color: active ? "#fff" : "#9C978D",
                }}>{cnt}</span>
              )}
            </button>
          );
        })}
      </div>

      {quarterAccounts.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 24px", color: "#9C978D" }}>
          <div style={{ fontSize: 36, marginBottom: 10 }}>📅</div>
          <div style={{ fontSize: 14 }}>No renewals in this period</div>
        </div>
      ) : (
        <>
          {/* Summary strip */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
            {[
              { label: "Accounts",    value: stats.count,           sub: "renewing this period",   color: "#1A1916" },
              { label: "ARR at Stake",value: fmtArr(stats.totalArr), sub: "total renewal value",   color: "#059669" },
              { label: "At Risk",     value: stats.atRisk,           sub: "critical or risk score", color: stats.atRisk   > 0 ? "#DC2626" : "#059669" },
              { label: "With Signals",value: stats.withSigs,         sub: "have active concerns",   color: stats.withSigs > 0 ? "#D97706" : "#059669" },
            ].map(c => (
              <div key={c.label} style={{ background: "#fff", borderRadius: 12, border: "1px solid #E5E1D8", padding: "14px 16px" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#9C978D", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>{c.label}</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: c.color, lineHeight: 1 }}>{c.value}</div>
                <div style={{ fontSize: 11, color: "#9C978D", marginTop: 4 }}>{c.sub}</div>
              </div>
            ))}
          </div>

          {/* Timeline strip */}
          {!qDef?.isOverdue && qDef?.start && (
            <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E5E1D8", padding: "18px 24px", marginBottom: 24 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#9C978D", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 }}>
                Renewal Timeline — {qDef.label}
              </div>

              {/* Track area */}
              <div style={{ position: "relative", height: 56, marginBottom: 8 }}>

                {/* Background track */}
                <div style={{ position: "absolute", top: 24, left: 0, right: 0, height: 4, background: "#F0ECE6", borderRadius: 2 }} />

                {/* Month ticks */}
                {monthTicks.map((m, i) => (
                  <div key={i} style={{ position: "absolute", left: `${m.pct}%`, top: 0, transform: i > 0 ? "translateX(-50%)" : undefined }}>
                    <div style={{ width: 1, height: 20, background: i === 0 ? "transparent" : "#E5E1D8", marginLeft: i === 0 ? 0 : "50%" }} />
                    <div style={{ fontSize: 10, color: "#9C978D", marginTop: 4, whiteSpace: "nowrap" }}>{m.label}</div>
                  </div>
                ))}

                {/* Today marker */}
                {todayPct !== null && todayPct >= 0 && todayPct <= 100 && (
                  <div style={{ position: "absolute", left: `${todayPct}%`, top: 4, height: 32, width: 1, background: "#D94F0A", zIndex: 2 }}>
                    <div style={{ position: "absolute", bottom: -2, left: 4, fontSize: 9, color: "#D94F0A", fontWeight: 700, whiteSpace: "nowrap" }}>today</div>
                  </div>
                )}

                {/* Account dots */}
                {quarterAccounts.map(a => {
                  const pct   = timelinePct(a.renewalDate);
                  const sigs  = getSignals(a);
                  const dot   = SCORES[a.score]?.dot || "#9C978D";
                  return (
                    <div
                      key={a.id}
                      onClick={() => onAccountClick(a)}
                      title={`${a.name} · ${a.arrLabel} ARR · ${a.renewalDate}`}
                      style={{
                        position: "absolute", left: `${pct}%`, top: 16,
                        transform: "translate(-50%, 0)",
                        width: 14, height: 14, borderRadius: "50%",
                        background: dot,
                        border: "2px solid #fff",
                        boxShadow: sigs.length > 0
                          ? `0 0 0 2px ${dot}, 0 0 0 4px ${dot}44`
                          : "0 1px 4px rgba(0,0,0,0.18)",
                        cursor: "pointer", zIndex: 3,
                        transition: "transform .1s",
                      }}
                      onMouseEnter={e => e.currentTarget.style.transform = "translate(-50%, 0) scale(1.4)"}
                      onMouseLeave={e => e.currentTarget.style.transform = "translate(-50%, 0) scale(1)"}
                    />
                  );
                })}
              </div>

              {/* Dot legend */}
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                {SCORE_ORDER.map(key => {
                  const cnt = quarterAccounts.filter(a => a.score === key).length;
                  if (!cnt) return null;
                  const s = SCORES[key];
                  return (
                    <div key={key} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: "#5A5650" }}>
                      <span style={{ width: 8, height: 8, borderRadius: "50%", background: s.dot, flexShrink: 0 }} />
                      {s.label} ({cnt})
                    </div>
                  );
                })}
                <div style={{ fontSize: 10, color: "#9C978D", marginLeft: "auto" }}>
                  Hover dot to preview · click to open account
                </div>
              </div>
            </div>
          )}

          {/* Account cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
            {quarterAccounts.map(a => {
              const sigs   = getSignals(a);
              const days   = daysUntil(a.renewalDate);
              const s      = SCORES[a.score] || SCORES.healthy;
              const dColor = days === null ? "#9C978D"
                           : days < 0     ? "#DC2626"
                           : days <= 14   ? "#DC2626"
                           : days <= 30   ? "#D97706"
                           :                "#059669";
              const dLabel = days === null ? "—"
                           : days < 0     ? `${Math.abs(days)}d overdue`
                           : days === 0   ? "Today"
                           : `${days}d left`;
              return (
                <div
                  key={a.id}
                  onClick={() => onAccountClick(a)}
                  style={{
                    background: "#fff", borderRadius: 12,
                    border: "1px solid #E5E1D8",
                    borderLeft: `4px solid ${s.dot}`,
                    cursor: "pointer", overflow: "hidden",
                    transition: "box-shadow .15s",
                  }}
                  onMouseEnter={e => e.currentTarget.style.boxShadow = "0 4px 20px rgba(0,0,0,0.09)"}
                  onMouseLeave={e => e.currentTarget.style.boxShadow = "none"}
                >
                  {/* Header */}
                  <div style={{ padding: "14px 16px 12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#1A1916", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.name}</div>
                        <div style={{ fontSize: 11, color: "#9C978D", marginTop: 1 }}>{a.csm}</div>
                      </div>
                      <ScoreBadge score={a.score} />
                    </div>

                    {/* ARR + countdown */}
                    <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
                      <div style={{ flex: 1, background: "#F9F7F4", borderRadius: 8, padding: "10px 12px" }}>
                        <div style={{ fontSize: 11, color: "#9C978D", marginBottom: 2 }}>ARR</div>
                        <div style={{ fontSize: 20, fontWeight: 800, color: "#1A1916", lineHeight: 1 }}>{a.arrLabel}</div>
                      </div>
                      <div style={{ width: 8 }} />
                      <div style={{ flex: 1, background: days !== null && days < 0 ? "#FEF2F2" : days !== null && days <= 30 ? "#FFFBEB" : "#F0FDF4", borderRadius: 8, padding: "10px 12px" }}>
                        <div style={{ fontSize: 11, color: "#9C978D", marginBottom: 2 }}>Renewal</div>
                        <div style={{ fontSize: 20, fontWeight: 800, color: dColor, lineHeight: 1 }}>{dLabel}</div>
                        {a.renewalDate !== "TBC" && <div style={{ fontSize: 10, color: "#9C978D", marginTop: 2 }}>{a.renewalDate}</div>}
                      </div>
                    </div>
                  </div>

                  {/* Signals */}
                  {sigs.length > 0 && (
                    <div style={{ borderTop: "1px solid #F0ECE6", padding: "10px 16px 12px", display: "flex", flexDirection: "column", gap: 6 }}>
                      <div style={{ fontSize: 9, fontWeight: 700, color: "#9C978D", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 2 }}>Areas of concern</div>
                      {sigs.map((sig, i) => (
                        <div key={i} style={{
                          display: "inline-flex", alignItems: "center", gap: 6,
                          padding: "4px 8px", borderRadius: 6,
                          background: sig.bg, alignSelf: "flex-start",
                        }}>
                          <span style={{ fontSize: 12 }}>{sig.icon}</span>
                          <span style={{ fontSize: 11, fontWeight: 600, color: sig.color }}>{sig.label}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ── Accounts table ─────────────────────────────────────────────────────────────
function AccountsTable({ accounts, g2Data, onAccountClick }) {
  const [search,      setSearch]      = useState("");
  const [scoreFilter, setScoreFilter] = useState("All");
  const [sortBy,      setSortBy]      = useState("score");
  const [sortDir,     setSortDir]     = useState("asc");

  const handleSort = (col) => {
    if (sortBy === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortBy(col); setSortDir(col === "name" ? "asc" : "asc"); }
  };

  const filtered = useMemo(() => {
    let list = accounts;
    if (scoreFilter !== "All") list = list.filter(a => a.score === scoreFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(a => a.name.toLowerCase().includes(q) || (a.domain || "").includes(q));
    }
    const sorted = [...list].sort((a, b) => {
      let v = 0;
      if (sortBy === "name")    v = a.name.localeCompare(b.name);
      if (sortBy === "score")   v = (SCORE_RANK[a.score] ?? 5) - (SCORE_RANK[b.score] ?? 5);
      if (sortBy === "arr")     v = (a.arr || 0) - (b.arr || 0);
      if (sortBy === "renewal") v = (daysUntil(a.renewalDate) ?? 9999) - (daysUntil(b.renewalDate) ?? 9999);
      if (sortBy === "touch")   v = (a.daysSinceTouch || 0) - (b.daysSinceTouch || 0);
      if (sortBy === "g2")      v = ((g2Data[b.domain||""]?.signals?.length || 0)) - ((g2Data[a.domain||""]?.signals?.length || 0));
      return sortDir === "asc" ? v : -v;
    });
    return sorted;
  }, [accounts, scoreFilter, search, sortBy, sortDir, g2Data]);

  const COLS = "2fr 120px 90px 90px 80px 1fr";

  const ColHeader = ({ col, label, align = "left" }) => {
    const active = sortBy === col;
    const arrow  = active ? (sortDir === "asc" ? " ↑" : " ↓") : "";
    return (
      <span
        onClick={() => handleSort(col)}
        style={{
          fontSize: 10, fontWeight: 700, color: active ? "#1A1916" : "#9C978D",
          textTransform: "uppercase", letterSpacing: "0.05em",
          cursor: "pointer", userSelect: "none", display: "flex",
          alignItems: "center", gap: 2,
          justifyContent: align === "right" ? "flex-end" : "flex-start",
        }}
      >
        {label}{arrow && <span style={{ fontWeight: 900, fontSize: 11 }}>{arrow}</span>}
      </span>
    );
  };

  return (
    <div style={{ padding: "16px 24px" }}>

      {/* Filter bar */}
      <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap", alignItems: "center" }}>
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search accounts…"
          style={{
            padding: "7px 12px", borderRadius: 8, border: "1px solid #E5E1D8",
            fontSize: 13, color: "#1A1916", background: "#fff",
            fontFamily: "inherit", outline: "none", width: 220,
          }}
        />
        <div style={{ display: "flex", gap: 6 }}>
          {["All", ...SCORE_ORDER].map(key => {
            const s = key !== "All" ? SCORES[key] : null;
            const active = scoreFilter === key;
            return (
              <button key={key} onClick={() => setScoreFilter(key)} style={{
                padding: "5px 12px", borderRadius: 20, fontSize: 11, fontWeight: 600,
                border: active ? "1px solid transparent" : "1px solid #E5E1D8",
                background: active ? (s ? s.bg : "#1A1916") : "#fff",
                color: active ? (s ? s.color : "#fff") : "#5A5650",
                cursor: "pointer", fontFamily: "inherit",
              }}>
                {s ? s.label : "All"}
              </button>
            );
          })}
        </div>
        <span style={{ marginLeft: "auto", fontSize: 11, color: "#9C978D" }}>{filtered.length} accounts</span>
      </div>

      {/* Table */}
      <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E5E1D8", overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: COLS, padding: "10px 16px", background: "#F9F7F4", borderBottom: "1px solid #E5E1D8" }}>
          <ColHeader col="name"    label="Account"    />
          <ColHeader col="score"   label="Health"     />
          <ColHeader col="arr"     label="ARR"        />
          <ColHeader col="renewal" label="Renewal"    />
          <ColHeader col="touch"   label="Last Touch" />
          <ColHeader col="g2"      label="G2 Signals" />
        </div>

        {filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: "48px", color: "#9C978D", fontSize: 13 }}>No accounts match your filters</div>
        ) : (
          filtered.map((a, i) => {
            const g2       = g2Data[a.domain || ""];
            const urgentG2 = g2?.signals?.filter(s => s.type === "competitor_comparison" || s.type === "pricing_view") || [];
            return (
              <div
                key={a.id}
                onClick={() => onAccountClick(a)}
                style={{
                  display: "grid", gridTemplateColumns: COLS,
                  padding: "12px 16px", cursor: "pointer",
                  borderBottom: i < filtered.length - 1 ? "1px solid #F0ECE6" : "none",
                  background: "#fff", transition: "background .1s",
                  alignItems: "center",
                }}
                onMouseEnter={e => e.currentTarget.style.background = "#FAF8F5"}
                onMouseLeave={e => e.currentTarget.style.background = "#fff"}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#1A1916" }}>{a.name}</div>
                  <div style={{ fontSize: 11, color: "#9C978D", marginTop: 1 }}>
                    {a.csm}{a.industry ? ` · ${a.industry}` : ""}
                  </div>
                </div>
                <div><ScoreBadge score={a.score} /></div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#1A1916" }}>{a.arrLabel}</div>
                <div><RenewalBadge dateStr={a.renewalDate} /></div>
                <div style={{ fontSize: 12, color: a.daysSinceTouch > 45 ? "#D97706" : "#5A5650", fontWeight: a.daysSinceTouch > 45 ? 600 : 400 }}>
                  {a.daysSinceTouch ? `${a.daysSinceTouch}d` : "—"}
                </div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {urgentG2.map((sig, j) => <G2Pill key={j} type={sig.type} />)}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────────
export default function CustomerHealth() {
  const [accounts,  setAccounts]  = useState([]);
  const [g2Data,    setG2Data]    = useState({});
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(null);
  const [tab,       setTab]       = useState("accounts");
  const [csmFilter, setCsmFilter] = useState("All");
  const [drawer,    setDrawer]    = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true); setError(null);
      const [cr, gr] = await Promise.allSettled([
        fetch("/api/custify").then(r => r.ok ? r.json() : r.json().then(e => Promise.reject(`${r.status}: ${e.error || r.statusText}`))),
        fetch("/api/g2").then(r => r.ok ? r.json() : Promise.reject(r.status)),
      ]);
      console.log("[CustomerHealth] Custify:", cr.status, cr.status === "fulfilled" ? `${cr.value.companies?.length ?? 0} companies` : cr.reason);
      console.log("[CustomerHealth] G2:", gr.status, gr.status === "fulfilled" ? `${Object.keys(gr.value.byDomain || {}).length} domains` : gr.reason);
      if (cr.status === "fulfilled") {
        const companies = cr.value.companies || [];
        if (companies.length === 0) setError(`Custify returned 0 companies (raw: ${cr.value.raw ?? "?"}). Check CUSTIFY_API_KEY on Vercel.`);
        else {
          setAccounts(companies.map(normalizeCompany));
        }
      } else {
        setError(`Custify error: ${cr.reason}`);
      }
      if (gr.status === "fulfilled") setG2Data(gr.value.byDomain || {});
      setLoading(false);
    }
    load();
  }, []);

  const csms = useMemo(() => {
    const set = new Set(accounts.map(a => a.csm).filter(Boolean));
    return ["All", ...Array.from(set).sort()];
  }, [accounts]);

  const visibleAccounts = useMemo(() =>
    csmFilter === "All" ? accounts : accounts.filter(a => a.csm === csmFilter),
    [accounts, csmFilter]
  );

  const tabBtn = (key, label) => (
    <button key={key} onClick={() => setTab(key)} style={{
      padding: "7px 16px", borderRadius: 8, fontSize: 13, fontWeight: 600,
      cursor: "pointer", border: "none", fontFamily: "inherit",
      background: tab === key ? "#1A1916" : "transparent",
      color: tab === key ? "#fff" : "#5A5650",
    }}>{label}</button>
  );

  return (
    <div style={{ minHeight: "100vh", background: "#F9F7F4", color: "#1A1916" }}>
      <AppNav appId="customer-health" />

      {/* Top bar */}
      <div style={{
        background: "#fff", borderBottom: "1px solid #E5E1D8",
        padding: "10px 24px", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap",
      }}>
        <div style={{ display: "flex", gap: 2, background: "#F3F0EB", padding: 4, borderRadius: 10 }}>
          {tabBtn("accounts",  "Accounts")}
          {tabBtn("usage",     "Usage")}
          {tabBtn("renewals",  "Renewals")}
          {tabBtn("dashboard", "Dashboard")}
          {tabBtn("signals",   "Signals")}
        </div>

        <div style={{ flex: 1 }} />

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: "#9C978D", textTransform: "uppercase", letterSpacing: "0.05em" }}>CSM</span>
          <select
            value={csmFilter} onChange={e => setCsmFilter(e.target.value)}
            style={{
              padding: "6px 12px", borderRadius: 8, border: "1px solid #E5E1D8",
              background: "#fff", color: "#1A1916", fontSize: 13,
              fontFamily: "inherit", cursor: "pointer",
            }}
          >
            {csms.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>

        {!loading && (
          <span style={{ fontSize: 11, color: "#9C978D" }}>
            {visibleAccounts.length} accounts
          </span>
        )}
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: "80px 24px", color: "#9C978D" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>⏳</div>
          Loading accounts…
        </div>
      ) : error ? (
        <div style={{ textAlign: "center", padding: "80px 24px", color: "#DC2626", fontSize: 14 }}>
          ⚠️ {error}
        </div>
      ) : (
        <>
          {tab === "accounts"  && <AccountsTable accounts={visibleAccounts} g2Data={g2Data} onAccountClick={setDrawer} />}
          {tab === "usage"     && <UsageTab accounts={visibleAccounts} onAccountClick={setDrawer} />}
          {tab === "renewals"  && <RenewalsTab accounts={visibleAccounts} g2ByDomain={g2Data} onAccountClick={setDrawer} />}
          {tab === "dashboard" && <Dashboard accounts={visibleAccounts} g2ByDomain={g2Data} />}
          {tab === "signals"   && <SignalsFeed accounts={visibleAccounts} g2ByDomain={g2Data} onAccountClick={setDrawer} />}
        </>
      )}

      {drawer && <AccountDrawer account={drawer} g2Data={g2Data} onClose={() => setDrawer(null)} />}
    </div>
  );
}
