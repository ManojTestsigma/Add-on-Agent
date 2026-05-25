import { useState, useEffect, useRef, useCallback } from "react";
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

const APP_TYPES = [
  { value: "",                        label: "All Types" },
  { value: "WEB_APPLICATION",         label: "Web" },
  { value: "ANDROID_NATIVE",          label: "Mobile (Android)" },
  { value: "iOS_NATIVE",              label: "Mobile (iOS)" },
  { value: "MOBILE_WEB_APPLICATION",  label: "Mobile Web" },
  { value: "Salesforce",              label: "Salesforce" },
  { value: "WINDOWS",                 label: "Windows" },
  { value: "WINDOWS_ADVANCED",        label: "Windows Advanced" },
  { value: "REST",                    label: "REST" },
];

const TYPE_COLORS = {
  web:                { bg: "#EFF6FF", color: "#1D4ED8", border: "#BFDBFE" },
  "mobile (android)": { bg: "#F0FDF4", color: "#059669", border: "#BBF7D0" },
  "mobile (ios)":     { bg: "#F5F3FF", color: "#6D28D9", border: "#DDD6FE" },
  "mobile web":       { bg: "#FDF4FF", color: "#7C3AED", border: "#E9D5FF" },
  salesforce:         { bg: "#FFF7ED", color: "#C2410C", border: "#FED7AA" },
  windows:            { bg: "#F0F9FF", color: "#0284C7", border: "#BAE6FD" },
  "windows advanced": { bg: "#E0F2FE", color: "#0369A1", border: "#7DD3FC" },
  rest:               { bg: "#FEFCE8", color: "#A16207", border: "#FEF08A" },
};

const APP_TYPE_LABEL = {
  WEB_APPLICATION:        "web",
  ANDROID_NATIVE:         "mobile (android)",
  iOS_NATIVE:             "mobile (ios)",
  MOBILE_WEB_APPLICATION: "mobile web",
  MOBILE_WEB:             "mobile web",
  Salesforce:             "salesforce",
  SALESFORCE:             "salesforce",
  WINDOWS:                "windows",
  WINDOWS_NATIVE:         "windows",
  WINDOWS_ADVANCED:       "windows advanced",
  WINDOWS_UFT:            "windows advanced",
  REST:                   "rest",
  DATA_GENERATOR:         "rest",
};

// ── Shared: Spinner ───────────────────────────────────────────────────────────
const SPIN_CSS = `@keyframes nlp-spin{to{transform:rotate(360deg)}}`;
function Spinner() {
  return (
    <>
      <style>{SPIN_CSS}</style>
      <div style={{
        width: 18, height: 18,
        border: `2.5px solid ${C.border}`,
        borderTopColor: C.orange,
        borderRadius: "50%",
        animation: "nlp-spin .75s linear infinite",
        flexShrink: 0,
      }} />
    </>
  );
}

// ── Shared: GrammarText ───────────────────────────────────────────────────────
function GrammarText({ grammar, query }) {
  const parts = grammar.split(/\b(test-data[\w-]*|variable|element|percent)\b/gi);
  return (
    <span style={{ fontSize: 14, color: C.text, lineHeight: 1.6, fontFamily: "inherit" }}>
      {parts.map((p, i) => {
        const isParam = /^(test-data[\w-]*|variable|element|percent)$/i.test(p);
        if (isParam) return (
          <span key={i} style={{
            background: C.orangeBg, color: C.orange, borderRadius: 4,
            padding: "1px 5px", fontSize: 12, fontWeight: 600,
            border: `1px solid ${C.orangeBdr}`, fontFamily: "monospace",
          }}>{p}</span>
        );
        if (query && p.toLowerCase().includes(query.toLowerCase())) return (
          <mark key={i} style={{ background: "#FEF9C3", color: C.text, borderRadius: 2 }}>{p}</mark>
        );
        return <span key={i}>{p}</span>;
      })}
    </span>
  );
}

// ── Shared: TypeBadge ─────────────────────────────────────────────────────────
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

// ── Shared: Stars ─────────────────────────────────────────────────────────────
function Stars({ rating }) {
  const full = Math.floor(rating);
  const frac = rating - full;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
      {[1,2,3,4,5].map(i => (
        <span key={i} style={{
          fontSize: 13,
          color: i <= full ? "#F59E0B" : (i === full + 1 && frac >= 0.5) ? "#F59E0B" : C.border,
        }}>★</span>
      ))}
      <span style={{ fontSize: 11, color: C.muted, marginLeft: 4 }}>{rating.toFixed(1)}</span>
    </span>
  );
}

// ── Shared: Markdown renderer (for Chat tab) ──────────────────────────────────
const BLINK_CSS = `@keyframes chat-blink{0%,100%{opacity:1}50%{opacity:0}}`;
function Cursor() {
  return (
    <>
      <style>{BLINK_CSS}</style>
      <span style={{ animation: "chat-blink 1s step-end infinite", marginLeft: 1 }}>▌</span>
    </>
  );
}

