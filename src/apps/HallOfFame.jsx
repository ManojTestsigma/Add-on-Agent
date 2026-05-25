import { useState, useEffect } from "react";

const CATEGORIES = [
  { id: "cold",     label: "Best Cold Call",   emoji: "🤙", color: "#D94F0A", bg: "rgba(217,79,10,0.1)",   border: "rgba(217,79,10,0.3)"  },
  { id: "demo",     label: "Best Demo",        emoji: "🎯", color: "#7C3AED", bg: "rgba(124,58,237,0.1)",  border: "rgba(124,58,237,0.3)"  },
  { id: "deal",     label: "Deal Closed",      emoji: "💰", color: "#059669", bg: "rgba(5,150,105,0.1)",   border: "rgba(5,150,105,0.3)"  },
  { id: "pipeline", label: "Pipeline Builder", emoji: "🚀", color: "#0284C7", bg: "rgba(2,132,199,0.1)",   border: "rgba(2,132,199,0.3)"  },
  { id: "top",      label: "Top Performance",  emoji: "⭐", color: "#B45309", bg: "rgba(180,83,9,0.1)",    border: "rgba(180,83,9,0.3)"   },
];

const REACTIONS = ["🔥","🎉","👏","🚀","⭐"];

const CSS = `
  @keyframes spin { to { transform: rotate(360deg) } }
  .hof-spin { width:18px; height:18px; border:2.5px solid #E5E1D8; border-top-color:#B45309; border-radius:50%; animation:spin .75s linear infinite; display:inline-block; flex-shrink:0; }
  @keyframes fadeup { from { opacity:0; transform:translateY(10px) } to { opacity:1; transform:translateY(0) } }
  .hof-fade { animation: fadeup .35s ease both; }
  @keyframes pop { 0%{transform:scale(1)} 40%{transform:scale(1.4)} 100%{transform:scale(1)} }
  .hof-pop { animation: pop .25s ease; }
  .hof-card { background:#fff; border:1px solid #E5E1D8; border-radius:16px; padding:24px; display:flex; flex-direction:column; gap:14px; transition:box-shadow .15s, transform .15s; }
  .hof-card:hover { box-shadow:0 6px 24px rgba(0,0,0,0.09); transform:translateY(-1px); }
  .hof-react-btn { border:1px solid #E5E1D8; background:#FAFAF8; border-radius:20px; padding:5px 12px; font-size:13px; cursor:pointer; transition:all .12s; display:inline-flex; align-items:center; gap:5px; color:#5A5650; }
  .hof-react-btn:hover { border-color:#B45309; background:rgba(180,83,9,0.07); color:#B45309; transform:scale(1.06); }
  .hof-filter-btn { padding:6px 14px; border-radius:20px; border:1px solid #E5E1D8; background:#fff; color:#5A5650; font-size:13px; font-weight:500; cursor:pointer; transition:all .12s; white-space:nowrap; }
  .hof-filter-btn:hover { border-color:#B45309; color:#B45309; }
  .hof-refresh-btn { padding:8px 16px; border-radius:9px; border:1px solid #E5E1D8; background:#fff; color:#5A5650; font-size:13px; font-weight:600; cursor:pointer; transition:all .12s; display:flex; align-items:center; gap:6px; }
  .hof-refresh-btn:hover { border-color:#B45309; color:#B45309; background:rgba(180,83,9,0.05); }
  .hof-refresh-btn:disabled { opacity:.5; cursor:default; }
`;

