// Docs.jsx — in-app documentation viewer
// Renders markdown docs from /docs/ via /api/docs

import { useState, useEffect, useCallback } from "react";
import AppNav from "../AppNav";

const DOC_GROUPS = [
  {
    label: "General",
    docs: [
      {
        id:    "platform-overview",
        emoji: "🏠",
        title: "Platform Overview",
        desc:  "What's live, how access works, data sources",
        file:  "/docs/platform-overview.md",
      },
    ],
  },
  {
    label: "Apps",
    docs: [
      { id: "app-cold-call",   emoji: "📞", title: "Live Cold Call",    desc: "Real-time call intel before and during a call",         file: "/docs/app-cold-call.md"   },
      { id: "app-competition", emoji: "⚔️",  title: "Competition Intel", desc: "Battlecards and objection handles for every competitor", file: "/docs/app-competition.md" },
      { id: "app-demo-prep",   emoji: "🎯", title: "Demo Prep",         desc: "Full presales brief for any account",                   file: "/docs/app-demo-prep.md"   },
      { id: "app-ama",         emoji: "💬", title: "AMA",               desc: "Ask anything about any account or Testsigma",           file: "/docs/app-ama.md"         },
      { id: "app-learn",       emoji: "📚", title: "Learn",             desc: "Guided prompt library and onboarding",                  file: "/docs/app-learn.md"       },
      { id: "app-content",     emoji: "✍️",  title: "Content Review",    desc: "Brand and messaging critique with rewrites",            file: "/docs/app-content-review.md" },
      { id: "app-health",      emoji: "💚", title: "Customer Health",   desc: "CSM command centre — usage, renewals, signals",         file: "/docs/app-customer-health.md" },
    ],
  },
  {
    label: "Team Guides",
    docs: [
      { id: "sales-guide",   emoji: "🎯", title: "Sales Enablement Guide", desc: "How to build apps, drive adoption",          file: "/docs/sales-guide.md"   },
      { id: "revops-guide",  emoji: "⚙️",  title: "RevOps Guide",           desc: "Infrastructure, API keys, user management", file: "/docs/revops-guide.md"  },
      { id: "meeting-guide", emoji: "📋", title: "Meeting Talking Points",  desc: "Demo flow for stakeholder handoff sessions", file: "/docs/meeting-guide.md" },
    ],
  },
];

// Flat list for lookup
const DOCS = DOC_GROUPS.flatMap(g => g.docs);

// ── Markdown helpers ───────────────────────────────────────────────────────────

// Safe inline markdown → HTML (content is trusted internal files, not user input)
function inlineHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g,
      '<code style="background:#F0ECE6;padding:2px 6px;border-radius:4px;font-size:0.875em;font-family:monospace;color:#1A1916">$1</code>')
    .replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      (_, label, url) => {
        const safe = /^\s*(javascript|data|vbscript):/i.test(url) ? "#" : url.replace(/"/g, "&quot;");
        return `<a href="${safe}" target="_blank" rel="noreferrer" style="color:#D94F0A;text-decoration:underline">${label}</a>`;
      }
    );
}

function parseMarkdown(md) {
  const lines  = md.split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line    = lines[i];
    const trimmed = line.trim();

    // Heading
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      blocks.push({ type: "heading", level: hMatch[1].length, text: hMatch[2] });
      i++; continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i++; continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const code = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        code.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push({ type: "code", lang, content: code.join("\n") });
      continue;
    }

    // Table — line contains | and next content line is a separator
    if (line.includes("|")) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (lines[j] && /^\|[\s\-:|]+\|/.test(lines[j])) {
        const tableLines = [];
        while (i < lines.length && lines[i].includes("|")) {
          if (lines[i].trim()) tableLines.push(lines[i]);
          i++;
        }
        const parseCells = (l) =>
          l.split("|").map(c => c.trim()).filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
        const headers = parseCells(tableLines[0]);
        const rows    = tableLines.slice(2).map(parseCells);
        blocks.push({ type: "table", headers, rows });
        continue;
      }
    }

    // Blockquote
    if (line.startsWith(">")) {
      const qLines = [];
      while (i < lines.length && lines[i].startsWith(">")) {
        qLines.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "blockquote", lines: qLines });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*+]\s/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Empty line
    if (!trimmed) { i++; continue; }

    // Paragraph — collect until a block-level element or empty line
    const paraLines = [];
    while (i < lines.length) {
      const l = lines[i];
      const t = l.trim();
      if (!t) break;
      if (/^#{1,4}\s/.test(t)) break;
      if (t.startsWith("```")) break;
      if (/^---+$/.test(t)) break;
      if (l.startsWith(">")) break;
      if (/^[-*+]\s/.test(t)) break;
      if (/^\d+\.\s/.test(t)) break;
      if (l.includes("|")) break;
      paraLines.push(l);
      i++;
    }
    if (paraLines.length) blocks.push({ type: "para", text: paraLines.join(" ") });
  }

  return blocks;
}