function Inline({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**"))
          return <strong key={i} style={{ fontWeight: 700 }}>{p.slice(2, -2)}</strong>;
        if (p.startsWith("*") && p.endsWith("*"))
          return <em key={i}>{p.slice(1, -1)}</em>;
        if (p.startsWith("`") && p.endsWith("`"))
          return (
            <code key={i} style={{
              background: C.orangeBg, color: C.orange,
              border: `1px solid ${C.orangeBdr}`,
              borderRadius: 4, padding: "1px 5px",
              fontSize: 12, fontFamily: "monospace",
            }}>{p.slice(1, -1)}</code>
          );
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

function Markdown({ text }) {
  const lines = text.split("\n");
  const blocks = [];
  let listItems = [];
  let key = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={key++} style={{ margin: "6px 0", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 3 }}>
        {listItems.map((item, i) => (
          <li key={i} style={{ fontSize: 14, lineHeight: 1.6, color: C.text }}><Inline text={item} /></li>
        ))}
      </ul>
    );
    listItems = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^---+$/.test(line.trim())) {
      flushList();
      blocks.push(<hr key={key++} style={{ border: "none", borderTop: `1px solid ${C.border}`, margin: "10px 0" }} />);
      continue;
    }
    const h3 = line.match(/^### (.+)/), h2 = line.match(/^## (.+)/), h1 = line.match(/^# (.+)/);
    if (h1 || h2 || h3) {
      flushList();
      blocks.push(
        <div key={key++} style={{ fontSize: h1 ? 16 : h2 ? 15 : 14, fontWeight: 700, color: C.text, margin: "10px 0 4px" }}>
          <Inline text={(h1 || h2 || h3)[1]} />
        </div>
      );
      continue;
    }
    if (line.startsWith("> ")) {
      flushList();
      blocks.push(
        <div key={key++} style={{
          borderLeft: `3px solid ${C.orange}`, margin: "6px 0",
          background: C.orangeBg, borderRadius: "0 6px 6px 0", padding: "7px 10px",
        }}>
          <span style={{ fontSize: 13, color: C.text, lineHeight: 1.6 }}><Inline text={line.slice(2)} /></span>
        </div>
      );
      continue;
    }
    const bullet = line.match(/^[-*] (.+)/);
    if (bullet) { listItems.push(bullet[1]); continue; }
    const numbered = line.match(/^\d+\. (.+)/);
    if (numbered) { listItems.push(numbered[1]); continue; }
    if (line.trim() === "") {
      flushList();
      if (blocks.length > 0) blocks.push(<div key={key++} style={{ height: 6 }} />);
      continue;
    }
    flushList();
    blocks.push(
      <div key={key++} style={{ fontSize: 14, lineHeight: 1.65, color: C.text }}>
        <Inline text={line} />
      </div>
    );
  }
  flushList();
  return <>{blocks}</>;
}

function Bubble({ msg }) {
  const isUser = msg.role === "user";
  return (
    <div style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start", marginBottom: 10 }}>
      {!isUser && (
        <div style={{
          width: 28, height: 28, borderRadius: "50%",
          background: C.orangeBg, border: `1px solid ${C.orangeBdr}`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 13, flexShrink: 0, marginRight: 8, alignSelf: "flex-end",
        }}>🤖</div>
      )}
      <div style={{
        maxWidth: "78%",
        background: isUser ? C.orange : C.white,
        color: isUser ? "#fff" : C.text,
        border: isUser ? "none" : `1px solid ${C.border}`,
        borderRadius: isUser ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
        padding: "10px 14px", fontSize: 14, lineHeight: 1.65, wordBreak: "break-word",
      }}>
        {isUser
          ? <span style={{ whiteSpace: "pre-wrap" }}>{msg.content}</span>
          : <Markdown text={msg.content} />
        }
        {msg.streaming && <Cursor />}
      </div>
    </div>
  );
}

// ── Client-side search ────────────────────────────────────────────────────────
function runClientSearch(query, appType) {
  const q = query.trim().toLowerCase();
  let nlps = NLPS;
  if (appType) nlps = nlps.filter(n => n.application_type === appType);
  const pluginIdsFromNlps = new Set(
    q ? nlps.filter(n => n.grammar.toLowerCase().includes(q)).map(n => n.plugin_id)
      : nlps.map(n => n.plugin_id)
  );
  const pluginIdsFromTitle = new Set(
    q ? PLUGINS.filter(p => p.title.toLowerCase().includes(q) || (p.description || "").toLowerCase().includes(q)).map(p => p.id)
      : PLUGINS.map(p => p.id)
  );
  const allIds = new Set([...pluginIdsFromNlps, ...pluginIdsFromTitle]);
  const results = [];
  for (const pid of allIds) {
    const plugin = PLUGINS.find(p => p.id === pid);
    if (!plugin) continue;
    let matchingNlps = NLPS.filter(n => n.plugin_id === pid);
    if (appType) matchingNlps = matchingNlps.filter(n => n.application_type === appType);
    if (q) matchingNlps = matchingNlps.filter(n => n.grammar.toLowerCase().includes(q));
    results.push({ plugin, nlps: matchingNlps });
  }
  results.sort((a, b) => b.plugin.rating - a.plugin.rating);
  return results;
}