function fmtDate(ts) {
  try { return new Date(ts).toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" }); }
  catch { return ""; }
}

function fmtDuration(secs) {
  if (!secs) return "";
  const m = Math.floor(secs / 60);
  return m >= 60 ? `${Math.floor(m/60)}h ${m%60}m` : `${m}m`;
}

function timeAgo(ts) {
  if (!ts) return null;
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 2)   return "just now";
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function initials(name) {
  return (name || "?").split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
}

function getCat(label) {
  return CATEGORIES.find(c => c.label === label) || CATEGORIES[4];
}

// ── Single call card ──────────────────────────────────────────────────────────
function CallCard({ entry, onReact }) {
  const [localReactions, setLocalReactions] = useState(entry.reactions || {});
  const [popped,         setPopped]         = useState(null);
  const cat = getCat(entry.category);

  function handleReact(emoji) {
    setLocalReactions(r => ({ ...r, [emoji]: (r[emoji] || 0) + 1 }));
    setPopped(emoji);
    setTimeout(() => setPopped(null), 300);
    onReact(entry.id, emoji);
  }

  const totalReactions = Object.values(localReactions).reduce((s, v) => s + v, 0);

  return (
    <div className="hof-card hof-fade">

      {/* Top row: avatar + rep name + meta */}
      <div style={{ display:"flex", alignItems:"flex-start", gap:14 }}>
        <div style={{
          width:52, height:52, borderRadius:15, flexShrink:0,
          background:`linear-gradient(135deg, ${cat.color}22, ${cat.color}44)`,
          border:`2px solid ${cat.border}`,
          display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:18, fontWeight:800, color:cat.color, letterSpacing:"-0.5px",
        }}>
          {initials(entry.repName)}
        </div>

        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
            <span style={{ fontSize:17, fontWeight:800, color:"#1A1916" }}>{entry.repName}</span>
            <span style={{
              padding:"2px 9px", borderRadius:20, fontSize:11, fontWeight:700,
              color: cat.color, background: cat.bg, border:`1px solid ${cat.border}`,
            }}>
              {cat.emoji} {entry.category}
            </span>
          </div>

          <div style={{ fontSize:12, color:"#9C978D", marginTop:3, display:"flex", gap:8, flexWrap:"wrap" }}>
            {entry.accountName && (
              <span style={{ color:"#6B6560", fontWeight:600 }}>{entry.accountName}</span>
            )}
            {entry.accountName && entry.ts && <span>·</span>}
            {entry.ts && <span>{fmtDate(entry.ts)}</span>}
            {entry.duration > 0 && (
              <>
                <span>·</span>
                <span>{fmtDuration(entry.duration)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Headline */}
      <div style={{
        fontSize:15, fontWeight:700, color:"#1A1916", lineHeight:1.5,
        borderLeft:`3px solid ${cat.border}`, paddingLeft:12,
      }}>
        "{entry.headline}"
      </div>

      {/* Story */}
      {entry.story && (
        <div style={{
          fontSize:13, color:"#5A5650", lineHeight:1.7,
          background:"#FAFAF8", borderRadius:10, padding:"12px 14px",
        }}>
          {entry.story}
        </div>
      )}

      {/* Reactions */}
      <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap", paddingTop:2 }}>
        {REACTIONS.map(emoji => {
          const count = localReactions[emoji] || 0;
          return (
            <button
              key={emoji}
              className={`hof-react-btn${popped === emoji ? " hof-pop" : ""}`}
              onClick={() => handleReact(emoji)}
            >
              {emoji} {count > 0 && <span style={{ fontWeight:700, fontSize:12 }}>{count}</span>}
            </button>
          );
        })}
        {totalReactions > 0 && (
          <span style={{ fontSize:11, color:"#B45309", marginLeft:4, fontWeight:600 }}>
            {totalReactions} reaction{totalReactions !== 1 ? "s" : ""}
          </span>
        )}
      </div>

    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function HallOfFame() {
  const [entries,    setEntries]    = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cachedAt,   setCachedAt]   = useState(null);
  const [filterCat,  setFilterCat]  = useState("All");
  const [error,      setError]      = useState(null);

  function loadEntries(forceRefresh = false) {
    const url = "/api/hall-of-fame" + (forceRefresh ? "?refresh=true" : "");
    if (forceRefresh) setRefreshing(true);
    else              setLoading(true);

    fetch(url)
      .then(r => r.json())
      .then(d => {
        setEntries(d.entries || []);
        setCachedAt(d.cachedAt || null);
        setError(null);
      })
      .catch(() => setError("Could not load Hall of Fame. Please try again."))
      .finally(() => { setLoading(false); setRefreshing(false); });
  }

  useEffect(() => { loadEntries(); }, []);

  async function handleReact(id, emoji) {
    fetch("/api/hall-of-fame", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ action: "react", id, emoji }),
    }).catch(() => {});
  }

  const filtered = filterCat === "All"
    ? entries
    : entries.filter(e => e.category === filterCat);

  const catCounts = {};
  for (const e of entries) catCounts[e.category] = (catCounts[e.category] || 0) + 1;

  return (
    <div style={{ minHeight:"100vh", background:"#F5F2EE", fontFamily:"Inter,sans-serif" }}>
      <style>{CSS}</style>

      <div style={{ maxWidth:960, margin:"0 auto", padding:"36px 24px" }}>

        {/* Header */}
        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:28, flexWrap:"wrap", gap:16 }}>
          <div>
            <h1 style={{ fontSize:26, fontWeight:800, color:"#1A1916", margin:0 }}>
              🏆 Hall of Fame
            </h1>
            <p style={{ fontSize:13, color:"#9C978D", marginTop:5, marginBottom:0 }}>
              The best calls from the last 10 days — surfaced automatically from Gong.
            </p>
          </div>

          <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
            {cachedAt && (
              <span style={{ fontSize:12, color:"#9C978D" }}>
                Refreshed {timeAgo(cachedAt)}
              </span>
            )}
            <button
              className="hof-refresh-btn"
              onClick={() => loadEntries(true)}
              disabled={refreshing || loading}
            >
              {refreshing ? <><div className="hof-spin" style={{ width:14, height:14 }} /> Refreshing…</> : "↻ Refresh"}
            </button>
          </div>
        </div>

        {/* Category filter */}
        <div style={{ display:"flex", gap:7, flexWrap:"wrap", marginBottom:24 }}>
          {["All", ...CATEGORIES.map(c => c.label)].map(cat => {
            const catObj = CATEGORIES.find(c => c.label === cat);
            const active = filterCat === cat;
            const count  = cat === "All" ? entries.length : (catCounts[cat] || 0);
            return (
              <button
                key={cat}
                className="hof-filter-btn"
                onClick={() => setFilterCat(cat)}
                style={{
                  borderColor: active ? (catObj?.border || "#B45309") : "#E5E1D8",
                  background:  active ? (catObj?.bg    || "rgba(180,83,9,0.08)") : "#fff",
                  color:       active ? (catObj?.color || "#B45309") : "#5A5650",
                  fontWeight:  active ? 700 : 500,
                }}
              >
                {catObj ? `${catObj.emoji} ` : ""}{cat}
                {count > 0 && <span style={{ marginLeft:5, opacity:.55, fontSize:11 }}>({count})</span>}
              </button>
            );
          })}
        </div>

        {/* Loading state */}
        {loading && (
          <div style={{
            display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
            padding:"80px 24px", gap:18, color:"#9C978D",
          }}>
            <div className="hof-spin" style={{ width:32, height:32, borderWidth:3 }} />
            <div style={{ fontSize:14, fontWeight:600, color:"#6B6560" }}>
              Pulling great calls from Gong…
            </div>
            <div style={{ fontSize:12, color:"#B0A89E", maxWidth:340, textAlign:"center", lineHeight:1.6 }}>
              Claude is scoring calls from the last 10 days. This may take 15–20 seconds on first load.
            </div>
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div style={{
            textAlign:"center", padding:"48px 24px",
            background:"#fff", borderRadius:16, border:"1px solid #E5E1D8",
          }}>
            <div style={{ fontSize:32, marginBottom:10 }}>⚠️</div>
            <div style={{ fontSize:14, color:"#5A5650" }}>{error}</div>
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && filtered.length === 0 && (
          <div style={{
            textAlign:"center", padding:"64px 24px",
            background:"#fff", borderRadius:16, border:"1px dashed #E5E1D8",
          }}>
            <div style={{ fontSize:52, marginBottom:14 }}>🏆</div>
            <div style={{ fontSize:16, fontWeight:700, color:"#1A1916", marginBottom:6 }}>
              {filterCat === "All"
                ? "No standout calls found in the last 10 days"
                : `No ${filterCat} calls yet`}
            </div>
            <div style={{ fontSize:13, color:"#9C978D", marginBottom:24, maxWidth:360, margin:"8px auto 24px" }}>
              {filterCat === "All"
                ? "Great calls will show up here automatically. Keep closing and we'll catch it."
                : "Try a different category, or check back after more calls are logged."}
            </div>
            <button
              onClick={() => loadEntries(true)}
              disabled={refreshing}
              style={{
                padding:"9px 22px", borderRadius:9, border:"1px solid #B45309",
                background:"#fff", color:"#B45309", fontSize:13, fontWeight:700, cursor:"pointer",
              }}
            >
              ↻ Re-check Gong
            </button>
          </div>
        )}

        {/* Call grid */}
        {!loading && !error && filtered.length > 0 && (
          <>
            <div style={{ fontSize:12, color:"#B0A89E", marginBottom:14, fontWeight:500 }}>
              {filtered.length} great call{filtered.length !== 1 ? "s" : ""} this week
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(380px,1fr))", gap:16 }}>
              {filtered.map(entry => (
                <CallCard key={entry.id} entry={entry} onReact={handleReact} />
              ))}
            </div>
          </>
        )}

      </div>
    </div>
  );
}
