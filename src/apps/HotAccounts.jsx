import { useState, useEffect } from "react";

const CSS = `
  @keyframes spin { to { transform: rotate(360deg) } }
  .ha-spin { width:18px; height:18px; border:2.5px solid #E5E1D8; border-top-color:#0284C7; border-radius:50%; animation:spin .75s linear infinite; display:inline-block; flex-shrink:0; }
  @keyframes fadeup { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
  .ha-fade { animation:fadeup .3s ease both; }
  .ha-row { background:#fff; border:1px solid #E5E1D8; border-radius:12px; overflow:hidden; transition:box-shadow .15s; }
  .ha-row:hover { box-shadow:0 4px 16px rgba(0,0,0,0.07); }
  .ha-row-header { padding:14px 20px; display:flex; align-items:center; gap:14px; cursor:pointer; user-select:none; }
  .ha-row-header:hover { background:#FAFAF8; }
  .ha-signal { display:inline-flex; align-items:center; gap:4px; padding:3px 9px; border-radius:20px; font-size:11px; font-weight:600; background:#EFF6FF; color:#1D4ED8; border:1px solid #BFDBFE; white-space:nowrap; }
  .ha-signal.pricing    { background:#F0FDF4; color:#15803D; border-color:#BBF7D0; }
  .ha-signal.competitor { background:#FEF3EE; color:#D94F0A; border-color:#F5C9B3; }
  .ha-signal.category   { background:#F5F3FF; color:#7C3AED; border-color:#DDD6FE; }
  .ha-signal.website    { background:#F0F9FF; color:#0369A1; border-color:#BAE6FD; }
  .ha-expand { padding:16px 20px; border-top:1px solid #F0EDE8; background:#FAFAF8; display:flex; flex-direction:column; gap:14px; }
  .ha-send-btn { padding:10px 22px; border-radius:9px; border:none; background:#4A154B; color:#fff; font-size:13px; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:7px; transition:all .15s; }
  .ha-send-btn:hover { background:#611f64; }
  .ha-send-btn:disabled { opacity:.5; cursor:default; }
  .ha-refresh-btn { padding:7px 14px; border-radius:8px; border:1px solid #E5E1D8; background:#fff; color:#5A5650; font-size:12px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:5px; transition:all .12s; }
  .ha-refresh-btn:hover { border-color:#0284C7; color:#0284C7; }
  .ha-refresh-btn:disabled { opacity:.5; cursor:default; }
  .ha-360-btn { padding:8px 18px; border-radius:8px; border:1px solid #E5E1D8; background:#F5F2EE; color:#B0A89E; font-size:13px; font-weight:600; cursor:not-allowed; display:inline-flex; align-items:center; gap:6px; }
`;

const STAGE_CONFIG = {
  decision:    { label: "Decision",    emoji: "🔴", color: "#DC2626", bg: "#FEF2F2",  border: "#FECACA" },
  considering: { label: "Considering", emoji: "🟡", color: "#D97706", bg: "#FFFBEB",  border: "#FDE68A" },
  awareness:   { label: "Awareness",   emoji: "🟢", color: "#059669", bg: "#F0FDF4",  border: "#BBF7D0" },
};

function getStageConfig(stage) {
  const s = (stage || "").toLowerCase();
  if (s.includes("decision"))  return STAGE_CONFIG.decision;
  if (s.includes("consider"))  return STAGE_CONFIG.considering;
  if (s.includes("aware"))     return STAGE_CONFIG.awareness;
  return null;
}

function fmtDate(ts) {
  if (!ts) return null;
  try {
    const d = new Date(ts);
    const daysAgo = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (daysAgo === 0) return "Today";
    if (daysAgo === 1) return "Yesterday";
    if (daysAgo < 7)  return `${daysAgo}d ago`;
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  } catch { return null; }
}

function ScoreBadge({ score }) {
  const color = score >= 80 ? "#DC2626" : score >= 50 ? "#D97706" : "#6B7280";
  const bg    = score >= 80 ? "#FEF2F2" : score >= 50 ? "#FFFBEB" : "#F9FAFB";
  const border= score >= 80 ? "#FECACA" : score >= 50 ? "#FDE68A" : "#E5E7EB";
  return (
    <div style={{
      width:44, height:44, borderRadius:12, flexShrink:0,
      background:bg, border:`1.5px solid ${border}`,
      display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
    }}>
      <div style={{ fontSize:14, fontWeight:800, color, lineHeight:1 }}>{score}</div>
      <div style={{ fontSize:9, color, fontWeight:600, letterSpacing:".3px" }}>SCORE</div>
    </div>
  );
}