// ── Search tab: NLP row ───────────────────────────────────────────────────────
function NLPRow({ nlp, query, onChatWith }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ border: `1px solid ${C.borderSub}`, borderRadius: 6, overflow: "hidden", background: C.input }}>
      <div onClick={() => setOpen(o => !o)} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px", cursor: "pointer" }}>
        <span style={{
          fontSize: 10, fontWeight: 700,
          color: nlp.step_action_type === "VERIFY" ? C.green : C.orange,
          background: nlp.step_action_type === "VERIFY" ? C.greenBg : C.orangeBg,
          border: `1px solid ${nlp.step_action_type === "VERIFY" ? "#BBF7D0" : C.orangeBdr}`,
          borderRadius: 4, padding: "2px 6px", whiteSpace: "nowrap", flexShrink: 0, marginTop: 1,
        }}>{nlp.step_action_type}</span>
        <div style={{ flex: 1, minWidth: 0 }}><GrammarText grammar={nlp.grammar} query={query} /></div>
        <TypeBadge appType={nlp.application_type} />
        {onChatWith && (
          <button
            onClick={e => { e.stopPropagation(); onChatWith(); }}
            title="Chat about this NLP"
            style={{
              flexShrink: 0, padding: "2px 7px", borderRadius: 5, fontSize: 11, fontWeight: 700,
              background: C.orangeBg, color: C.orange, border: `1px solid ${C.orangeBdr}`,
              cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
            }}
          >💬</button>
        )}
        <span style={{ fontSize: 12, color: C.muted, flexShrink: 0, marginTop: 2 }}>{open ? "▲" : "▼"}</span>
      </div>
      {open && (
        <div style={{ borderTop: `1px solid ${C.borderSub}`, padding: "10px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
          {nlp.description && <div style={{ fontSize: 13, color: C.text2, lineHeight: 1.55 }}>{nlp.description}</div>}
          <div style={{ fontSize: 11, color: C.muted, fontFamily: "monospace", wordBreak: "break-all" }}>{nlp.fully_qualified_name}</div>
          {nlp.parameters?.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {nlp.parameters.map((p, i) => {
                const [kind, name] = Object.entries(p)[0];
                return (
                  <span key={i} style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 4, background: C.bg, border: `1px solid ${C.border}`, color: C.text2 }}>
                    <span style={{ color: C.muted }}>{kind}:</span> {name}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PluginCard({ plugin, nlps, query, onChatWith }) {
  const [expanded, setExpanded] = useState(true);
  return (
    <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
      <div onClick={() => setExpanded(e => !e)} style={{
        display: "flex", alignItems: "center", gap: 12, padding: "14px 18px", cursor: "pointer",
        borderBottom: expanded ? `1px solid ${C.border}` : "none",
      }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: C.text }}>{plugin.title}</span>
            {plugin.staff_picked && (
              <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 4, background: C.orangeBg, color: C.orange, border: `1px solid ${C.orangeBdr}` }}>★ Staff Pick</span>
            )}
            <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 4, background: C.greenBg, color: C.green, border: "1px solid #BBF7D0" }}>{plugin.status}</span>
          </div>
          <div style={{ fontSize: 12, color: C.text2, lineHeight: 1.5 }}>{plugin.description}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, flexShrink: 0 }}>
          <Stars rating={plugin.rating} />
          <span style={{ fontSize: 11, color: C.muted }}>v{plugin.latest_version_name}</span>
        </div>
        <span style={{ fontSize: 12, color: C.muted, flexShrink: 0 }}>{expanded ? "▲" : "▼"}</span>
      </div>
      {expanded && (
        <div style={{ padding: "12px 18px" }}>
          {nlps.length === 0
            ? <div style={{ fontSize: 13, color: C.muted, textAlign: "center", padding: "16px 0" }}>No NLPs matched.</div>
            : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>
                  {nlps.length} NLP{nlps.length !== 1 ? "s" : ""} matched
                </div>
                {nlps.map(nlp => (
                  <NLPRow key={nlp.id} nlp={nlp} query={query}
                    onChatWith={onChatWith ? () => onChatWith(plugin.id, new Set([nlp.id])) : null}
                  />
                ))}
              </div>
            )
          }
          {/* Plugin-level chat button */}
          <div style={{ marginTop: 12, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 11, color: C.muted }}>by {plugin.author_email}</span>
            {onChatWith && (
              <button
                onClick={e => { e.stopPropagation(); onChatWith(plugin.id, nlps.length > 0 ? new Set(nlps.map(n => n.id)) : null); }}
                style={{
                  display: "flex", alignItems: "center", gap: 5,
                  padding: "6px 12px", borderRadius: 6, fontSize: 12, fontWeight: 700,
                  background: C.orangeBg, color: C.orange,
                  border: `1px solid ${C.orangeBdr}`, cursor: "pointer", fontFamily: "inherit",
                }}
              >
                💬 Chat with this addon →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Advisor tab: RecCard ──────────────────────────────────────────────────────
function RecCard({ rec }) {
  const [open, setOpen] = useState(false);
  const { nlp, plugin } = rec;
  if (!nlp) return null;
  return (
    <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
      <div style={{ padding: "14px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
          <span style={{
            fontSize: 10, fontWeight: 700,
            color: nlp.step_action_type === "VERIFY" ? C.green : C.orange,
            background: nlp.step_action_type === "VERIFY" ? C.greenBg : C.orangeBg,
            border: `1px solid ${nlp.step_action_type === "VERIFY" ? "#BBF7D0" : C.orangeBdr}`,
            borderRadius: 4, padding: "2px 6px", whiteSpace: "nowrap", flexShrink: 0, marginTop: 2,
          }}>{nlp.step_action_type}</span>
          <div style={{ flex: 1, minWidth: 0 }}><GrammarText grammar={nlp.grammar} /></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <TypeBadge appType={nlp.application_type} />
          {plugin && <span style={{ fontSize: 12, color: C.muted }}>from <span style={{ color: C.text2, fontWeight: 600 }}>{plugin.title}</span></span>}
        </div>
        <div style={{ fontSize: 13, color: C.text2, lineHeight: 1.55, background: C.input, borderRadius: 6, padding: "8px 12px", border: `1px solid ${C.borderSub}` }}>
          <span style={{ fontWeight: 700, color: C.orange }}>Why: </span>{rec.reason}
        </div>
        {rec.usage_example && (
          <div>
            <button onClick={() => setOpen(o => !o)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: C.orange, fontWeight: 600, padding: 0, fontFamily: "inherit", display: "flex", alignItems: "center", gap: 4 }}>
              {open ? "▲ Hide" : "▼ Show"} usage example
            </button>
            {open && (
              <div style={{ marginTop: 8, fontSize: 13, color: C.text2, lineHeight: 1.55, background: C.input, borderRadius: 6, padding: "8px 12px", border: `1px solid ${C.borderSub}`, fontFamily: "monospace", whiteSpace: "pre-wrap" }}>
                {rec.usage_example}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const STOP_WORDS = new Set([
  "that","this","with","from","have","want","will","then","when","they","into",
  "your","test","need","like","some","make","also","just","more","very","which",
  "about","after","before","should","would","could","there","their","using","use",
  "the","and","for","not","but","are","was","were","been",
]);

function preFilterNlps(scenario, maxResults = 30) {
  const keywords = scenario.toLowerCase().split(/\W+/).filter(w => w.length > 3 && !STOP_WORDS.has(w));
  if (keywords.length === 0) return NLPS.slice(0, maxResults);
  const scored = NLPS.map(nlp => {
    const haystack = [nlp.grammar, nlp.enriched_description, nlp.description, nlp.implementation_details].filter(Boolean).join(" ").toLowerCase();
    const score = keywords.reduce((acc, kw) => { const m = haystack.match(new RegExp(kw, "g")); return acc + (m ? m.length : 0); }, 0);
    return { nlp, score };
  });
  return scored.filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).slice(0, maxResults).map(({ nlp }) => nlp);
}

function buildCatalog(filteredNlps) {
  const byPlugin = {};
  filteredNlps.forEach(n => { if (!byPlugin[n.plugin_id]) byPlugin[n.plugin_id] = []; byPlugin[n.plugin_id].push(n); });
  return Object.entries(byPlugin).map(([pid, nlps]) => {
    const plugin = PLUGINS.find(p => p.id === parseInt(pid, 10));
    const header = plugin ? `### ${plugin.title}\n${plugin.description}` : `### Plugin ${pid}`;
    const lines  = nlps.map(n => {
      const typeLabel = APP_TYPE_LABEL[n.application_type] || n.application_type;
      const desc = n.enriched_description || n.description || "";
      const impl = n.implementation_details ? `\n      How: ${n.implementation_details.slice(0, 200)}` : "";
      const lims = n.limitations ? `\n      Limits: ${n.limitations.slice(0, 120)}` : "";
      return `  [id:${n.id}] (${n.step_action_type}, ${typeLabel}) ${n.grammar}\n      ${desc}${impl}${lims}`;
    }).join("\n");
    return `${header}\n${lines}`;
  }).join("\n\n");
}

// ── Chat tab: NLP multi-select ────────────────────────────────────────────────
function NlpSelector({ pluginNlps, selectedIds, onChange }) {
  const [open,   setOpen]   = useState(false);
  const [search, setSearch] = useState("");
  const panelRef            = useRef(null);

  useEffect(() => {
    function handleClick(e) { if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false); }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const allSelected = selectedIds === null || selectedIds.size === pluginNlps.length;
  const filtered    = search ? pluginNlps.filter(n => n.grammar.toLowerCase().includes(search.toLowerCase())) : pluginNlps;

  function toggle(id) {
    const base = selectedIds === null ? new Set(pluginNlps.map(n => n.id)) : new Set(selectedIds);
    if (base.has(id)) base.delete(id); else base.add(id);
    onChange(base.size === pluginNlps.length ? null : base);
  }

  const label = allSelected ? `All ${pluginNlps.length} NLPs` : `${selectedIds.size} of ${pluginNlps.length} NLPs selected`;

  return (
    <div ref={panelRef} style={{ position: "relative", marginTop: 10 }}>
      <button type="button" onClick={() => setOpen(o => !o)} style={{
        width: "100%", padding: "9px 13px",
        background: C.input, border: `1.5px solid ${allSelected ? C.border : C.orange}`,
        borderRadius: 8, fontFamily: "inherit", fontSize: 13,
        color: allSelected ? C.muted : C.orange, cursor: "pointer", textAlign: "left",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <span><span style={{ fontWeight: 600 }}>Filter NLPs: </span>{label}</span>
        <span style={{ color: C.muted, fontSize: 11 }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, zIndex: 100,
          background: C.white, border: `1px solid ${C.border}`,
          borderRadius: 8, boxShadow: "0 4px 16px rgba(0,0,0,0.10)", maxHeight: 320, display: "flex", flexDirection: "column",
        }}>
          <div style={{ padding: "10px 12px", borderBottom: `1px solid ${C.borderSub}` }}>
            <input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search NLPs…"
              style={{ width: "100%", padding: "7px 10px", background: C.input, border: `1px solid ${C.border}`, borderRadius: 6, fontFamily: "inherit", fontSize: 13, color: C.text, outline: "none", boxSizing: "border-box" }}
              onFocus={e => { e.target.style.borderColor = C.orange; }}
              onBlur={e => { e.target.style.borderColor = C.border; }}
            />
            <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
              <button type="button" onClick={() => { setSearch(""); onChange(null); }} style={{ fontSize: 11, color: C.orange, background: "none", border: "none", cursor: "pointer", padding: 0, fontFamily: "inherit" }}>Select all</button>
              <button type="button" onClick={() => onChange(new Set())} style={{ fontSize: 11, color: C.muted, background: "none", border: "none", cursor: "pointer", padding: 0, fontFamily: "inherit" }}>Clear all</button>
            </div>
          </div>
          <div style={{ overflowY: "auto", flex: 1 }}>
            {filtered.length === 0
              ? <div style={{ padding: "16px 12px", fontSize: 13, color: C.muted, textAlign: "center" }}>No NLPs match</div>
              : filtered.map(n => {
                const checked = selectedIds === null || selectedIds.has(n.id);
                return (
                  <div key={n.id} onMouseDown={() => toggle(n.id)} style={{
                    display: "flex", alignItems: "flex-start", gap: 10, padding: "9px 12px", cursor: "pointer",
                    borderBottom: `1px solid ${C.borderSub}`, background: checked ? "#FEF9F6" : C.white,
                  }}>
                    <div style={{ width: 15, height: 15, borderRadius: 3, flexShrink: 0, marginTop: 2, border: `2px solid ${checked ? C.orange : C.border}`, background: checked ? C.orange : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {checked && <span style={{ color: "#fff", fontSize: 9, lineHeight: 1 }}>✓</span>}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, color: C.text, lineHeight: 1.4 }}>{n.grammar}</div>
                      <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                        <span style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: n.step_action_type === "VERIFY" ? "#059669" : C.orange, marginRight: 5 }}>{n.step_action_type}</span>
                        {n.application_type}
                      </div>
                    </div>
                  </div>
                );
              })
            }
          </div>
        </div>
      )}
    </div>
  );
}

// ── Tab: Search ───────────────────────────────────────────────────────────────
function SearchTab({ userName, onChatWith }) {
  const [query,    setQuery]    = useState("");
  const [type,     setType]     = useState("");
  const [results,  setResults]  = useState([]);
  const [searched, setSearched] = useState(false);
  const debounceRef = useRef(null);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const res = runClientSearch(query, type);
      setResults(res);
      setSearched(true);
      if (query || type) {
        fetch("/api/analytics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tab: "NLPilot-Search", row: { Timestamp: new Date().toISOString(), User: userName || "Unknown", Input: `q=${query} type=${type}` } }) }).catch(() => {});
      }
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [query, type, userName]);

  const total = results.length;

  return (
    <div>
      <p style={{ fontSize: 14, color: C.muted, margin: "0 0 20px", lineHeight: 1.6 }}>
        Search test actions (NLPs) across 409 published addons. Filter by application type to narrow results.
      </p>
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 220, position: "relative" }}>
          <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", fontSize: 15, color: C.muted, pointerEvents: "none" }}>🔍</span>
          <input type="text" placeholder="Search NLP grammar, e.g. 'click', 'airplane mode', 'zoom'…" value={query} onChange={e => setQuery(e.target.value)}
            style={{ width: "100%", padding: "11px 12px 11px 36px", background: C.white, border: `1.5px solid ${C.border}`, borderRadius: 8, fontFamily: "inherit", fontSize: 14, color: C.text, outline: "none", boxSizing: "border-box" }}
            onFocus={e => { e.target.style.borderColor = C.orange; }}
            onBlur={e => { e.target.style.borderColor = C.border; }}
          />
        </div>
        <select value={type} onChange={e => setType(e.target.value)} style={{
          padding: "11px 14px", background: C.white, border: `1.5px solid ${C.border}`, borderRadius: 8,
          fontFamily: "inherit", fontSize: 14, color: type ? C.text : C.muted, outline: "none", cursor: "pointer", minWidth: 180,
          appearance: "none", WebkitAppearance: "none",
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%239C978D'/%3E%3C/svg%3E")`,
          backgroundRepeat: "no-repeat", backgroundPosition: "right 12px center", paddingRight: 32,
        }}>
          {APP_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, minHeight: 24 }}>
        {searched && (
          <span style={{ fontSize: 13, color: C.muted }}>
            {total === 0 ? "No results found." : `${total} addon${total !== 1 ? "s" : ""} matched`}
            {query ? ` for "${query}"` : ""}
            {type ? ` · ${APP_TYPES.find(a => a.value === type)?.label}` : ""}
          </span>
        )}
      </div>
      {results.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {results.map(({ plugin, nlps }) => (
            <PluginCard key={plugin.id} plugin={plugin} nlps={nlps} query={query} onChatWith={onChatWith} />
          ))}
        </div>
      )}
      {searched && results.length === 0 && (
        <div style={{ textAlign: "center", padding: "60px 20px", color: C.muted, fontSize: 14 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🔍</div>
          <div style={{ fontWeight: 600, marginBottom: 6, color: C.text2 }}>No results found</div>
          <div>Try a different search term or remove the type filter.</div>
        </div>
      )}
    </div>
  );
}

// ── Tab: Advisor ──────────────────────────────────────────────────────────────
function AdvisorTab({ userName }) {
  const [scenario, setScenario] = useState("");
  const [loading,  setLoading]  = useState(false);
  const [recs,     setRecs]     = useState(null);
  const [matched,  setMatched]  = useState(0);
  const [error,    setError]    = useState("");

  async function handleSubmit() {
    if (!scenario.trim() || loading) return;
    setLoading(true); setError(""); setRecs(null);
    try {
      const filteredNlps = preFilterNlps(scenario.trim(), 30);
      setMatched(filteredNlps.length);
      const catalog = buildCatalog(filteredNlps);
      const data = await fetch("/api/claude", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: `You are a Testsigma NLP Advisor. Given a testing scenario, recommend the most relevant NLP actions from the pre-filtered catalog below.\nReturn ONLY a raw JSON array — no markdown, no code fences, no explanation.\n\nFormat: [{"nlp_id": <number>, "reason": "<why this NLP addresses the scenario>", "usage_example": "<concrete example with real param values>"}]\n\nPre-filtered NLP Catalog (${filteredNlps.length} candidates):\n${catalog}`,
          user: `Testing scenario: ${scenario.trim()}\n\nReturn the top 5 most relevant NLPs as a JSON array.`,
          max_tokens: 1200,
        }),
      }).then(r => r.json());
      const text    = (data.content?.[0]?.text || "").trim();
      const match   = text.match(/\[[\s\S]*\]/);
      const parsed  = JSON.parse(match ? match[0] : "[]");
      const resolved = parsed.map(rec => {
        const nlp    = NLPS.find(n => n.id === rec.nlp_id);
        const plugin = nlp ? PLUGINS.find(p => p.id === nlp.plugin_id) : null;
        return { ...rec, nlp, plugin };
      }).filter(r => r.nlp);
      setRecs(resolved);
      fetch("/api/analytics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tab: "NLPilot-Advisor", row: { Timestamp: new Date().toISOString(), User: userName || "Unknown", Input: scenario.slice(0, 120) } }) }).catch(() => {});
    } catch { setError("Failed to get recommendations. Please try again."); }
    finally { setLoading(false); }
  }

  return (
    <div>
      <p style={{ fontSize: 14, color: C.muted, margin: "0 0 20px", lineHeight: 1.6 }}>
        Describe what you want to test — Claude matches the most relevant NLP actions from published addons.
      </p>
      <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 10, padding: "18px 20px", marginBottom: 20 }}>
        <label style={{ display: "block", fontSize: 11, fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", color: C.muted, marginBottom: 8 }}>Testing Scenario</label>
        <textarea value={scenario} onChange={e => setScenario(e.target.value)} rows={4}
          placeholder="e.g. I want to verify all links on the homepage work, fill a registration form with random test data, then upload a profile photo."
          style={{ width: "100%", resize: "vertical", padding: "10px 13px", background: C.input, border: `1.5px solid ${C.border}`, borderRadius: 8, fontFamily: "inherit", fontSize: 14, color: C.text, outline: "none", boxSizing: "border-box", lineHeight: 1.6 }}
          onFocus={e => { e.target.style.borderColor = C.orange; }}
          onBlur={e => { e.target.style.borderColor = C.border; }}
          onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") handleSubmit(); }}
        />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
          <span style={{ fontSize: 12, color: C.muted }}>⌘↵ to submit</span>
          <button onClick={handleSubmit} disabled={loading || !scenario.trim()} style={{
            padding: "10px 22px", background: (loading || !scenario.trim()) ? C.border : C.orange,
            border: "none", borderRadius: 8, color: (loading || !scenario.trim()) ? C.muted : "#fff",
            fontSize: 14, fontWeight: 700, cursor: (loading || !scenario.trim()) ? "not-allowed" : "pointer",
            fontFamily: "inherit",
          }}>
            {loading ? "Analyzing…" : "Find NLPs →"}
          </button>
        </div>
      </div>
      {loading && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <Spinner />
          <span style={{ fontSize: 13, color: C.muted }}>
            {matched > 0 ? `Scanning ${matched} candidate NLPs with Claude…` : "Analyzing your scenario…"}
          </span>
        </div>
      )}
      {error && <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8, padding: "12px 16px", marginBottom: 16, fontSize: 13, color: "#DC2626" }}>⚠️ {error}</div>}
      {!loading && recs && (
        <div>
          <div style={{ marginBottom: 14 }}>
            <span style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>
              {recs.length === 0 ? "No matching NLPs found — try rephrasing." : `${recs.length} NLP${recs.length !== 1 ? "s" : ""} matched`}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {recs.map((rec, i) => <RecCard key={i} rec={rec} />)}
          </div>
        </div>
      )}
      {!loading && !recs && !error && (
        <div style={{ textAlign: "center", padding: "60px 20px", color: C.muted, fontSize: 14 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🎯</div>
          <div style={{ fontWeight: 600, marginBottom: 6, color: C.text2 }}>Describe your test scenario above</div>
          <div>Claude will match the most relevant NLP actions from published addons.</div>
        </div>
      )}
    </div>
  );
}

// ── Tab: Chat ─────────────────────────────────────────────────────────────────
function ChatTab({ userName, initialPluginId, initialNlpIds }) {
  const [plugin,      setPlugin]      = useState(() => initialPluginId ? PLUGINS.find(p => p.id === initialPluginId) || null : null);
  const [selectedIds, setSelectedIds] = useState(() => initialNlpIds || null);
  const [msgs,        setMsgs]        = useState([]);
  const [input,       setInput]       = useState("");
  const [busy,        setBusy]        = useState(false);
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  function handlePluginChange(e) {
    const id = parseInt(e.target.value, 10);
    setPlugin(PLUGINS.find(p => p.id === id) || null);
    setSelectedIds(null); setMsgs([]); setInput("");
  }

  const handleNlpChange = useCallback((ids) => { setSelectedIds(ids); setMsgs([]); }, []);

  async function handleSend() {
    if (!input.trim() || !plugin || busy) return;
    const userText = input.trim();
    setInput(""); setBusy(true);
    const history  = msgs.map(({ role, content }) => ({ role, content }));
    const apiMsgs  = [...history, { role: "user", content: userText }];
    setMsgs(prev => [...prev, { role: "user", content: userText, streaming: false }, { role: "assistant", content: "", streaming: true }]);
    const allPluginNlps = NLPS.filter(n => n.plugin_id === plugin.id);
    const pluginNlps    = selectedIds === null ? allPluginNlps : allPluginNlps.filter(n => selectedIds.has(n.id));
    const nlpLines = pluginNlps.map(n => {
      const parts = [`• [${n.step_action_type}] ${n.grammar}`];
      const desc = n.enriched_description || n.description;
      if (desc)                     parts.push(`  What it does: ${desc}`);
      if (n.implementation_details) parts.push(`  How: ${n.implementation_details}`);
      if (n.limitations)            parts.push(`  Limitations: ${n.limitations}`);
      return parts.join("\n");
    }).join("\n\n");
    const systemPrompt = `You are an expert on the "${plugin.title}" Testsigma addon.\n${plugin.description}\n\nAvailable NLPs (${pluginNlps.length} actions):\n${nlpLines}\n\nAnswer questions concisely and accurately. Quote exact grammar when referencing an NLP.`;
    try {
      const res = await fetch("/api/claude", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ system: systemPrompt, messages: apiMsgs, max_tokens: 1000, stream: true }) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "", fullText = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";
        for (const ev of events) {
          const dataLine = ev.split("\n").find(l => l.startsWith("data: "));
          if (!dataLine) continue;
          try {
            const chunk = JSON.parse(dataLine.slice(6));
            if (chunk.type === "content_block_delta" && chunk.delta?.type === "text_delta") {
              fullText += chunk.delta.text;
              const snapshot = fullText;
              setMsgs(prev => { const next = [...prev]; next[next.length - 1] = { role: "assistant", content: snapshot, streaming: true }; return next; });
            }
          } catch {}
        }
      }
      setMsgs(prev => { const next = [...prev]; next[next.length - 1] = { role: "assistant", content: fullText || "…", streaming: false }; return next; });
      fetch("/api/analytics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tab: "NLPilot-Chat", row: { Timestamp: new Date().toISOString(), User: userName || "Unknown", Input: `[${plugin.title}] ${userText.slice(0, 80)}` } }) }).catch(() => {});
    } catch {
      setMsgs(prev => { const next = [...prev]; next[next.length - 1] = { role: "assistant", content: "Sorry, something went wrong. Please try again.", streaming: false }; return next; });
    } finally { setBusy(false); inputRef.current?.focus(); }
  }

  const allPluginNlps  = plugin ? NLPS.filter(n => n.plugin_id === plugin.id) : [];
  const pluginNlpCount = allPluginNlps.length;
  const selectedCount  = selectedIds === null ? pluginNlpCount : selectedIds.size;

  return (
    <div>
      <p style={{ fontSize: 14, color: C.muted, margin: "0 0 16px", lineHeight: 1.6 }}>
        Select an addon and ask anything — usage, parameters, which action fits your test case, or how to combine steps.
      </p>
      <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 10, padding: "16px 18px", marginBottom: 16 }}>
        <label style={{ display: "block", fontSize: 11, fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", color: C.muted, marginBottom: 8 }}>Select Addon</label>
        <select value={plugin?.id || ""} onChange={handlePluginChange} style={{
          width: "100%", padding: "10px 13px", background: C.input, border: `1.5px solid ${C.border}`,
          borderRadius: 8, fontFamily: "inherit", fontSize: 14, color: plugin ? C.text : C.muted, outline: "none", cursor: "pointer",
          appearance: "none", WebkitAppearance: "none",
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%239C978D'/%3E%3C/svg%3E")`,
          backgroundRepeat: "no-repeat", backgroundPosition: "right 13px center", paddingRight: 34,
        }}
          onFocus={e => { e.target.style.borderColor = C.orange; }}
          onBlur={e => { e.target.style.borderColor = C.border; }}
        >
          <option value="">— choose an addon —</option>
          {PLUGINS.map(p => <option key={p.id} value={p.id}>{p.title} · {NLPS.filter(n => n.plugin_id === p.id).length} NLPs · ★{p.rating}</option>)}
        </select>
        {plugin && (
          <>
            <div style={{ marginTop: 12, padding: "10px 14px", background: C.orangeBg, border: `1px solid ${C.orangeBdr}`, borderRadius: 8, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 3 }}>{plugin.title}</div>
                <div style={{ fontSize: 12, color: C.text2, lineHeight: 1.5 }}>{plugin.description}</div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 12, color: C.orange, fontWeight: 700 }}>{selectedIds === null ? pluginNlpCount : `${selectedCount}/${pluginNlpCount}`} NLPs</div>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>★ {plugin.rating}</div>
                <div style={{ fontSize: 10, color: C.muted, marginTop: 1 }}>v{plugin.latest_version_name}</div>
              </div>
            </div>
            <NlpSelector pluginNlps={allPluginNlps} selectedIds={selectedIds} onChange={handleNlpChange} />
          </>
        )}
      </div>
      {plugin ? (
        <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
          <div style={{ minHeight: 300, maxHeight: 480, overflowY: "auto", padding: "16px 18px" }}>
            {msgs.length === 0
              ? (
                <div style={{ textAlign: "center", padding: "44px 20px", color: C.muted, fontSize: 13 }}>
                  <div style={{ fontSize: 30, marginBottom: 10 }}>💬</div>
                  <div style={{ fontWeight: 600, color: C.text2, marginBottom: 6 }}>Ask anything about <span style={{ color: C.orange }}>{plugin.title}</span></div>
                  <div style={{ color: C.muted }}>e.g. "How do I use the zoom action?" · "Which NLP verifies a PDF?" · "What params does swipe need?"</div>
                </div>
              )
              : msgs.map((m, i) => <Bubble key={i} msg={m} />)
            }
            <div ref={bottomRef} />
          </div>
          <div style={{ borderTop: `1px solid ${C.border}`, padding: "12px 14px", display: "flex", gap: 8, alignItems: "center", background: C.input }}>
            <input ref={inputRef} value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder={`Ask about ${plugin.title}…`} disabled={busy}
              style={{ flex: 1, padding: "10px 13px", background: C.white, border: `1.5px solid ${C.border}`, borderRadius: 8, fontFamily: "inherit", fontSize: 14, color: C.text, outline: "none" }}
              onFocus={e => { e.target.style.borderColor = C.orange; }}
              onBlur={e => { e.target.style.borderColor = C.border; }}
            />
            <button onClick={handleSend} disabled={busy || !input.trim()} style={{
              padding: "10px 20px", background: (busy || !input.trim()) ? C.border : C.orange,
              border: "none", borderRadius: 8, color: (busy || !input.trim()) ? C.muted : "#fff",
              fontSize: 14, fontWeight: 700, cursor: (busy || !input.trim()) ? "not-allowed" : "pointer",
              fontFamily: "inherit", whiteSpace: "nowrap",
            }}>{busy ? "…" : "Send ↵"}</button>
          </div>
        </div>
      ) : (
        <div style={{ textAlign: "center", padding: "60px 20px", color: C.muted, fontSize: 14 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>💬</div>
          <div style={{ fontWeight: 600, marginBottom: 6, color: C.text2 }}>Choose an addon to start chatting</div>
          <div>Get instant answers about NLP actions, usage, and parameters powered by Claude AI.</div>
        </div>
      )}
    </div>
  );
}

// ── Main: NLPilot with tabs ───────────────────────────────────────────────────
const TABS = [
  { id: "search",  label: "🔎 Search",  desc: "Find NLPs by keyword or type" },
  { id: "advisor", label: "🎯 Advisor", desc: "Describe a scenario, get matched NLPs" },
  { id: "chat",    label: "💬 Chat",    desc: "Chat with AI about an addon" },
];

export default function NLPilot() {
  const userName = getUserName();
  const [tab,          setTab]          = useState("search");
  const [chatPluginId, setChatPluginId] = useState(null);
  const [chatNlpIds,   setChatNlpIds]   = useState(null);
  const [chatKey,      setChatKey]      = useState(0);

  function handleChatWith(pluginId, nlpIds) {
    setChatPluginId(pluginId);
    setChatNlpIds(nlpIds || null);
    setChatKey(k => k + 1);
    setTab("chat");
  }

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "'Plus Jakarta Sans', sans-serif", color: C.text }}>
      <div style={{ maxWidth: 860, margin: "0 auto", padding: "40px 20px 60px" }}>

        {/* Header */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "1.4px", textTransform: "uppercase", color: C.orange, marginBottom: 8 }}>
            Addon Library
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 6px", letterSpacing: "-0.5px", color: C.text }}>
            NLPilot
          </h1>
        </div>

        {/* Tab bar */}
        <div style={{ display: "flex", gap: 4, marginBottom: 28, background: C.white, border: `1px solid ${C.border}`, borderRadius: 10, padding: 4 }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              flex: 1, padding: "10px 8px", border: "none", borderRadius: 7,
              background: tab === t.id ? C.orange : "transparent",
              color: tab === t.id ? "#fff" : C.muted,
              fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
              transition: "background .15s, color .15s",
            }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {tab === "search"  && <SearchTab  userName={userName} onChatWith={handleChatWith} />}
        {tab === "advisor" && <AdvisorTab userName={userName} />}
        {tab === "chat"    && (
          <ChatTab
            key={chatKey}
            userName={userName}
            initialPluginId={chatPluginId}
            initialNlpIds={chatNlpIds}
          />
        )}

      </div>
    </div>
  );
}
