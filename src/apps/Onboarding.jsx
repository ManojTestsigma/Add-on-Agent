import { useState, useEffect, useCallback } from "react";
import { auth } from "../firebase";
import { onAuthStateChanged } from "firebase/auth";
import { fetchUserTiers, getSpoofSession } from "../auth";

const INTERNAL_TOKEN = process.env.REACT_APP_INTERNAL_API_TOKEN || "";

// ── Module emoji map ───────────────────────────────────────────────────────────
const MODULE_EMOJI = {
  "positioning": "🎯",
  "product": "🎯",
  "icp": "👥",
  "personas": "👥",
  "pain": "⚡",
  "motivations": "⚡",
  "why customers": "⭐",
  "competitive": "⚔️",
  "objection": "🛡️",
  "sales process": "📊",
  "qualification": "📊",
  "team": "🏗️",
  "handoff": "🏗️",
  "pricing": "💰",
  "packaging": "💰",
};

function getEmoji(title) {
  const lower = title.toLowerCase();
  for (const [key, emoji] of Object.entries(MODULE_EMOJI)) {
    if (lower.includes(key)) return emoji;
  }
  return "📖";
}

// ── Parse markdown into modules by ## headers ──────────────────────────────────
function parseModules(markdown) {
  const lines = markdown.split("\n");
  const modules = [];
  let current = null;

  for (const line of lines) {
    if (line.startsWith("## ")) {
      if (current) modules.push(current);
      const title = line.replace(/^## \d+\.\s*/, "").replace(/^## /, "").trim();
      current = { title, emoji: getEmoji(title), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) modules.push(current);
  return modules;
}

// ── Markdown renderer ──────────────────────────────────────────────────────────
function renderInline(text) {
  // bold + italic
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return <strong key={i} style={{ fontWeight: 700, color: "#1A1916" }}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("_") && part.endsWith("_"))
      return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

function ModuleContent({ lines }) {
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Empty line
    if (!line.trim()) { elements.push(<div key={i} style={{ height: 8 }} />); i++; continue; }

    // H3
    if (line.startsWith("### ")) {
      elements.push(
        <div key={i} style={{ fontSize: 14, fontWeight: 700, color: "#1A1916", marginTop: 20, marginBottom: 6 }}>
          {line.slice(4)}
        </div>
      );
      i++; continue;
    }

    // HR
    if (line.trim() === "---") {
      elements.push(<hr key={i} style={{ border: "none", borderTop: "1px solid #E5E1D8", margin: "20px 0" }} />);
      i++; continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      const quoteLines = [];
      while (i < lines.length && lines[i].startsWith("> ")) {
        quoteLines.push(lines[i].slice(2));
        i++;
      }
      elements.push(
        <div key={`bq-${i}`} style={{
          borderLeft: "3px solid #D94F0A", paddingLeft: 16, margin: "12px 0",
          color: "#5A5650", fontStyle: "italic", fontSize: 13,
        }}>
          {quoteLines.map((l, j) => <div key={j}>{renderInline(l)}</div>)}
        </div>
      );
      continue;
    }

    // Table
    if (line.startsWith("|")) {
      const tableLines = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      const rows = tableLines
        .filter(l => !l.replace(/\|/g, "").trim().match(/^[-\s]+$/))
        .map(l => l.split("|").slice(1, -1).map(c => c.trim()));
      if (rows.length) {
        elements.push(
          <div key={`tbl-${i}`} style={{ overflowX: "auto", margin: "12px 0" }}>
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
              <thead>
                <tr>
                  {rows[0].map((h, j) => (
                    <th key={j} style={{
                      textAlign: "left", padding: "8px 14px",
                      background: "#F5F2EE", color: "#1A1916", fontWeight: 700,
                      borderBottom: "1px solid #E5E1D8", whiteSpace: "nowrap",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(1).map((row, ri) => (
                  <tr key={ri} style={{ borderBottom: "1px solid #F5F2EE" }}>
                    {row.map((cell, ci) => (
                      <td key={ci} style={{ padding: "8px 14px", color: "#3A3730", verticalAlign: "top" }}>
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    // Bullet list
    if (line.startsWith("- ") || line.startsWith("* ")) {
      const items = [];
      while (i < lines.length && (lines[i].startsWith("- ") || lines[i].startsWith("* "))) {
        items.push(lines[i].slice(2));
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} style={{ margin: "6px 0 10px", paddingLeft: 20, listStyle: "disc" }}>
          {items.map((item, j) => (
            <li key={j} style={{ fontSize: 13, color: "#3A3730", lineHeight: 1.7, marginBottom: 3 }}>
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Italic quote line (customer quote)
    if (line.startsWith("_") && line.endsWith("_")) {
      elements.push(
        <div key={i} style={{
          fontSize: 13, fontStyle: "italic", color: "#5A5650",
          margin: "6px 0 6px 0",
        }}>
          {line.slice(1, -1)}
        </div>
      );
      i++; continue;
    }

    // Arrow lines (objection → response)
    if (line.includes("→")) {
      const [trigger, ...rest] = line.split("→");
      elements.push(
        <div key={i} style={{
          margin: "10px 0", padding: "12px 16px",
          background: "#F9F7F4", borderRadius: 10,
          border: "1px solid #E5E1D8",
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#1A1916", marginBottom: 4 }}>
            {renderInline(trigger.trim())}
          </div>
          <div style={{ fontSize: 13, color: "#3A3730", lineHeight: 1.6 }}>
            {renderInline(rest.join("→").trim())}
          </div>
        </div>
      );
      i++; continue;
    }

    // Paragraph
    elements.push(
      <p key={i} style={{ margin: "4px 0 8px", fontSize: 13, color: "#1A1916", lineHeight: 1.75 }}>
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div>{elements}</div>;
}

// ── G2 ratings panel (shown on Competitive Landscape module) ──────────────────
function StarRating({ rating }) {
  if (!rating) return <span style={{ color: "#C0BAB0", fontSize: 12 }}>—</span>;
  const full  = Math.floor(rating);
  const half  = rating - full >= 0.4;
  const stars = [];
  for (let i = 0; i < 5; i++) {
    if (i < full)       stars.push("★");
    else if (i === full && half) stars.push("½");
    else                stars.push("☆");
  }
  return (
    <span style={{ color: "#F59E0B", fontSize: 13, letterSpacing: 1 }}>
      {stars.join("")}
    </span>
  );
}

function G2Panel({ token }) {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/g2-ratings", {
          headers: { "x-internal-token": token },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        if (!cancelled) setData(d);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  const panelStyle = {
    background: "#fff", border: "1px solid #E5E1D8", borderRadius: 14,
    padding: "20px 24px", marginBottom: 28,
  };

  if (loading) return (
    <div style={{ ...panelStyle, color: "#9C978D", fontSize: 13 }}>
      Loading live G2 data…
    </div>
  );

  if (error || !data?.testsigma) return null; // silent fail — playbook content still shows

  const { testsigma, competitors, recentReviews, fetchedAt } = data;
  const fetchedLabel = fetchedAt
    ? new Date(fetchedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <div style={panelStyle}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            fontSize: 10, fontWeight: 800, letterSpacing: "1.5px", textTransform: "uppercase",
            color: "#FF492C", background: "rgba(255,73,44,0.08)", border: "1px solid rgba(255,73,44,0.2)",
            padding: "2px 8px", borderRadius: 4,
          }}>G2 Live</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#1A1916" }}>Competitive ratings</div>
        </div>
        {fetchedLabel && (
          <div style={{ fontSize: 11, color: "#C0BAB0" }}>Updated {fetchedLabel}</div>
        )}
      </div>

      {/* Testsigma hero row */}
      <div style={{
        display: "flex", alignItems: "center", gap: 16, padding: "14px 18px",
        background: "rgba(217,79,10,0.05)", border: "1px solid rgba(217,79,10,0.15)",
        borderRadius: 10, marginBottom: 16,
      }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#D94F0A", marginBottom: 3 }}>Testsigma</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <StarRating rating={testsigma.rating} />
            <span style={{ fontSize: 15, fontWeight: 800, color: "#1A1916" }}>
              {testsigma.rating?.toFixed(1) ?? "—"}
            </span>
            <span style={{ fontSize: 12, color: "#9C978D" }}>
              {testsigma.reviewCount ? `(${testsigma.reviewCount.toLocaleString()} reviews)` : ""}
            </span>
          </div>
        </div>
        <a
          href={testsigma.url}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            fontSize: 11, fontWeight: 600, color: "#D94F0A",
            textDecoration: "none", padding: "5px 12px", borderRadius: 7,
            border: "1px solid rgba(217,79,10,0.3)", background: "rgba(217,79,10,0.05)",
          }}
        >
          View on G2 →
        </a>
      </div>

      {/* Competitor comparison table */}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", padding: "6px 12px", color: "#9C978D", fontWeight: 600, borderBottom: "1px solid #F5F2EE" }}>Competitor</th>
              <th style={{ textAlign: "left", padding: "6px 12px", color: "#9C978D", fontWeight: 600, borderBottom: "1px solid #F5F2EE" }}>G2 Rating</th>
              <th style={{ textAlign: "right", padding: "6px 12px", color: "#9C978D", fontWeight: 600, borderBottom: "1px solid #F5F2EE" }}>Reviews</th>
            </tr>
          </thead>
          <tbody>
            {competitors.filter(c => c.rating).map((c, i) => {
              const delta = testsigma.rating && c.rating ? (testsigma.rating - c.rating).toFixed(1) : null;
              const better = delta && parseFloat(delta) > 0;
              return (
                <tr key={i} style={{ borderBottom: "1px solid #F9F7F4" }}>
                  <td style={{ padding: "8px 12px", color: "#1A1916", fontWeight: 500 }}>
                    <a href={c.url} target="_blank" rel="noopener noreferrer" style={{ color: "#1A1916", textDecoration: "none" }}>
                      {c.label}
                    </a>
                  </td>
                  <td style={{ padding: "8px 12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <StarRating rating={c.rating} />
                      <span style={{ fontWeight: 600, color: "#3A3730" }}>{c.rating?.toFixed(1)}</span>
                      {delta && (
                        <span style={{
                          fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 4,
                          background: better ? "rgba(5,150,105,0.1)" : "rgba(239,68,68,0.1)",
                          color: better ? "#059669" : "#DC2626",
                        }}>
                          {better ? `+${delta}` : delta}
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: "8px 12px", color: "#9C978D", textAlign: "right" }}>
                    {c.reviewCount ? c.reviewCount.toLocaleString() : "—"}
                  </td>
                </tr>
              );
            })}
            {competitors.filter(c => c.rating).length === 0 && (
              <tr>
                <td colSpan={3} style={{ padding: "12px", color: "#9C978D", textAlign: "center" }}>
                  Competitor data unavailable
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Recent review highlights */}
      {recentReviews?.length > 0 && (
        <div style={{ marginTop: 18, borderTop: "1px solid #F5F2EE", paddingTop: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "1px", textTransform: "uppercase", color: "#9C978D", marginBottom: 10 }}>
            Recent customer highlights
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {recentReviews.map((r, i) => (
              <div key={i} style={{
                background: "#F9F7F4", borderRadius: 8, padding: "10px 14px",
                borderLeft: "3px solid #D94F0A",
              }}>
                <div style={{ fontSize: 12, color: "#3A3730", lineHeight: 1.6, fontStyle: "italic" }}>
                  "{r.pros.length > 180 ? r.pros.slice(0, 180) + "…" : r.pros}"
                </div>
                {(r.reviewer || r.date) && (
                  <div style={{ fontSize: 11, color: "#9C978D", marginTop: 6 }}>
                    {r.reviewer}{r.reviewer && r.date ? " · " : ""}{r.date}
                    {r.rating && <span style={{ color: "#F59E0B", marginLeft: 6 }}>{"★".repeat(Math.round(r.rating))}</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function Onboarding() {
  const [content,    setContent]    = useState("");
  const [modules,    setModules]    = useState([]);
  const [active,     setActive]     = useState(0);
  const [loading,    setLoading]    = useState(true);
  const [isAdmin,    setIsAdmin]    = useState(false);
  const [editing,    setEditing]    = useState(false);
  const [draft,      setDraft]      = useState("");
  const [saving,     setSaving]     = useState(false);
  const [savedMsg,   setSavedMsg]   = useState("");

  // Fetch content
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/onboarding", {
        headers: { "x-internal-token": INTERNAL_TOKEN },
      });
      const data = await res.json();
      if (data.content) {
        setContent(data.content);
        setModules(parseModules(data.content));
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Check if admin
  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) return;
      const spoof = getSpoofSession();
      const tiers = spoof ? spoof.tiers : await fetchUserTiers(u.email);
      setIsAdmin(tiers.includes("admin"));
    });
    return unsub;
  }, []);

  const openEditor = () => { setDraft(content); setEditing(true); };
  const closeEditor = () => { setEditing(false); setDraft(""); };

  const save = async () => {
    setSaving(true);
    try {
      await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-internal-token": INTERNAL_TOKEN },
        body: JSON.stringify({ content: draft }),
      });
      setContent(draft);
      setModules(parseModules(draft));
      setSavedMsg("Saved ✓");
      setTimeout(() => setSavedMsg(""), 2500);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", background: "#F9F7F4", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        <div style={{ color: "#9C978D", fontSize: 13 }}>Loading playbook…</div>
      </div>
    );
  }

  // ── Editor view ──
  if (editing) {
    return (
      <div style={{ minHeight: "100vh", background: "#F9F7F4", fontFamily: "'Plus Jakarta Sans', sans-serif", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "16px 24px", background: "#fff", borderBottom: "1px solid #E5E1D8", display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: "#1A1916", flex: 1 }}>Edit Playbook</div>
          {savedMsg && <span style={{ fontSize: 12, color: "#059669", fontWeight: 600 }}>{savedMsg}</span>}
          <button onClick={closeEditor} style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid #E5E1D8", background: "#fff", color: "#9C978D", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Cancel</button>
          <button onClick={save} disabled={saving} style={{ padding: "7px 18px", borderRadius: 8, border: "none", background: "#D94F0A", color: "#fff", fontSize: 12, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? .6 : 1, fontFamily: "inherit" }}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
        <textarea
          value={draft}
          onChange={e => setDraft(e.target.value)}
          style={{
            flex: 1, padding: "24px 32px", border: "none", outline: "none",
            fontFamily: "'Courier New', monospace", fontSize: 13, lineHeight: 1.7,
            background: "#F9F7F4", color: "#1A1916", resize: "none",
          }}
        />
      </div>
    );
  }

  const mod = modules[active];

  return (
    <div style={{ minHeight: "100vh", background: "#F9F7F4", fontFamily: "'Plus Jakarta Sans', sans-serif", display: "flex" }}>

      {/* ── Sidebar ── */}
      <div style={{
        width: 240, flexShrink: 0, background: "#fff", borderRight: "1px solid #E5E1D8",
        display: "flex", flexDirection: "column", position: "sticky", top: 48,
        height: "calc(100vh - 48px)", overflowY: "auto",
      }}>
        <div style={{ padding: "20px 16px 12px", borderBottom: "1px solid #F5F2EE" }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".5px", textTransform: "uppercase", color: "#9C978D" }}>Onboarding</div>
          <div style={{ fontSize: 16, fontWeight: 800, color: "#1A1916", marginTop: 2 }}>Playbook</div>
        </div>

        <div style={{ flex: 1, padding: "8px 0" }}>
          {modules.map((m, idx) => (
            <button
              key={idx}
              onClick={() => setActive(idx)}
              style={{
                display: "flex", alignItems: "center", gap: 10,
                width: "100%", textAlign: "left", padding: "10px 16px",
                background: active === idx ? "rgba(217,79,10,0.07)" : "transparent",
                border: "none", cursor: "pointer", fontFamily: "inherit",
                borderLeft: active === idx ? "3px solid #D94F0A" : "3px solid transparent",
                transition: "all .1s",
              }}
            >
              <span style={{ fontSize: 15 }}>{m.emoji}</span>
              <span style={{ fontSize: 12, fontWeight: active === idx ? 700 : 500, color: active === idx ? "#D94F0A" : "#5A5650", lineHeight: 1.3 }}>
                {m.title}
              </span>
            </button>
          ))}
        </div>

        {isAdmin && (
          <div style={{ padding: "12px 16px", borderTop: "1px solid #F5F2EE" }}>
            <button onClick={openEditor} style={{
              width: "100%", padding: "8px", borderRadius: 8,
              border: "1px solid #E5E1D8", background: "#F9F7F4",
              fontSize: 12, fontWeight: 600, color: "#9C978D",
              cursor: "pointer", fontFamily: "inherit",
            }}>
              ✏️ Edit playbook
            </button>
          </div>
        )}
      </div>

      {/* ── Content ── */}
      <div style={{ flex: 1, overflowY: "auto", padding: "40px 56px 80px", maxWidth: 800 }}>
        {mod ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
              <div style={{
                width: 40, height: 40, borderRadius: 10,
                background: "rgba(217,79,10,0.1)", display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: 18, flexShrink: 0,
              }}>{mod.emoji}</div>
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: "#1A1916" }}>{mod.title}</h1>
            </div>

            {/* Live G2 panel — only on the Competitive Landscape module */}
            {mod.title.toLowerCase().includes("competitive") && (
              <G2Panel token={INTERNAL_TOKEN} />
            )}

            <ModuleContent lines={mod.lines} />
          </>
        ) : (
          <div style={{ color: "#9C978D", fontSize: 13 }}>Select a module from the sidebar.</div>
        )}

        {/* Module nav footer */}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 48, paddingTop: 24, borderTop: "1px solid #E5E1D8" }}>
          <button
            onClick={() => setActive(a => Math.max(0, a - 1))}
            disabled={active === 0}
            style={{
              padding: "8px 18px", borderRadius: 8, border: "1px solid #E5E1D8",
              background: "#fff", color: active === 0 ? "#C0BAB0" : "#5A5650",
              fontSize: 12, fontWeight: 600, cursor: active === 0 ? "default" : "pointer",
              fontFamily: "inherit",
            }}
          >← Previous</button>
          <span style={{ fontSize: 12, color: "#9C978D", alignSelf: "center" }}>
            {active + 1} / {modules.length}
          </span>
          <button
            onClick={() => setActive(a => Math.min(modules.length - 1, a + 1))}
            disabled={active === modules.length - 1}
            style={{
              padding: "8px 18px", borderRadius: 8, border: "1px solid #E5E1D8",
              background: active === modules.length - 1 ? "#fff" : "#1A1916",
              color: active === modules.length - 1 ? "#C0BAB0" : "#fff",
              fontSize: 12, fontWeight: 600,
              cursor: active === modules.length - 1 ? "default" : "pointer",
              fontFamily: "inherit",
            }}
          >Next →</button>
        </div>
      </div>
    </div>
  );
}
