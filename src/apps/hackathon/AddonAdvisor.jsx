import { useState } from "react";
import { getUserName } from "../../auth";
import { PLUGINS, NLPS } from "./nlpData";

// ── Design tokens ─────────────────────────────────────────────────────────────
const C = {
  bg:        "#F4F2EE",
  white:     "#FFFFFF",
  input:     "#FAFAF8",
  border:    "#E5E1D8",
  borderSub: "#F0EDE8",
  text:      "#18160F",
  text2:     "#5A5650",
  muted:     "#9C978D",
  orange:    "#D94F0A",
  orangeBg:  "#FEF3EE",
  orangeBdr: "#F5C9B3",
  green:     "#059669",
  greenBg:   "#F0FDF4",
};

const TYPE_COLORS = {
  web:                { bg: "#EFF6FF", color: "#1D4ED8", border: "#BFDBFE" },
  mobile:             { bg: "#F0FDF4", color: "#059669", border: "#BBF7D0" },
  "mobile web":       { bg: "#FDF4FF", color: "#7C3AED", border: "#E9D5FF" },
  salesforce:         { bg: "#FFF7ED", color: "#C2410C", border: "#FED7AA" },
  "windows advanced": { bg: "#F0F9FF", color: "#0284C7", border: "#BAE6FD" },
  "data generator":   { bg: "#FEFCE8", color: "#A16207", border: "#FEF08A" },
  ios:                { bg: "#F5F3FF", color: "#6D28D9", border: "#DDD6FE" },
};

const APP_TYPE_LABEL = {
  WEB_APPLICATION:  "web",
  ANDROID_NATIVE:   "mobile",
  iOS_NATIVE:       "ios",
  MOBILE_WEB:       "mobile web",
  SALESFORCE:       "salesforce",
  WINDOWS_NATIVE:   "windows advanced",
  DATA_GENERATOR:   "data generator",
};

const SPIN_CSS = `@keyframes advisor-spin{to{transform:rotate(360deg)}}`;

function Spinner() {
  return (
    <>
      <style>{SPIN_CSS}</style>
      <div style={{
        width: 18, height: 18,
        border: `2.5px solid ${C.border}`,
        borderTopColor: C.orange,
        borderRadius: "50%",
        animation: "advisor-spin .75s linear infinite",
        flexShrink: 0,
      }} />
    </>
  );
}

function GrammarText({ grammar }) {
  const parts = grammar.split(/\b(test-data[\w-]*|variable|element|percent)\b/gi);
  return (
    <span style={{ fontSize: 14, color: C.text, lineHeight: 1.6 }}>
      {parts.map((p, i) =>
        /^(test-data[\w-]*|variable|element|percent)$/i.test(p) ? (
          <span key={i} style={{
            background: C.orangeBg, color: C.orange, borderRadius: 4,
            padding: "1px 5px", fontSize: 12, fontWeight: 600,
            border: `1px solid ${C.orangeBdr}`, fontFamily: "monospace",
          }}>{p}</span>
        ) : <span key={i}>{p}</span>
      )}
    </span>
  );
}

function TypeBadge({ appType }) {
  const key = APP_TYPE_LABEL[appType] || appType.toLowerCase();
  const s   = TYPE_COLORS[key] || { bg: C.bg, color: C.muted, border: C.border };
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, letterSpacing: "0.06em",
      textTransform: "uppercase", padding: "2px 7px", borderRadius: 4,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
    }}>{key}</span>
  );
}