function SignalPills({ signals }) {
  const pills = [];
  for (const sig of signals) {
    if (sig.type === "pricing_view")
      pills.push(<span key="price" className="ha-signal pricing">💰 Pricing ×{sig.count}</span>);
    if (sig.type === "competitor_comparison") {
      const vs = (sig.competitors || []).slice(0, 2).join(", ");
      pills.push(<span key="comp" className="ha-signal competitor">🆚 {vs || "Competitor"}</span>);
    }
    if (sig.type === "category_browse")
      pills.push(<span key="cat" className="ha-signal category">🔍 Category</span>);
    if (sig.type === "profile_view" && sig.count >= 3)
      pills.push(<span key="profile" className="ha-signal">👀 Profile ×{sig.count}</span>);
    if (sig.type === "website_visit")
      pills.push(<span key="web" className="ha-signal website">🌐 Website ×{sig.count}</span>);
  }
  return <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>{pills}</div>;
}

function whyHot(account) {
  const parts = [];
  for (const sig of account.signals) {
    if (sig.type === "pricing_view")
      parts.push(`viewed pricing ${sig.count}×`);
    if (sig.type === "competitor_comparison" && sig.competitors?.length)
      parts.push(`comparing with ${sig.competitors.slice(0, 2).join(" & ")}`);
    else if (sig.type === "competitor_comparison")
      parts.push("doing competitor comparisons");
    if (sig.type === "website_visit")
      parts.push(`${sig.count} website visits`);
  }
  if (account.buyingStage) parts.push(`${account.buyingStage} stage`);
  if (!account.hasDeal)    parts.push("no active deal");
  if (account.lastSeen) {
    const d = Math.floor((Date.now() - new Date(account.lastSeen)) / 86400000);
    if (d === 0)     parts.push("active today");
    else if (d <= 3) parts.push(`active ${d}d ago`);
  }
  return parts.join(" · ") || "General intent activity";
}


