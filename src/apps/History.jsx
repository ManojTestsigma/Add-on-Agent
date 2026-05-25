import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getUserName } from "../auth";

const APPS = [
  { id: "ama", label: "AMA", emoji: "🧠", path: "/ama", color: "#D94F0A" },
  { id: "demo-prep", label: "Demo Prep", emoji: "🎯", path: "/demo-prep", color: "#7C3AED" },
  { id: "cold-call", label: "Cold Call", emoji: "📞", path: "/cold-call", color: "#059669" },
];

function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unknown';
}

function relativeTime(ts) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function History() {
  const userName = getUserName();
  const slug = slugify(userName || "unknown");
  const navigate = useNavigate();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Load from localStorage for all apps (instant), then sync from Blob
  useEffect(() => {
    const local = [];
    for (const app of APPS) {
      try {
        const key = `ts_history_${app.id}_${slug}`;
        const cached = localStorage.getItem(key);
        if (cached) local.push(...JSON.parse(cached));
      } catch { /* ignore */ }
    }
    local.sort((a, b) => new Date(b.ts) - new Date(a.ts));
    setEntries(local);

    // Background Blob sync
    Promise.all(
      APPS.map(app =>
        fetch(`/api/history?app=${encodeURIComponent(app.id)}&user=${encodeURIComponent(userName)}`)
          .then(r => r.json())
          .then(d => d.entries || [])
          .catch(() => [])
      )
    ).then(results => {
      const remote = results.flat();
      const merged = new Map();
      for (const e of remote) merged.set(e.id, e);
      for (const e of local) merged.set(e.id, e);
      const all = [...merged.values()].sort((a, b) => new Date(b.ts) - new Date(a.ts));
      setEntries(all);
      setLoading(false);
    });
  }, [userName, slug]);

  const deleteEntry = (entry) => {
    setEntries(prev => prev.filter(e => e.id !== entry.id));
    // Update localStorage
    try {
      const key = `ts_history_${entry.app}_${slug}`;
      const cached = JSON.parse(localStorage.getItem(key) || "[]");
      localStorage.setItem(key, JSON.stringify(cached.filter(e => e.id !== entry.id)));
    } catch { /* ignore */ }
    // Update Blob
    fetch("/api/history", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ app: entry.app, user: userName, entryId: entry.id }),
    }).catch(() => {});
  };

  const filtered = entries.filter(e => {
    if (filter !== "all" && e.app !== filter) return false;
    if (search && !e.label?.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const appMeta = (id) => APPS.find(a => a.id === id) || APPS[0];

  return (
    <div style={{
      minHeight: "100vh", background: "#F5F2EE",
      fontFamily: "Inter, sans-serif",
    }}>
      {/* Header */}
      <div style={{
        background: "#fff", borderBottom: "1px solid #E5E1D8",
        padding: "24px 32px 20px",
      }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: "linear-gradient(135deg, #D94F0A, #F97316)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 18,
            }}>🕐</div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#1A1916" }}>History</div>
              <div style={{ fontSize: 12, color: "#9C978D", marginTop: 2 }}>
                All your past queries across AMA, Demo Prep, and Cold Call
              </div>
            </div>
          </div>

          {/* Filters */}
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {[{ id: "all", label: "All", emoji: "" }, ...APPS].map(app => (
              <button
                key={app.id}
                onClick={() => setFilter(app.id)}
                style={{
                  padding: "6px 14px", borderRadius: 20, fontSize: 12, fontWeight: 600,
                  border: filter === app.id ? "1px solid rgba(217,79,10,0.3)" : "1px solid #E5E1D8",
                  background: filter === app.id ? "rgba(217,79,10,0.08)" : "#fff",
                  color: filter === app.id ? "#D94F0A" : "#5A5650",
                  cursor: "pointer", fontFamily: "inherit",
                }}
              >
                {app.emoji ? `${app.emoji} ` : ""}{app.label}
              </button>
            ))}
            <div style={{ flex: 1 }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search history..."
              style={{
                padding: "7px 14px", borderRadius: 8, border: "1px solid #E5E1D8",
                fontSize: 12, background: "#FAFAF8", color: "#1A1916",
                fontFamily: "inherit", width: 200, outline: "none",
              }}
            />
          </div>
        </div>
      </div>

      {/* Entries */}
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "24px 32px" }}>
        {loading && entries.length === 0 && (
          <div style={{ textAlign: "center", padding: "48px 0", color: "#9C978D", fontSize: 13 }}>
            Loading history...
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: "48px 0" }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>🕐</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: "#1A1916", marginBottom: 6 }}>
              {entries.length === 0 ? "No history yet" : "No matching results"}
            </div>
            <div style={{ fontSize: 13, color: "#9C978D" }}>
              {entries.length === 0
                ? "Use AMA, Demo Prep, or Cold Call and your queries will appear here."
                : "Try a different filter or search term."
              }
            </div>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map(entry => {
            const meta = appMeta(entry.app);
            return (
              <div
                key={entry.id}
                style={{
                  background: "#fff", border: "1px solid #E5E1D8", borderRadius: 12,
                  padding: "16px 20px", display: "flex", alignItems: "flex-start", gap: 14,
                  transition: "box-shadow .12s",
                }}
                onMouseEnter={e => e.currentTarget.style.boxShadow = "0 2px 12px rgba(0,0,0,0.06)"}
                onMouseLeave={e => e.currentTarget.style.boxShadow = "none"}
              >
                {/* App badge */}
                <div style={{
                  width: 36, height: 36, borderRadius: 8, flexShrink: 0,
                  background: `${meta.color}12`, border: `1px solid ${meta.color}30`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 16,
                }}>{meta.emoji}</div>

                {/* Content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{
                      padding: "2px 8px", borderRadius: 4, fontSize: 10, fontWeight: 600,
                      background: `${meta.color}12`, color: meta.color,
                    }}>{meta.label}</span>
                    <span style={{ fontSize: 11, color: "#9C978D" }}>{relativeTime(entry.ts)}</span>
                  </div>
                  <div style={{
                    fontSize: 14, fontWeight: 600, color: "#1A1916", lineHeight: 1.4,
                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                  }}>
                    {entry.label}
                  </div>
                  {/* Preview snippet */}
                  {entry.output?.text && (
                    <div style={{
                      fontSize: 12, color: "#9C978D", marginTop: 4, lineHeight: 1.5,
                      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                    }}>
                      {entry.output.text.slice(0, 120)}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div style={{ display: "flex", gap: 6, flexShrink: 0, alignItems: "center" }}>
                  <button
                    onClick={() => {
                      if (entry.app === "ama") {
                        navigate(`/ama?q=${encodeURIComponent(entry.input?.question || entry.label)}`);
                      } else if (entry.app === "demo-prep") {
                        navigate(`/demo-prep`);
                      } else if (entry.app === "cold-call") {
                        navigate(`/cold-call`);
                      }
                    }}
                    style={{
                      padding: "6px 12px", borderRadius: 7, fontSize: 11, fontWeight: 600,
                      border: "1px solid rgba(217,79,10,0.3)", background: "rgba(217,79,10,0.08)",
                      color: "#D94F0A", cursor: "pointer", fontFamily: "inherit",
                    }}
                  >Open</button>
                  <button
                    onClick={() => deleteEntry(entry)}
                    title="Delete"
                    style={{
                      padding: "6px 8px", borderRadius: 7, fontSize: 12,
                      border: "1px solid transparent", background: "none", color: "#C0BAB0",
                      cursor: "pointer", fontFamily: "inherit",
                    }}
                  >🗑</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