function RecCard({ rec }) {
  const [open, setOpen] = useState(false);
  const { nlp, plugin } = rec;
  if (!nlp) return null;
  return (
    <div style={{
      background: C.white, border: `1px solid ${C.border}`,
      borderRadius: 10, overflow: "hidden",
    }}>
      <div style={{ padding: "14px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
        {/* Grammar + action type */}
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
          <span style={{
            fontSize: 10, fontWeight: 700,
            color: nlp.step_action_type === "VERIFY" ? C.green : C.orange,
            background: nlp.step_action_type === "VERIFY" ? C.greenBg : C.orangeBg,
            border: `1px solid ${nlp.step_action_type === "VERIFY" ? "#BBF7D0" : C.orangeBdr}`,
            borderRadius: 4, padding: "2px 6px", whiteSpace: "nowrap", flexShrink: 0, marginTop: 2,
          }}>{nlp.step_action_type}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <GrammarText grammar={nlp.grammar} />
          </div>
        </div>

        {/* Plugin + app type */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <TypeBadge appType={nlp.application_type} />
          {plugin && (
            <span style={{ fontSize: 12, color: C.muted }}>
              from <span style={{ color: C.text2, fontWeight: 600 }}>{plugin.title}</span>
            </span>
          )}
        </div>

        {/* Reason */}
        <div style={{
          fontSize: 13, color: C.text2, lineHeight: 1.55,
          background: C.input, borderRadius: 6, padding: "8px 12px",
          border: `1px solid ${C.borderSub}`,
        }}>
          <span style={{ fontWeight: 700, color: C.orange }}>Why: </span>
          {rec.reason}
        </div>

        {/* Usage example */}
        {rec.usage_example && (
          <div>
            <button
              onClick={() => setOpen(o => !o)}
              style={{
                background: "none", border: "none", cursor: "pointer",
                fontSize: 12, color: C.orange, fontWeight: 600,
                padding: 0, fontFamily: "inherit",
                display: "flex", alignItems: "center", gap: 4,
              }}
            >
              {open ? "▲ Hide" : "▼ Show"} usage example
            </button>
            {open && (
              <div style={{
                marginTop: 8, fontSize: 13, color: C.text2, lineHeight: 1.55,
                background: C.input, borderRadius: 6, padding: "8px 12px",
                border: `1px solid ${C.borderSub}`, fontFamily: "monospace",
                whiteSpace: "pre-wrap",
              }}>
                {rec.usage_example}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Stop words to ignore when keyword-scoring ─────────────────────────────────
const STOP_WORDS = new Set([
  "that","this","with","from","have","want","will","then","when","they","into",
  "your","test","want","need","like","some","make","also","just","more","very",
  "which","about","after","before","should","would","could","there","their",
  "using","use","the","and","for","not","but","are","was","were","been",
]);

// ── Pre-filter: keyword-score all NLPs, return top N ─────────────────────────
function preFilterNlps(scenario, maxResults = 30) {
  const keywords = scenario
    .toLowerCase()
    .split(/\W+/)
    .filter(w => w.length > 3 && !STOP_WORDS.has(w));

  if (keywords.length === 0) return NLPS.slice(0, maxResults);

  const scored = NLPS.map(nlp => {
    const haystack = [
      nlp.grammar,
      nlp.enriched_description,
      nlp.description,
      nlp.implementation_details,
    ].filter(Boolean).join(" ").toLowerCase();

    const score = keywords.reduce((acc, kw) => {
      const matches = haystack.match(new RegExp(kw, "g"));
      return acc + (matches ? matches.length : 0);
    }, 0);

    return { nlp, score };
  });

  return scored
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults)
    .map(({ nlp }) => nlp);
}

// ── Build compact catalog string for the pre-filtered NLPs ───────────────────
function buildCatalog(filteredNlps) {
  // Group by plugin
  const byPlugin = {};
  filteredNlps.forEach(n => {
    if (!byPlugin[n.plugin_id]) byPlugin[n.plugin_id] = [];
    byPlugin[n.plugin_id].push(n);
  });

  return Object.entries(byPlugin).map(([pid, nlps]) => {
    const plugin = PLUGINS.find(p => p.id === parseInt(pid, 10));
    const pluginHeader = plugin
      ? `### ${plugin.title}\n${plugin.description}`
      : `### Plugin ${pid}`;

    const nlpLines = nlps.map(n => {
      const typeLabel = APP_TYPE_LABEL[n.application_type] || n.application_type;
      const desc = n.enriched_description || n.description || "";
      const impl = n.implementation_details ? `\n      How: ${n.implementation_details.slice(0, 200)}` : "";
      const limits = n.limitations ? `\n      Limits: ${n.limitations.slice(0, 120)}` : "";
      return `  [id:${n.id}] (${n.step_action_type}, ${typeLabel}) ${n.grammar}\n      ${desc}${impl}${limits}`;
    }).join("\n");

    return `${pluginHeader}\n${nlpLines}`;
  }).join("\n\n");
}

// ── Main component ────────────────────────────────────────────────────────────
export default function AddonAdvisor() {
  const userName             = getUserName();
  const [scenario, setScenario] = useState("");
  const [loading,  setLoading]  = useState(false);
  const [recs,     setRecs]     = useState(null);
  const [matched,  setMatched]  = useState(0);
  const [error,    setError]    = useState("");

  async function handleSubmit() {
    if (!scenario.trim() || loading) return;
    setLoading(true);
    setError("");
    setRecs(null);

    try {
      // Step 1: client-side keyword pre-filter (keeps Claude prompt small)
      const filteredNlps = preFilterNlps(scenario.trim(), 30);
      setMatched(filteredNlps.length);

      const catalog = buildCatalog(filteredNlps);
      const data = await fetch("/api/claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: `You are a Testsigma NLP Advisor. Given a testing scenario, recommend the most relevant NLP actions from the pre-filtered catalog below.
Return ONLY a raw JSON array — no markdown, no code fences, no explanation.

Format: [{"nlp_id": <number>, "reason": "<why this NLP addresses the scenario>", "usage_example": "<concrete example with real param values>"}]

Pre-filtered NLP Catalog (${filteredNlps.length} candidates):
${catalog}`,
          user: `Testing scenario: ${scenario.trim()}\n\nReturn the top 5 most relevant NLPs as a JSON array.`,
          max_tokens: 1200,
        }),
      }).then(r => r.json());

      const text  = (data.content?.[0]?.text || "").trim();
      const match = text.match(/\[[\s\S]*\]/);
      const parsed = JSON.parse(match ? match[0] : "[]");

      const resolved = parsed
        .map(rec => {
          const nlp    = NLPS.find(n => n.id === rec.nlp_id);
          const plugin = nlp ? PLUGINS.find(p => p.id === nlp.plugin_id) : null;
          return { ...rec, nlp, plugin };
        })
        .filter(r => r.nlp);

      setRecs(resolved);

      fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tab: "AddonAdvisor",
          row: { Timestamp: new Date().toISOString(), User: userName || "Unknown", Input: scenario.slice(0, 120) },
        }),
      }).catch(() => {});

    } catch {
      setError("Failed to get recommendations. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "'Plus Jakarta Sans', sans-serif", color: C.text }}>
      <div style={{ maxWidth: 820, margin: "0 auto", padding: "40px 20px 60px" }}>

        {/* Header */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "1.4px", textTransform: "uppercase", color: C.orange, marginBottom: 8 }}>
            NLP Discovery
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 6px", letterSpacing: "-0.5px", color: C.text }}>
            Addon Advisor
          </h1>
          <p style={{ fontSize: 14, color: C.muted, margin: 0, lineHeight: 1.6 }}>
            Describe what you want to test — get matched NLP actions from published addons, ranked by relevance.
          </p>
        </div>

        {/* Input card */}
        <div style={{
          background: C.white, border: `1px solid ${C.border}`,
          borderRadius: 10, padding: "18px 20px", marginBottom: 20,
        }}>
          <label style={{
            display: "block", fontSize: 11, fontWeight: 700,
            letterSpacing: "0.5px", textTransform: "uppercase",
            color: C.muted, marginBottom: 8,
          }}>
            Testing Scenario
          </label>
          <textarea
            value={scenario}
            onChange={e => setScenario(e.target.value)}
            placeholder="e.g. I want to verify all links on the homepage work, fill a registration form with random test data, then upload a profile photo."
            rows={4}
            style={{
              width: "100%", resize: "vertical",
              padding: "10px 13px", background: C.input,
              border: `1.5px solid ${C.border}`, borderRadius: 8,
              fontFamily: "inherit", fontSize: 14, color: C.text,
              outline: "none", boxSizing: "border-box", lineHeight: 1.6,
            }}
            onFocus={e => { e.target.style.borderColor = C.orange; }}
            onBlur={e => { e.target.style.borderColor = C.border; }}
            onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") handleSubmit(); }}
          />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
            <span style={{ fontSize: 12, color: C.muted }}>⌘↵ to submit</span>
            <button
              onClick={handleSubmit}
              disabled={loading || !scenario.trim()}
              style={{
                padding: "10px 22px",
                background: (loading || !scenario.trim()) ? C.border : C.orange,
                border: "none", borderRadius: 8,
                color: (loading || !scenario.trim()) ? C.muted : "#fff",
                fontSize: 14, fontWeight: 700,
                cursor: (loading || !scenario.trim()) ? "not-allowed" : "pointer",
                fontFamily: "inherit", transition: "background .15s",
              }}
            >
              {loading ? "Analyzing…" : "Find NLPs →"}
            </button>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <Spinner />
            <span style={{ fontSize: 13, color: C.muted }}>
              {matched > 0
                ? `Scanning ${matched} candidate NLPs with Claude…`
                : "Analyzing your scenario and matching NLPs…"}
            </span>
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{
            background: "#FEF2F2", border: "1px solid #FECACA",
            borderRadius: 8, padding: "12px 16px", marginBottom: 16, fontSize: 13, color: "#DC2626",
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Results */}
        {!loading && recs && (
          <div>
            <div style={{ marginBottom: 14 }}>
              <span style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>
                {recs.length === 0
                  ? "No matching NLPs found — try describing the scenario differently."
                  : `${recs.length} NLP${recs.length !== 1 ? "s" : ""} matched`}
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {recs.map((rec, i) => <RecCard key={i} rec={rec} />)}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!loading && !recs && !error && (
          <div style={{ textAlign: "center", padding: "60px 20px", color: C.muted, fontSize: 14 }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>🎯</div>
            <div style={{ fontWeight: 600, marginBottom: 6, color: C.text2 }}>Describe your test scenario above</div>
            <div>Claude will match the most relevant NLP actions from 40 published addons.</div>
          </div>
        )}

      </div>
    </div>
  );
}