function ExpandDetail({ account }) {
  const competitors  = account.pageDetail?.competitors || [];
  const factorsPages = account.factorsPages || [];
  const campaigns    = account.campaigns    || [];

  const g2Rows = [
    account.pageDetail?.pricingViews    > 0 && { label:"💰 Pricing page",        value: account.pageDetail.pricingViews },
    account.pageDetail?.comparisonViews > 0 && { label:"🆚 Competitor comparison",value: account.pageDetail.comparisonViews },
    account.pageDetail?.profileViews    > 0 && { label:"👀 Product profile",      value: account.pageDetail.profileViews },
    account.pageDetail?.categoryViews   > 0 && { label:"🔍 Category browsing",    value: account.pageDetail.categoryViews },
    account.pageDetail?.reviewReads     > 0 && { label:"⭐ Review reads",          value: account.pageDetail.reviewReads },
  ].filter(Boolean);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>

      {/* Why hot */}
      <div style={{
        background:"linear-gradient(135deg,#FFF7ED,#FEF3EE)",
        border:"1px solid #FED7AA", borderRadius:10, padding:"11px 14px",
        fontSize:13, color:"#92400E", lineHeight:1.5,
      }}>
        <strong>Why hot:</strong> {whyHot(account)}
      </div>

      {/* Competitors */}
      {competitors.length > 0 && (
        <div>
          <div style={{ fontSize:11, fontWeight:700, color:"#9C978D", letterSpacing:".4px", textTransform:"uppercase", marginBottom:8 }}>
            🆚 Evaluating against
          </div>
          <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
            {competitors.map(c => (
              <span key={c} style={{
                padding:"4px 12px", borderRadius:20, fontSize:12, fontWeight:700,
                background:"#FEF3EE", color:"#D94F0A", border:"1px solid #F5C9B3",
              }}>{c}</span>
            ))}
          </div>
        </div>
      )}

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>

        {/* Factors: pages on testsigma.com */}
        <div>
          <div style={{ fontSize:11, fontWeight:700, color:"#9C978D", letterSpacing:".4px", textTransform:"uppercase", marginBottom:8 }}>
            🌐 Pages on testsigma.com
          </div>
          {factorsPages.length > 0 ? (
            <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
              {factorsPages.map(p => (
                <div key={p.path} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", fontSize:12, gap:8 }}>
                  <span style={{
                    color:"#0369A1", fontFamily:"monospace", fontSize:11,
                    background:"#F0F9FF", padding:"2px 7px", borderRadius:5,
                    border:"1px solid #BAE6FD", minWidth:0, overflow:"hidden",
                    textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:170,
                  }} title={p.path}>{p.path}</span>
                  <span style={{ fontWeight:700, color:"#1A1916", flexShrink:0 }}>{p.count}×</span>
                </div>
              ))}
              {campaigns.length > 0 && (
                <div style={{ marginTop:6, display:"flex", gap:5, flexWrap:"wrap" }}>
                  {campaigns.map(c => (
                    <span key={c} style={{
                      padding:"2px 8px", borderRadius:20, fontSize:11, fontWeight:600,
                      background:"#F5F3FF", color:"#7C3AED", border:"1px solid #DDD6FE",
                    }}>📣 {c}</span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{ fontSize:12, color:"#B0A89E" }}>
              {account.sources?.includes("Factors") ? "No page-level data" : "Factors not tracking this domain"}
            </div>
          )}
        </div>

        {/* G2 activity + CRM */}
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          {g2Rows.length > 0 && (
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:"#9C978D", letterSpacing:".4px", textTransform:"uppercase", marginBottom:8 }}>
                G2 Activity
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
                {g2Rows.map(row => (
                  <div key={row.label} style={{ display:"flex", justifyContent:"space-between", fontSize:12 }}>
                    <span style={{ color:"#5A5650" }}>{row.label}</span>
                    <span style={{ fontWeight:700, color:"#1A1916" }}>{row.value}×</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div style={{ marginTop: g2Rows.length ? 10 : 0 }}>
              <button className="ha-360-btn" title="Account 360 — coming soon">
                🔍 Account 360
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

function AccountRow({ account, rank, isExpanded, onToggle }) {
  const stageCfg = getStageConfig(account.buyingStage);
  const lastSeen = fmtDate(account.lastSeen);

  return (
    <div className="ha-row ha-fade" style={{ animationDelay: `${Math.min(rank, 20) * 30}ms` }}>

      {/* Clickable header row */}
      <div className="ha-row-header" onClick={onToggle}>

        <div style={{ fontSize:13, fontWeight:700, color:"#C0BAB0", width:22, textAlign:"center", flexShrink:0 }}>
          {rank + 1}
        </div>

        <ScoreBadge score={account.score} />

        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
            <span style={{ fontSize:15, fontWeight:700, color:"#1A1916" }}>{account.name}</span>

            {stageCfg && (
              <span style={{
                padding:"2px 8px", borderRadius:20, fontSize:11, fontWeight:700,
                color:stageCfg.color, background:stageCfg.bg, border:`1px solid ${stageCfg.border}`,
              }}>
                {stageCfg.emoji} {stageCfg.label}
              </span>
            )}
            {lastSeen && (
              <span style={{ fontSize:11, color:"#B0A89E" }}>· {lastSeen}</span>
            )}
          </div>

          <div style={{ marginTop:6 }}>
            <SignalPills signals={account.signals} />
          </div>
        </div>

        {/* Source badges + chevron */}
        <div style={{ display:"flex", alignItems:"center", gap:6, flexShrink:0 }}>
          {(account.sources || []).map(src => (
            <span key={src} style={{
              padding:"2px 7px", borderRadius:5, fontSize:10, fontWeight:700,
              background:"#F5F2EE", color:"#9C978D", border:"1px solid #E5E1D8",
            }}>
              {src}
            </span>
          ))}
          <span style={{ fontSize:11, color:"#C0BAB0", marginLeft:4, transition:"transform .15s", display:"inline-block", transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)" }}>
            ▾
          </span>
        </div>

      </div>

      {/* Expanded detail panel */}
      {isExpanded && (
        <div className="ha-expand">
          <ExpandDetail account={account} />
        </div>
      )}

    </div>
  );
}

export default function HotAccounts() {
  const [accounts,   setAccounts]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);
  const [sendError]  = useState(null);
  const [channel,    setChannel]    = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  function loadAccounts() {
    setLoading(true); setError(null);
    fetch("/api/slack-digest?preview=true")
      .then(r => r.json())
      .then(d => {
        setAccounts(d.accounts || []);
        setChannel(d.channel  || null);
      })
      .catch(() => setError("Could not load intent data. Check G2 API config."))
      .finally(() => setLoading(false));
  }

  useEffect(() => { loadAccounts(); }, []);

  function toggleExpand(key) {
    setExpandedId(prev => prev === key ? null : key);
  }

  const hotCount      = accounts.filter(a => a.score >= 80).length;
  const warmCount     = accounts.filter(a => a.score >= 50 && a.score < 80).length;
  const decisionCount = accounts.filter(a => (a.buyingStage||"").toLowerCase().includes("decision")).length;
  return (
    <div style={{ minHeight:"100vh", background:"#F5F2EE", fontFamily:"Inter,sans-serif" }}>
      <style>{CSS}</style>

      <div style={{ maxWidth:920, margin:"0 auto", padding:"36px 24px" }}>

        {/* Header */}
        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:28, flexWrap:"wrap", gap:16 }}>
          <div>
            <h1 style={{ fontSize:26, fontWeight:800, color:"#1A1916", margin:0 }}>
              🎯 Hot Accounts
            </h1>
            <p style={{ fontSize:13, color:"#9C978D", marginTop:5, marginBottom:0 }}>
              Accounts showing buying intent — ranked by signal strength. Click any row to expand.
            </p>
          </div>
          <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
            <button className="ha-refresh-btn" onClick={loadAccounts} disabled={loading}>
              {loading ? <><div className="ha-spin" style={{ width:12,height:12 }} /> Loading…</> : "↻ Refresh"}
            </button>
            <button
              className="ha-send-btn"
              disabled={true}
              title="Slack digest — coming soon"
              style={{ opacity:0.4, cursor:"not-allowed" }}
            >
              <span style={{ fontSize:16 }}>💬</span> Send Top 10 to Slack
            </button>
          </div>
        </div>

        {channel && (
          <div style={{ fontSize:12, color:"#9C978D", marginBottom:16 }}>
            Digest posts to <strong style={{ color:"#4A154B" }}>{channel}</strong>
          </div>
        )}

        {sendError && (
          <div style={{ background:"#FEF2F2", border:"1px solid #FECACA", borderRadius:8, padding:"10px 14px", fontSize:13, color:"#DC2626", marginBottom:16 }}>
            ⚠️ {sendError}
          </div>
        )}

        {/* Stat cards */}
        {!loading && accounts.length > 0 && (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))", gap:12, marginBottom:24 }}>
            {[
              { label:"Total",       value:accounts.length, color:"#0284C7" },
              { label:"Hot (80+)",   value:hotCount,        color:"#DC2626" },
              { label:"Warm (50–79)",value:warmCount,       color:"#D97706" },
              { label:"Decision",    value:decisionCount,   color:"#7C3AED" },
            ].map(({ label, value, color }) => (
              <div key={label} style={{ background:"#fff", border:"1px solid #E5E1D8", borderRadius:10, padding:"14px 16px" }}>
                <div style={{ fontSize:22, fontWeight:800, color }}>{value}</div>
                <div style={{ fontSize:11, color:"#9C978D", fontWeight:600, marginTop:2 }}>{label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div style={{ display:"flex", alignItems:"center", gap:10, color:"#9C978D", fontSize:13, padding:"40px 0" }}>
            <div className="ha-spin" /> Fetching intent signals…
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div style={{ background:"#FEF2F2", border:"1px solid #FECACA", borderRadius:10, padding:"20px 24px", fontSize:13, color:"#DC2626" }}>
            ⚠️ {error}
          </div>
        )}

        {/* Empty */}
        {!loading && !error && accounts.length === 0 && (
          <div style={{ textAlign:"center", padding:"56px 24px", background:"#fff", borderRadius:14, border:"1px dashed #E5E1D8" }}>
            <div style={{ fontSize:40, marginBottom:12 }}>📡</div>
            <div style={{ fontSize:15, fontWeight:700, color:"#1A1916", marginBottom:6 }}>No intent signals found</div>
            <div style={{ fontSize:13, color:"#9C978D" }}>
              G2 hasn't recorded any account activity recently. Check back later or verify your G2 API token.
            </div>
          </div>
        )}

        {/* Account list */}
        {!loading && !error && accounts.length > 0 && (
          <>
            <div style={{ fontSize:12, color:"#9C978D", fontWeight:600, marginBottom:10, textTransform:"uppercase", letterSpacing:".5px" }}>
              {accounts.length} account{accounts.length !== 1 ? "s" : ""} · ranked by intent score
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {accounts.map((acct, i) => {
                const key = acct.domain || acct.name;
                return (
                  <AccountRow
                    key={key}
                    account={acct}
                    rank={i}
                    isExpanded={expandedId === key}
                    onToggle={() => toggleExpand(key)}
                  />
                );
              })}
            </div>
          </>
        )}

      </div>
    </div>
  );
}
