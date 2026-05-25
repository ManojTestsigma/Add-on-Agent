/**
 * ─── HACKATHON APP TEMPLATE ──────────────────────────────────────────────────
 *
 * HOW TO USE THIS:
 * 1. Copy this file and rename it: src/apps/hackathon/YourAppName.jsx
 * 2. Rename the component below from "TemplateApp" to "YourAppName"
 * 3. Add ONE line to src/hackathon-apps.js (see that file for the format)
 * 4. Push via GitHub Desktop — your app appears at ?hackathon=true
 *
 * Ask Claude Code: "Help me build a hackathon app that does X using the Y API"
 * Claude Code will read CLAUDE.md and know exactly what to do.
 */

import { useState } from "react";
import { getUserName } from "../../auth";

// ─── DESIGN TOKENS (copy these into any app) ─────────────────────────────────
const C = {
  bg:       "#F4F2EE",
  surface:  "#FFFFFF",
  border:   "#E5E1D8",
  border2:  "#F0EDE8",
  text:     "#18160F",
  text2:    "#5A5650",
  muted:    "#9C978D",
  accent:   "#D94F0A",
  accentBg: "#FEF3EE",
};

// ─── YOUR APP ─────────────────────────────────────────────────────────────────
export default function TemplateApp() {
  const userName = getUserName();

  // ── State ──
  const [input,   setInput]   = useState("");
  const [loading, setLoading] = useState(false);
  const [result,  setResult]  = useState(null);
  const [error,   setError]   = useState("");

  // ── Main action ──
  const handleSubmit = async () => {
    if (!input.trim()) return;
    setLoading(true); setError(""); setResult(null);

    try {
      // ── Replace this with your real API call ──────────────────────────────
      // Example: ask Claude something
      const data = await fetch("/api/claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: "You are a helpful Testsigma sales assistant. Be concise.",
          user: input,
          max_tokens: 500,
        }),
      }).then(r => r.json());

      setResult(data.raw || JSON.stringify(data, null, 2));
      // ─────────────────────────────────────────────────────────────────────

      // ── Log usage (always include this) ──────────────────────────────────
      fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tab: "TemplateApp",              // ← change to your app name
          row: {
            Timestamp: new Date().toISOString(),
            User:      userName,
            Input:     input.slice(0, 100),
          },
        }),
      }).catch(() => {});
      // ─────────────────────────────────────────────────────────────────────

    } catch (e) {
      setError("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  // ── Render ──
  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "'Plus Jakarta Sans', sans-serif", color: C.text }}>

      {/* ── Page wrapper ── */}
      <div style={{ maxWidth: 800, margin: "0 auto", padding: "48px 24px" }}>

        {/* ── Header ── */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", color: C.accent, marginBottom: 8 }}>
            Your App Category
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 800, margin: "0 0 8px", letterSpacing: "-0.5px" }}>
            Your App Name
          </h1>
          <p style={{ fontSize: 14, color: C.muted, margin: 0, lineHeight: 1.6 }}>
            One sentence describing what this app does and who it helps.
          </p>
        </div>

        {/* ── Input card ── */}
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 24, marginBottom: 16 }}>
          <label style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", color: C.subtle, display: "block", marginBottom: 8 }}>
            Your input label
          </label>
          <input
            type="text"
            placeholder="e.g. Acme Corp"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleSubmit()}
            style={{
              width: "100%", padding: "11px 13px",
              background: "#FAFAF8", border: `1.5px solid ${C.border}`,
              borderRadius: 8, fontFamily: "inherit", fontSize: 14,
              color: C.text, outline: "none", boxSizing: "border-box",
            }}
          />
          <button
            onClick={handleSubmit}
            disabled={loading || !input.trim()}
            style={{
              marginTop: 12, padding: "11px 24px",
              background: C.accent, border: "none", borderRadius: 8,
              color: "white", fontSize: 14, fontWeight: 700,
              cursor: (loading || !input.trim()) ? "not-allowed" : "pointer",
              opacity: (loading || !input.trim()) ? 0.5 : 1,
              fontFamily: "inherit",
            }}
          >
            {loading ? "Working…" : "Go →"}
          </button>
        </div>

        {/* ── Error ── */}
        {error && (
          <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8, padding: "12px 16px", marginBottom: 16, fontSize: 13, color: "#DC2626" }}>
            {error}
          </div>
        )}

        {/* ── Loading ── */}
        {loading && (
          <div style={{ textAlign: "center", color: C.muted, padding: 48, fontSize: 14 }}>
            Working on it...
          </div>
        )}

        {/* ── Result ── */}
        {result && !loading && (
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 24 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", color: C.subtle, marginBottom: 12 }}>
              Result
            </div>
            <div style={{ fontSize: 14, color: C.text, lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
              {result}
            </div>
          </div>
        )}

        {/* ── Empty state ── */}
        {!result && !loading && !error && (
          <div style={{ textAlign: "center", color: C.muted, padding: 60, fontSize: 14 }}>
            Enter something above to get started.
          </div>
        )}

      </div>
    </div>
  );
}
