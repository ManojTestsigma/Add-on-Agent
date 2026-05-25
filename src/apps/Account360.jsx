import { useState } from "react";

const CSS = `
  @keyframes spin { to { transform: rotate(360deg) } }
  .a360-spin { width:20px; height:20px; border:2.5px solid #E5E1D8; border-top-color:#D94F0A; border-radius:50%; animation:spin .75s linear infinite; display:inline-block; flex-shrink:0; }
  @keyframes fadeup { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
  .a360-fade { animation:fadeup .35s ease both; }
  .a360-card { background:#fff; border:1px solid #E5E1D8; border-radius:14px; padding:20px 22px; display:flex; flex-direction:column; gap:12px; }
  .a360-section-label { font-size:10px; font-weight:800; color:#9C978D; letter-spacing:.6px; text-transform:uppercase; margin-bottom:2px; }
  .a360-row { display:flex; justify-content:space-between; align-items:flex-start; gap:8px; font-size:13px; }
  .a360-row-label { color:#9C978D; flex-shrink:0; }
  .a360-row-val { color:#1A1916; font-weight:600; text-align:right; }
  .a360-pill { display:inline-flex; align-items:center; padding:3px 9px; border-radius:20px; font-size:11px; font-weight:600; border:1px solid; white-space:nowrap; }
  .a360-input { width:100%; padding:14px 18px; border:1.5px solid #E5E1D8; border-radius:12px; font-size:15px; font-family:inherit; color:#1A1916; background:#fff; outline:none; box-sizing:border-box; transition:border .15s; }
  .a360-input:focus { border-color:#D94F0A; }
  .a360-search-btn { padding:13px 28px; border-radius:12px; border:none; background:#D94F0A; color:#fff; font-size:15px; font-weight:700; cursor:pointer; white-space:nowrap; transition:all .15s; }
  .a360-search-btn:hover { background:#B84209; }
  .a360-search-btn:disabled { opacity:.5; cursor:not-allowed; }
  .a360-contact-row { display:flex; align-items:center; gap:10px; padding:8px 0; border-bottom:1px solid #F5F2EE; }
  .a360-contact-row:last-child { border-bottom:none; }
  .a360-call-row { display:flex; align-items:flex-start; gap:10px; padding:8px 0; border-bottom:1px solid #F5F2EE; }
  .a360-call-row:last-child { border-bottom:none; }
  .a360-page-row { display:flex; justify-content:space-between; align-items:center; font-size:12px; padding:4px 0; gap:8px; }
`;

function fmtDate(ts) {
  if (!ts) return null;
  try {
    const d = new Date(ts);
    const daysAgo = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (daysAgo === 0) return "Today";
    if (daysAgo === 1) return "Yesterday";
    if (daysAgo < 7)  return `${daysAgo}d ago`;
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" });
  } catch { return null; }
}

function fmtDuration(secs) {
  if (!secs) return null;
  const m = Math.floor(secs / 60);
  return m >= 60 ? `${Math.floor(m/60)}h ${m%60}m` : `${m}m`;
}


function initials(name) {
  return (name || "?").split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
}

function Avatar({ name, size = 36, color = "#D94F0A" }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: size / 3.5, flexShrink: 0,
      background: `${color}18`, border: `1.5px solid ${color}44`,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: size * 0.35, fontWeight: 800, color,
    }}>
      {initials(name)}
    </div>
  );
}