// ── Block renderer ─────────────────────────────────────────────────────────────
function RenderBlocks({ blocks }) {
  return (
    <div>
      {blocks.map((b, i) => {

        if (b.type === "heading") {
          const size   = { 1: 26, 2: 19, 3: 15, 4: 13 }[b.level] || 14;
          const weight = { 1: 800, 2: 700, 3: 700, 4: 600 }[b.level] || 600;
          const mt     = { 1: 40, 2: 32, 3: 22, 4: 16 }[b.level] || 16;
          const color  = b.level <= 2 ? "#1A1916" : "#3A3730";
          return (
            <div key={i}>
              {b.level === 2 && i > 0 && (
                <hr style={{ border: "none", borderTop: "1px solid #F0ECE6", margin: "4px 0 24px" }} />
              )}
              <div
                style={{ fontSize: size, fontWeight: weight, marginTop: mt, marginBottom: b.level === 1 ? 16 : 10, color, lineHeight: 1.3 }}
                dangerouslySetInnerHTML={{ __html: inlineHtml(b.text) }}
              />
            </div>
          );
        }

        if (b.type === "hr") return (
          <hr key={i} style={{ border: "none", borderTop: "1px solid #E5E1D8", margin: "28px 0" }} />
        );

        if (b.type === "para") return (
          <p
            key={i}
            style={{ margin: "0 0 14px", lineHeight: 1.75, color: "#3A3730", fontSize: 14 }}
            dangerouslySetInnerHTML={{ __html: inlineHtml(b.text) }}
          />
        );

        if (b.type === "code") return (
          <div key={i} style={{ margin: "14px 0 18px", borderRadius: 10, overflow: "hidden", border: "1px solid #E5E1D8" }}>
            {b.lang && (
              <div style={{
                background: "#F0ECE6", padding: "5px 14px",
                fontSize: 10, fontWeight: 700, color: "#9C978D",
                textTransform: "uppercase", letterSpacing: "0.06em",
              }}>
                {b.lang}
              </div>
            )}
            <pre style={{
              margin: 0, padding: "16px 18px",
              background: "#1A1916", color: "#E8E3DA",
              fontSize: 12, lineHeight: 1.65, overflowX: "auto",
              fontFamily: "'SF Mono', 'Fira Mono', 'Consolas', monospace",
            }}>
              {b.content}
            </pre>
          </div>
        );

        if (b.type === "blockquote") return (
          <div key={i} style={{
            margin: "12px 0 18px", padding: "12px 18px",
            borderLeft: "3px solid #D94F0A",
            background: "#FDF8F5", borderRadius: "0 8px 8px 0",
          }}>
            {b.lines.map((l, j) => (
              <p
                key={j}
                style={{ margin: j < b.lines.length - 1 ? "0 0 8px" : 0, fontSize: 14, color: "#5A5650", lineHeight: 1.65, fontStyle: "italic" }}
                dangerouslySetInnerHTML={{ __html: inlineHtml(l) }}
              />
            ))}
          </div>
        );

        if (b.type === "ul") return (
          <ul key={i} style={{ margin: "0 0 14px", paddingLeft: 22, color: "#3A3730" }}>
            {b.items.map((item, j) => (
              <li
                key={j}
                style={{ marginBottom: 6, fontSize: 14, lineHeight: 1.65 }}
                dangerouslySetInnerHTML={{ __html: inlineHtml(item) }}
              />
            ))}
          </ul>
        );

        if (b.type === "ol") return (
          <ol key={i} style={{ margin: "0 0 14px", paddingLeft: 22, color: "#3A3730" }}>
            {b.items.map((item, j) => (
              <li
                key={j}
                style={{ marginBottom: 6, fontSize: 14, lineHeight: 1.65 }}
                dangerouslySetInnerHTML={{ __html: inlineHtml(item) }}
              />
            ))}
          </ol>
        );

        if (b.type === "table") return (
          <div key={i} style={{ margin: "14px 0 18px", overflowX: "auto", borderRadius: 10, border: "1px solid #E5E1D8" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#F9F7F4" }}>
                  {b.headers.map((h, j) => (
                    <th
                      key={j}
                      style={{
                        padding: "9px 14px", textAlign: "left",
                        fontSize: 11, fontWeight: 700, color: "#5A5650",
                        textTransform: "uppercase", letterSpacing: "0.04em",
                        borderBottom: "2px solid #E5E1D8", whiteSpace: "nowrap",
                      }}
                      dangerouslySetInnerHTML={{ __html: inlineHtml(h) }}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((row, j) => (
                  <tr key={j} style={{ borderBottom: j < b.rows.length - 1 ? "1px solid #F0ECE6" : "none" }}>
                    {row.map((cell, k) => (
                      <td
                        key={k}
                        style={{ padding: "9px 14px", color: "#3A3730", lineHeight: 1.55, verticalAlign: "top", fontSize: 13 }}
                        dangerouslySetInnerHTML={{ __html: inlineHtml(cell) }}
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

        return null;
      })}
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────────
export default function Docs() {
  const [activeDoc, setActiveDoc] = useState(DOCS[0].id);
  const [content,   setContent]   = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);

  const loadDoc = useCallback(async (id) => {
    setLoading(true);
    setContent(null);
    setError(null);
    try {
      const doc = DOCS.find(d => d.id === id);
      const r   = await fetch(doc.file);
      if (!r.ok) throw new Error("Failed to load");
      setContent(await r.text());
    } catch {
      setError("Failed to load this document. Please try again.");
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadDoc(activeDoc); }, [activeDoc, loadDoc]);

  // Scroll content to top when switching docs
  useEffect(() => {
    const el = document.getElementById("docs-content");
    if (el) el.scrollTop = 0;
  }, [activeDoc]);

  const blocks = content ? parseMarkdown(content) : [];

  return (
    <div style={{ minHeight: "100vh", background: "#F9F7F4", color: "#1A1916", display: "flex", flexDirection: "column" }}>
      <AppNav appId="docs" />

      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>

        {/* Sidebar */}
        <div style={{
          width: 256, flexShrink: 0,
          background: "#fff", borderRight: "1px solid #E5E1D8",
          padding: "24px 0", display: "flex", flexDirection: "column",
          position: "sticky", top: 0, height: "calc(100vh - 52px)", overflowY: "auto",
        }}>
          {DOC_GROUPS.map(group => (
            <div key={group.label}>
              <div style={{
                padding: "14px 18px 6px",
                fontSize: 10, fontWeight: 700, color: "#C0BAB0",
                textTransform: "uppercase", letterSpacing: "0.1em",
              }}>
                {group.label}
              </div>
              {group.docs.map(doc => {
                const active = activeDoc === doc.id;
                return (
                  <button
                    key={doc.id}
                    onClick={() => setActiveDoc(doc.id)}
                    style={{
                      display: "block", width: "100%", textAlign: "left",
                      padding: "9px 18px", border: "none", cursor: "pointer",
                      background: active ? "#FDF8F5" : "transparent",
                      borderRight: active ? "3px solid #D94F0A" : "3px solid transparent",
                      fontFamily: "inherit", transition: "background .1s",
                    }}
                    onMouseEnter={e => { if (!active) e.currentTarget.style.background = "#FAF8F5"; }}
                    onMouseLeave={e => { if (!active) e.currentTarget.style.background = "transparent"; }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                      <span style={{ fontSize: 15, lineHeight: 1, flexShrink: 0 }}>{doc.emoji}</span>
                      <div style={{
                        fontSize: 13, fontWeight: active ? 700 : 500,
                        color: active ? "#D94F0A" : "#1A1916",
                        lineHeight: 1.3,
                      }}>
                        {doc.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}

          {/* Footer */}
          <div style={{ marginTop: "auto", padding: "20px 18px 0", borderTop: "1px solid #F0ECE6" }}>
            <div style={{ fontSize: 11, color: "#C0BAB0", lineHeight: 1.5 }}>
              Docs are always up to date — they live in the same repo as the platform.
            </div>
          </div>
        </div>

        {/* Content area */}
        <div
          id="docs-content"
          style={{
            flex: 1, overflowY: "auto",
            padding: "40px 60px 80px",
            maxWidth: 860,
          }}
        >
          {loading ? (
            <div style={{ color: "#9C978D", fontSize: 14, paddingTop: 20 }}>Loading…</div>
          ) : error ? (
            <div style={{ color: "#DC2626", fontSize: 14, paddingTop: 20 }}>⚠️ {error}</div>
          ) : (
            <RenderBlocks blocks={blocks} />
          )}
        </div>
      </div>
    </div>
  );
}
