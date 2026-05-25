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
};

const BLINK_CSS = `@keyframes chat-blink{0%,100%{opacity:1}50%{opacity:0}}`;

function Cursor() {
  return (
    <>
      <style>{BLINK_CSS}</style>
      <span style={{ animation: "chat-blink 1s step-end infinite", marginLeft: 1 }}>▌</span>
    </>
  );
}

// ── Inline markdown (bold, italic, code, links) ───────────────────────────────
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

// ── Block markdown renderer ───────────────────────────────────────────────────
function Markdown({ text }) {
  const lines = text.split("\n");
  const blocks = [];
  let listItems = [];
  let key = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={key++} style={{ margin: "6px 0 6px 0", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 3 }}>
        {listItems.map((item, i) => (
          <li key={i} style={{ fontSize: 14, lineHeight: 1.6, color: C.text }}><Inline text={item} /></li>
        ))}
      </ul>
    );
    listItems = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      flushList();
      blocks.push(<hr key={key++} style={{ border: "none", borderTop: `1px solid ${C.border}`, margin: "10px 0" }} />);
      continue;
    }

    // Headings
    const h3 = line.match(/^### (.+)/);
    const h2 = line.match(/^## (.+)/);
    const h1 = line.match(/^# (.+)/);
    if (h1 || h2 || h3) {
      flushList();
      const content = (h1 || h2 || h3)[1];
      const size = h1 ? 16 : h2 ? 15 : 14;
      blocks.push(
        <div key={key++} style={{ fontSize: size, fontWeight: 700, color: C.text, margin: "10px 0 4px" }}>
          <Inline text={content} />
        </div>
      );
      continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      flushList();
      blocks.push(
        <div key={key++} style={{
          borderLeft: `3px solid ${C.orange}`, paddingLeft: 10, margin: "6px 0",
          background: C.orangeBg, borderRadius: "0 6px 6px 0", padding: "7px 10px",
        }}>
          <span style={{ fontSize: 13, color: C.text, lineHeight: 1.6 }}>
            <Inline text={line.slice(2)} />
          </span>
        </div>
      );
      continue;
    }

    // Bullet list items
    const bullet = line.match(/^[-*] (.+)/);
    if (bullet) {
      listItems.push(bullet[1]);
      continue;
    }

    // Numbered list
    const numbered = line.match(/^\d+\. (.+)/);
    if (numbered) {
      listItems.push(numbered[1]);
      continue;
    }

    // Empty line — flush list, add spacer
    if (line.trim() === "") {
      flushList();
      if (blocks.length > 0) blocks.push(<div key={key++} style={{ height: 6 }} />);
      continue;
    }

    // Normal paragraph line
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

// ── Chat bubble ───────────────────────────────────────────────────────────────
function Bubble({ msg }) {
  const isUser = msg.role === "user";
  return (
    <div style={{
      display: "flex",
      justifyContent: isUser ? "flex-end" : "flex-start",
      marginBottom: 10,
    }}>
      {!isUser && (
        <div style={{
          width: 28, height: 28, borderRadius: "50%",
          background: C.orangeBg, border: `1px solid ${C.orangeBdr}`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 13, flexShrink: 0, marginRight: 8, alignSelf: "flex-end",
        }}>
          🤖
        </div>
      )}
      <div style={{
        maxWidth: "78%",
        background: isUser ? C.orange : C.white,
        color: isUser ? "#fff" : C.text,
        border: isUser ? "none" : `1px solid ${C.border}`,
        borderRadius: isUser ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
        padding: "10px 14px",
        fontSize: 14, lineHeight: 1.65,
        wordBreak: "break-word",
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

// ── NLP multi-select panel ────────────────────────────────────────────────────
function NlpSelector({ pluginNlps, selectedIds, onChange }) {
  const [open,   setOpen]   = useState(false);
  const [search, setSearch] = useState("");
  const panelRef            = useRef(null);

  // Close on outside click
  useEffect(() => {
    function handleClick(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const allSelected = selectedIds === null || selectedIds.size === pluginNlps.length;
  const filtered    = search
    ? pluginNlps.filter(n => n.grammar.toLowerCase().includes(search.toLowerCase()))
    : pluginNlps;

  function toggle(id) {
    // Start from "all selected" if selectedIds is null
    const base = selectedIds === null
      ? new Set(pluginNlps.map(n => n.id))
      : new Set(selectedIds);
    if (base.has(id)) base.delete(id); else base.add(id);
    // If all checked again → go back to null (all)
    onChange(base.size === pluginNlps.length ? null : base);
  }

  function selectAll()  { setSearch(""); onChange(null); }
  function clearAll()   { onChange(new Set()); }

  const label = allSelected
    ? `All ${pluginNlps.length} NLPs`
    : `${selectedIds.size} of ${pluginNlps.length} NLPs selected`;

  return (
    <div ref={panelRef} style={{ position: "relative", marginTop: 10 }}>
      {/* Toggle button */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        style={{
          width: "100%", padding: "9px 13px",
          background: C.input, border: `1.5px solid ${allSelected ? C.border : C.orange}`,
          borderRadius: 8, fontFamily: "inherit", fontSize: 13,
          color: allSelected ? C.muted : C.orange,
          cursor: "pointer", textAlign: "left",
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}
      >
        <span>
          <span style={{ fontWeight: 600 }}>Filter NLPs: </span>
          {label}
        </span>
        <span style={{ color: C.muted, fontSize: 11 }}>{open ? "▲" : "▼"}</span>
      </button>

      {/* Dropdown panel */}
      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, zIndex: 100,
          background: C.white, border: `1px solid ${C.border}`,
          borderRadius: 8, boxShadow: "0 4px 16px rgba(0,0,0,0.10)",
          maxHeight: 320, display: "flex", flexDirection: "column",
        }}>
          {/* Search + quick actions */}
          <div style={{ padding: "10px 12px", borderBottom: `1px solid ${C.borderSub}` }}>
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search NLPs…"
              style={{
                width: "100%", padding: "7px 10px",
                background: C.input, border: `1px solid ${C.border}`,
                borderRadius: 6, fontFamily: "inherit", fontSize: 13,
                color: C.text, outline: "none", boxSizing: "border-box",
              }}
              onFocus={e => { e.target.style.borderColor = C.orange; }}
              onBlur={e => { e.target.style.borderColor = C.border; }}
            />
            <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
              <button type="button" onClick={selectAll}
                style={{ fontSize: 11, color: C.orange, background: "none", border: "none", cursor: "pointer", padding: 0, fontFamily: "inherit" }}>
                Select all
              </button>
              <button type="button" onClick={clearAll}
                style={{ fontSize: 11, color: C.muted, background: "none", border: "none", cursor: "pointer", padding: 0, fontFamily: "inherit" }}>
                Clear all
              </button>
            </div>
          </div>

          {/* NLP list */}
          <div style={{ overflowY: "auto", flex: 1 }}>
            {filtered.length === 0 ? (
              <div style={{ padding: "16px 12px", fontSize: 13, color: C.muted, textAlign: "center" }}>No NLPs match</div>
            ) : filtered.map(n => {
              const checked = selectedIds === null || selectedIds.has(n.id);
              return (
                <div
                  key={n.id}
                  onMouseDown={() => toggle(n.id)}
                  style={{
                    display: "flex", alignItems: "flex-start", gap: 10,
                    padding: "9px 12px", cursor: "pointer",
                    borderBottom: `1px solid ${C.borderSub}`,
                    background: checked ? "#FEF9F6" : C.white,
                  }}
                  onMouseEnter={e => { if (!checked) e.currentTarget.style.background = C.input; }}
                  onMouseLeave={e => { if (!checked) e.currentTarget.style.background = C.white; }}
                >
                  {/* Checkbox */}
                  <div style={{
                    width: 15, height: 15, borderRadius: 3, flexShrink: 0, marginTop: 2,
                    border: `2px solid ${checked ? C.orange : C.border}`,
                    background: checked ? C.orange : "transparent",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    {checked && <span style={{ color: "#fff", fontSize: 9, lineHeight: 1 }}>✓</span>}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: C.text, lineHeight: 1.4 }}>{n.grammar}</div>
                    <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                      <span style={{
                        fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em",
                        color: n.step_action_type === "VERIFY" ? "#059669" : C.orange,
                        marginRight: 5,
                      }}>{n.step_action_type}</span>
                      {n.application_type}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function AddonChat() {
  const userName                    = getUserName();
  const [plugin,       setPlugin]       = useState(null);
  const [selectedIds,  setSelectedIds]  = useState(null); // null = all
  const [msgs,         setMsgs]         = useState([]);
  const [input,        setInput]        = useState("");
  const [busy,         setBusy]         = useState(false);
  const bottomRef                       = useRef(null);
  const inputRef                        = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  function handlePluginChange(e) {
    const id = parseInt(e.target.value, 10);
    setPlugin(PLUGINS.find(p => p.id === id) || null);
    setSelectedIds(null);
    setMsgs([]);
    setInput("");
  }

  const handleNlpChange = useCallback((ids) => {
    setSelectedIds(ids);
    setMsgs([]);   // reset chat when context changes
  }, []);

  async function handleSend() {
    if (!input.trim() || !plugin || busy) return;

    const userText = input.trim();
    setInput("");
    setBusy(true);

    // History for the API (clean role/content pairs)
    const history  = msgs.map(({ role, content }) => ({ role, content }));
    const apiMsgs  = [...history, { role: "user", content: userText }];

    // Add user + empty assistant placeholder to UI
    setMsgs(prev => [
      ...prev,
      { role: "user",      content: userText, streaming: false },
      { role: "assistant", content: "",       streaming: true  },
    ]);

    // Use selected NLPs (or all if none filtered)
    const allPluginNlps = NLPS.filter(n => n.plugin_id === plugin.id);
    const pluginNlps    = selectedIds === null
      ? allPluginNlps
      : allPluginNlps.filter(n => selectedIds.has(n.id));

    const nlpLines   = pluginNlps.map(n => {
      const parts = [`• [${n.step_action_type}] ${n.grammar}`];
      const desc = n.enriched_description || n.description;
      if (desc)                     parts.push(`  What it does: ${desc}`);
      if (n.implementation_details) parts.push(`  How: ${n.implementation_details}`);
      if (n.limitations)            parts.push(`  Limitations: ${n.limitations}`);
      if (n.browser_support)        parts.push(`  Browser support: ${n.browser_support}`);
      if (n.dependencies)           parts.push(`  Dependencies: ${n.dependencies}`);
      return parts.join("\n");
    }).join("\n\n");

    const systemPrompt = `You are an expert on the "${plugin.title}" Testsigma addon.
${plugin.description}

Available NLPs (${pluginNlps.length} actions):
${nlpLines}

Answer questions concisely and accurately. Quote exact grammar when referencing an NLP. If asked about something outside this addon, say so briefly.`;

    try {
      const res = await fetch("/api/claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system:     systemPrompt,
          messages:   apiMsgs,
          max_tokens: 1000,
          stream:     true,
        }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const reader  = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer    = "";
      let fullText  = "";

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
              setMsgs(prev => {
                const next = [...prev];
                next[next.length - 1] = { role: "assistant", content: snapshot, streaming: true };
                return next;
              });
            }
          } catch {}
        }
      }

      // Mark done
      setMsgs(prev => {
        const next = [...prev];
        next[next.length - 1] = { role: "assistant", content: fullText || "…", streaming: false };
        return next;
      });

      fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tab: "AddonChat",
          row: {
            Timestamp: new Date().toISOString(),
            User:      userName || "Unknown",
            Input:     `[${plugin.title}] ${userText.slice(0, 80)}`,
          },
        }),
      }).catch(() => {});

    } catch {
      setMsgs(prev => {
        const next = [...prev];
        next[next.length - 1] = { role: "assistant", content: "Sorry, something went wrong. Please try again.", streaming: false };
        return next;
      });
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  const allPluginNlps  = plugin ? NLPS.filter(n => n.plugin_id === plugin.id) : [];
  const pluginNlpCount = allPluginNlps.length;
  const selectedCount  = selectedIds === null ? pluginNlpCount : selectedIds.size;

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "'Plus Jakarta Sans', sans-serif", color: C.text }}>
      <div style={{ maxWidth: 820, margin: "0 auto", padding: "40px 20px 60px" }}>

        {/* Header */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "1.4px", textTransform: "uppercase", color: C.orange, marginBottom: 8 }}>
            Addon Intelligence
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 6px", letterSpacing: "-0.5px", color: C.text }}>
            Addon Chat
          </h1>
          <p style={{ fontSize: 14, color: C.muted, margin: 0, lineHeight: 1.6 }}>
            Select an addon and ask anything — usage, parameters, which action fits your test case, or how to combine steps.
          </p>
        </div>

        {/* Plugin selector */}
        <div style={{
          background: C.white, border: `1px solid ${C.border}`,
          borderRadius: 10, padding: "16px 18px", marginBottom: 16,
        }}>
          <label style={{
            display: "block", fontSize: 11, fontWeight: 700,
            letterSpacing: "0.5px", textTransform: "uppercase",
            color: C.muted, marginBottom: 8,
          }}>
            Select Addon
          </label>
          <select
            value={plugin?.id || ""}
            onChange={handlePluginChange}
            style={{
              width: "100%", padding: "10px 13px",
              background: C.input, border: `1.5px solid ${C.border}`,
              borderRadius: 8, fontFamily: "inherit", fontSize: 14,
              color: plugin ? C.text : C.muted, outline: "none", cursor: "pointer",
              appearance: "none", WebkitAppearance: "none",
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%239C978D'/%3E%3C/svg%3E")`,
              backgroundRepeat: "no-repeat", backgroundPosition: "right 13px center",
              paddingRight: 34,
            }}
            onFocus={e => { e.target.style.borderColor = C.orange; }}
            onBlur={e => { e.target.style.borderColor = C.border; }}
          >
            <option value="">— choose an addon —</option>
            {PLUGINS.map(p => (
              <option key={p.id} value={p.id}>
                {p.title} · {NLPS.filter(n => n.plugin_id === p.id).length} NLPs · ★{p.rating}
              </option>
            ))}
          </select>

          {/* Plugin info strip */}
          {plugin && (
            <div style={{
              marginTop: 12, padding: "10px 14px",
              background: C.orangeBg, border: `1px solid ${C.orangeBdr}`,
              borderRadius: 8, display: "flex",
              justifyContent: "space-between", alignItems: "flex-start", gap: 12,
            }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 3 }}>
                  {plugin.title}
                </div>
                <div style={{ fontSize: 12, color: C.text2, lineHeight: 1.5 }}>
                  {plugin.description}
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 12, color: C.orange, fontWeight: 700 }}>
                  {selectedIds === null ? pluginNlpCount : `${selectedCount}/${pluginNlpCount}`} NLPs
                </div>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>★ {plugin.rating}</div>
                <div style={{ fontSize: 10, color: C.muted, marginTop: 1 }}>v{plugin.latest_version_name}</div>
              </div>
            </div>
          )}

          {/* NLP multi-select filter */}
          {plugin && (
            <NlpSelector
              pluginNlps={allPluginNlps}
              selectedIds={selectedIds}
              onChange={handleNlpChange}
            />
          )}
        </div>

        {/* Chat window */}
        {plugin && (
          <div style={{
            background: C.white, border: `1px solid ${C.border}`,
            borderRadius: 10, overflow: "hidden",
          }}>
            {/* Messages */}
            <div style={{
              minHeight: 300, maxHeight: 480,
              overflowY: "auto", padding: "16px 18px",
            }}>
              {msgs.length === 0 ? (
                <div style={{ textAlign: "center", padding: "44px 20px", color: C.muted, fontSize: 13 }}>
                  <div style={{ fontSize: 30, marginBottom: 10 }}>💬</div>
                  <div style={{ fontWeight: 600, color: C.text2, marginBottom: 6 }}>
                    Ask anything about <span style={{ color: C.orange }}>{plugin.title}</span>
                  </div>
                  <div style={{ color: C.muted }}>
                    e.g. "How do I use the zoom action?" · "Which NLP verifies a PDF?" · "What params does swipe need?"
                  </div>
                </div>
              ) : (
                msgs.map((m, i) => <Bubble key={i} msg={m} />)
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input row */}
            <div style={{
              borderTop: `1px solid ${C.border}`,
              padding: "12px 14px",
              display: "flex", gap: 8, alignItems: "center",
              background: C.input,
            }}>
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                placeholder={`Ask about ${plugin.title}…`}
                disabled={busy}
                style={{
                  flex: 1, padding: "10px 13px",
                  background: C.white, border: `1.5px solid ${C.border}`,
                  borderRadius: 8, fontFamily: "inherit", fontSize: 14,
                  color: C.text, outline: "none",
                }}
                onFocus={e => { e.target.style.borderColor = C.orange; }}
                onBlur={e => { e.target.style.borderColor = C.border; }}
              />
              <button
                onClick={handleSend}
                disabled={busy || !input.trim()}
                style={{
                  padding: "10px 20px",
                  background: (busy || !input.trim()) ? C.border : C.orange,
                  border: "none", borderRadius: 8,
                  color: (busy || !input.trim()) ? C.muted : "#fff",
                  fontSize: 14, fontWeight: 700,
                  cursor: (busy || !input.trim()) ? "not-allowed" : "pointer",
                  fontFamily: "inherit", transition: "background .15s", whiteSpace: "nowrap",
                }}
              >
                {busy ? "…" : "Send ↵"}
              </button>
            </div>
          </div>
        )}

        {/* No plugin selected */}
        {!plugin && (
          <div style={{ textAlign: "center", padding: "60px 20px", color: C.muted, fontSize: 14 }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>💬</div>
            <div style={{ fontWeight: 600, marginBottom: 6, color: C.text2 }}>Choose an addon to start chatting</div>
            <div>Get instant answers about NLP actions, usage, and parameters powered by Claude AI.</div>
          </div>
        )}

      </div>
    </div>
  );
}