// ── Section card wrapper ──────────────────────────────────────────────────────
function SectionCard({ emoji, title, badge, children, style }) {
  return (
    <div className="a360-card a360-fade" style={style}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#1A1916", display: "flex", alignItems: "center", gap: 7 }}>
          <span>{emoji}</span> {title}
        </div>
        {badge && (
          <span style={{ fontSize: 10, fontWeight: 700, color: "#9C978D", background: "#F5F2EE", border: "1px solid #E5E1D8", borderRadius: 5, padding: "2px 7px" }}>
            {badge}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function NotFound({ message }) {
  return <div style={{ fontSize: 13, color: "#B0A89E", padding: "4px 0" }}>{message}</div>;
}

// ── Gong card ─────────────────────────────────────────────────────────────────
function GongCard({ gong }) {
  if (!gong) return <SectionCard emoji="🎙️" title="Gong"><NotFound message="Gong not configured" /></SectionCard>;
  if (!gong.found) return <SectionCard emoji="🎙️" title="Gong"><NotFound message="No calls found in last 90 days" /></SectionCard>;

  return (
    <SectionCard emoji="🎙️" title="Gong" badge={`${gong.callCount} call${gong.callCount !== 1 ? "s" : ""}`}>

      {gong.recentThemes && (
        <div style={{ background: "#F0F9FF", border: "1px solid #BAE6FD", borderRadius: 9, padding: "10px 13px" }}>
          <div style={{ fontSize: 10, fontWeight: 800, color: "#0369A1", letterSpacing: ".5px", textTransform: "uppercase", marginBottom: 4 }}>Last call themes</div>
          <div style={{ fontSize: 13, color: "#0C4A6E", lineHeight: 1.5 }}>{gong.recentThemes}</div>
        </div>
      )}

      <div>
        <div className="a360-section-label">Recent Calls</div>
        <div>
          {(gong.calls || []).map((call, i) => (
            <div key={call.id || i} className="a360-call-row">
              <div style={{
                width: 28, height: 28, borderRadius: 8, flexShrink: 0,
                background: i === 0 ? "#FEF3EE" : "#F5F2EE",
                border: `1px solid ${i === 0 ? "#F5C9B3" : "#E5E1D8"}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12, fontWeight: 800, color: i === 0 ? "#D94F0A" : "#9C978D",
              }}>
                {i + 1}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#1A1916", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {call.title}
                </div>
                <div style={{ fontSize: 11, color: "#9C978D", display: "flex", gap: 6 }}>
                  {fmtDate(call.date) && <span>{fmtDate(call.date)}</span>}
                  {fmtDuration(call.duration) && <><span>·</span><span>{fmtDuration(call.duration)}</span></>}
                  {call.rep && <><span>·</span><span>{call.rep}</span></>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

    </SectionCard>
  );
}

// ── Intent card (G2 + Factors) ────────────────────────────────────────────────
function IntentCard({ g2, factors }) {
  const hasG2      = g2?.found;
  const hasFactors = factors?.found;

  if (!hasG2 && !hasFactors) {
    return <SectionCard emoji="📡" title="Intent & Website"><NotFound message="No intent data available" /></SectionCard>;
  }

  const stageColor = (stage) => {
    const s = (stage || "").toLowerCase();
    if (s.includes("decision"))  return { color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" };
    if (s.includes("consider"))  return { color: "#D97706", bg: "#FFFBEB", border: "#FDE68A" };
    if (s.includes("aware"))     return { color: "#059669", bg: "#F0FDF4", border: "#BBF7D0" };
    return { color: "#6B7280", bg: "#F9FAFB", border: "#E5E7EB" };
  };

  return (
    <SectionCard emoji="📡" title="Intent & Website">

      {/* G2 */}
      {hasG2 && (
        <div>
          <div className="a360-section-label">G2 Buyer Intent</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {g2.buyingStage && (() => {
              const sc = stageColor(g2.buyingStage);
              return (
                <div className="a360-row">
                  <span className="a360-row-label">Stage</span>
                  <span className="a360-pill" style={{ color: sc.color, background: sc.bg, borderColor: sc.border }}>
                    {g2.buyingStage}
                  </span>
                </div>
              );
            })()}
            {g2.activityLevel && (
              <div className="a360-row">
                <span className="a360-row-label">Activity</span>
                <span className="a360-row-val" style={{ textTransform: "capitalize" }}>{g2.activityLevel}</span>
              </div>
            )}
            {g2.pricingViews > 0 && (
              <div className="a360-row">
                <span className="a360-row-label">💰 Pricing views</span>
                <span className="a360-row-val">{g2.pricingViews}×</span>
              </div>
            )}
            {g2.lastSeen && (
              <div className="a360-row">
                <span className="a360-row-label">Last seen</span>
                <span className="a360-row-val">{fmtDate(g2.lastSeen)}</span>
              </div>
            )}
            {g2.competitors?.length > 0 && (
              <div>
                <div style={{ fontSize: 11, color: "#9C978D", marginBottom: 5 }}>Comparing with</div>
                <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                  {g2.competitors.map(c => (
                    <span key={c} className="a360-pill" style={{ color: "#D94F0A", background: "#FEF3EE", borderColor: "#F5C9B3" }}>
                      🆚 {c}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Factors */}
      {hasFactors && (
        <div>
          <div className="a360-section-label">Website Activity (last 30d)</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div className="a360-row">
              <span className="a360-row-label">Total events</span>
              <span className="a360-row-val">{factors.totalEvents}</span>
            </div>
            {factors.lastSeen && (
              <div className="a360-row">
                <span className="a360-row-label">Last visit</span>
                <span className="a360-row-val">{fmtDate(factors.lastSeen)}</span>
              </div>
            )}
            {factors.campaigns?.length > 0 && (
              <div className="a360-row">
                <span className="a360-row-label">Campaigns</span>
                <span className="a360-row-val" style={{ fontSize: 12 }}>{factors.campaigns.join(", ")}</span>
              </div>
            )}
            {factors.pages?.length > 0 && (
              <div style={{ marginTop: 4 }}>
                <div style={{ fontSize: 11, color: "#9C978D", marginBottom: 4 }}>Pages visited</div>
                {factors.pages.map(p => (
                  <div key={p.path} className="a360-page-row">
                    <span style={{
                      fontFamily: "monospace", fontSize: 11, color: "#0369A1",
                      background: "#F0F9FF", border: "1px solid #BAE6FD",
                      borderRadius: 5, padding: "2px 7px",
                      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                      maxWidth: 180,
                    }} title={p.path}>{p.path}</span>
                    <span style={{ fontWeight: 700, color: "#1A1916", flexShrink: 0 }}>{p.count}×</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

    </SectionCard>
  );
}

// ── Attive card ───────────────────────────────────────────────────────────────
function AttiveCard({ attive }) {
  if (!attive) return null;
  if (!attive.found) return null;

  return (
    <SectionCard emoji="🧠" title="Attive KB" badge={attive.syncedAt ? `Synced ${fmtDate(attive.syncedAt)}` : undefined}>
      {attive.fromCache === false && (
        <div style={{ fontSize: 11, color: "#059669", fontWeight: 600, marginBottom: 8 }}>⟳ Auto-synced to Attive KB</div>
      )}
      <div style={{ fontSize: 13, color: "#5A5650", lineHeight: 1.75, whiteSpace: "pre-wrap" }}>{attive.raw}</div>
    </SectionCard>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function Account360() {
  const [query,   setQuery]   = useState("");
  const [loading, setLoading] = useState(false);
  const [data,    setData]    = useState(null);
  const [error,   setError]   = useState(null);

  async function handleSearch(e) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setLoading(true); setError(null); setData(null);
    try {
      const r = await fetch(`/api/account-360?q=${encodeURIComponent(q)}`);
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setData(d);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  return (
    <div style={{ minHeight: "100vh", background: "#F5F2EE", fontFamily: "Inter, sans-serif" }}>
      <style>{CSS}</style>

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "40px 24px" }}>

        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: "#1A1916", margin: 0 }}>🔍 Account 360</h1>
          <p style={{ fontSize: 13, color: "#9C978D", marginTop: 6, marginBottom: 0 }}>
            Full account intelligence before any call — HubSpot, Gong, G2, and website activity in one view.
          </p>
        </div>

        {/* Search */}
        <form onSubmit={handleSearch} style={{ display: "flex", gap: 10, marginBottom: 32 }}>
          <input
            className="a360-input"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Company name or domain  (e.g. Stripe or stripe.com)"
            disabled={loading}
          />
          <button className="a360-search-btn" type="submit" disabled={loading || !query.trim()}>
            {loading ? "Searching…" : "Search →"}
          </button>
        </form>

        {/* Loading */}
        {loading && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#9C978D", fontSize: 14, padding: "40px 0" }}>
            <div className="a360-spin" />
            Fetching from HubSpot, Gong, G2, Factors…
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 10, padding: "16px 20px", color: "#DC2626", fontSize: 13 }}>
            ⚠️ {error}
          </div>
        )}

        {/* Results */}
        {!loading && data && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

            {/* Company header */}
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Avatar name={data.companyName} size={48} color="#D94F0A" />
              <div>
                <div style={{ fontSize: 20, fontWeight: 800, color: "#1A1916" }}>{data.companyName}</div>
                {data.domain && <div style={{ fontSize: 12, color: "#9C978D", marginTop: 2 }}>{data.domain}</div>}
              </div>
            </div>

            {/* Situation Brief */}
            {data.brief && (
              <div className="a360-fade" style={{
                background: "linear-gradient(135deg, #FFF7ED, #FEF3EE)",
                border: "1px solid #FED7AA", borderRadius: 14, padding: "16px 20px",
              }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: "#92400E", letterSpacing: ".6px", textTransform: "uppercase", marginBottom: 8 }}>
                  🧠 Situation Brief
                </div>
                <div style={{ fontSize: 14, color: "#78350F", lineHeight: 1.7 }}>{data.brief}</div>
              </div>
            )}

            {/* Cards grid */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <GongCard gong={data.gong} />
            </div>
            <IntentCard g2={data.g2} factors={data.factors} />
            <AttiveCard attive={data.attive} />

          </div>
        )}

        {/* Empty state */}
        {!loading && !data && !error && (
          <div style={{ textAlign: "center", padding: "60px 24px", color: "#B0A89E" }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🔍</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#1A1916", marginBottom: 6 }}>Search for any account</div>
            <div style={{ fontSize: 13 }}>Type a company name or domain to pull all available intelligence.</div>
          </div>
        )}

      </div>
    </div>
  );
}
