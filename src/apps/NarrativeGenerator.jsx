import { useState } from "react";
import { getUserName } from "../auth";

// ─── Design tokens ────────────────────────────────────────────────────────────
const C = {
  bg:       "#0B0A08",
  surface:  "#1C1A17",
  border:   "#2E2C28",
  text:     "#F0EDE6",
  muted:    "#6B6760",
  subtle:   "#9C978D",
  accent:   "#D94F0A",
  accentBg: "rgba(217,79,10,0.10)",
  green:    "#22C55E",
  greenBg:  "rgba(34,197,94,0.08)",
};

// ─── Narrative sections ───────────────────────────────────────────────────────
const SECTIONS = [
  { key: "execSummary",      label: "Executive Summary",   icon: "📋", hint: "2–3 sentence overview of why this account and Testsigma are a fit." },
  { key: "problemStatement", label: "Problem Statement",   icon: "🔴", hint: "What pain are they living with today? Be specific to their situation." },
  { key: "challenges",       label: "Discovery Insights",  icon: "🔍", hint: "Key challenges heard — from Gong calls and Attive data. 4–6 bullet points." },
  { key: "whyNow",           label: "Why Now",             icon: "⏱️", hint: "3 reasons this is the right moment. Urgency drivers, market timing, internal triggers." },
  { key: "whyTestsigma",     label: "Why Testsigma",       icon: "✅", hint: "Specific reasons Testsigma solves their problem better than the status quo." },
  { key: "roi",              label: "ROI & Value",         icon: "💰", hint: "Quantified value where possible. Time saved, cost avoided, velocity gained." },
  { key: "nextSteps",        label: "Next Steps",          icon: "🚀", hint: "3–4 concrete steps. Be specific about owners and timelines." },
];

export default function NarrativeGenerator() {
  const userName = getUserName();

  // ── Step state ──
  const [step, setStep] = useState(1); // 1 = input, 2 = narrative, 3 = done

  // ── Step 1: account input ──
  const [accountName, setAccountName] = useState("");
  const [repName,     setRepName]     = useState(userName || "");
  const [fetching,    setFetching]    = useState(false);
  const [fetchError,  setFetchError]  = useState("");
  const [sourceData,  setSourceData]  = useState(null); // { gong, attive }

  // ── Step 2: narrative ──
  const [generating,  setGenerating]  = useState(false);
  const [narrative,   setNarrative]   = useState({
    execSummary: "", problemStatement: "", challenges: "",
    whyNow: "", whyTestsigma: "", roi: "", nextSteps: "",
  });
  const [activeSection, setActiveSection] = useState("execSummary");

  // ── Step 3: deck ──
  const [downloading, setDownloading] = useState(false);
  const [deckError,   setDeckError]   = useState("");

  // ── Fetch data ──────────────────────────────────────────────────────────────
  const handleFetch = async () => {
    if (!accountName.trim()) return;
    setFetching(true); setFetchError("");

    try {
      const [gongRes, attiveRes] = await Promise.all([
        fetch(`/api/gong?account=${encodeURIComponent(accountName)}&days=180`).then(r => r.json()),
        fetch(`/api/attive-data?accountName=${encodeURIComponent(accountName)}&view=narrative`).then(r => r.json()).catch(() => null),
      ]);

      setSourceData({ gong: gongRes, attive: attiveRes });
      setStep(2);

      // Immediately kick off generation
      await generateNarrative(gongRes, attiveRes);

    } catch (e) {
      setFetchError("Failed to fetch account data. Try again.");
    } finally {
      setFetching(false);
    }
  };

  // ── Generate narrative with Claude ─────────────────────────────────────────
  const generateNarrative = async (gong, attive) => {
    setGenerating(true);

    const gongContext = gong?.found
      ? `Gong data (${gong.callCount} calls):\n${JSON.stringify(gong.preFilled, null, 2)}`
      : "No Gong calls found for this account.";

    const attiveContext = attive?.overview
      ? `Attive data:\nOverview: ${attive.overview}\nPain points: ${attive.painPoints}\nTech stack: ${attive.competitive}\nConversations: ${attive.conversations}`
      : "No Attive data found for this account.";

    const systemPrompt = `You are a world-class sales strategist for Testsigma, an AI-native test automation platform.
Your job is to generate a tight, compelling sales narrative for a specific account based on discovery data.

Testsigma key facts:
- AI-native platform with Atto agent that auto-generates, heals, and maintains tests
- Covers web, mobile, API, and Salesforce — one platform
- No-code / low-code — any team member can build tests
- Reduces test maintenance by up to 80%
- Competes with: Selenium, Playwright, Cypress, Tosca, UFT, TestComplete
- Customers include enterprise and mid-market engineering and QA teams

Generate a structured narrative with EXACTLY these 7 sections. Each section should be 3–6 bullet points or 2–4 sentences. Be specific, confident, and avoid generic filler.

Return ONLY valid JSON in this exact format:
{
  "execSummary": "...",
  "problemStatement": "...",
  "challenges": "...",
  "whyNow": "...",
  "whyTestsigma": "...",
  "roi": "...",
  "nextSteps": "..."
}`;

    const userPrompt = `Account: ${accountName}

${gongContext}

${attiveContext}

Generate the full sales narrative for this account. Use specific details from the data above wherever possible. If data is missing, infer from the account name and make reasonable assumptions — but flag assumptions clearly.`;

    try {
      const res = await fetch("/api/claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ system: systemPrompt, user: userPrompt, max_tokens: 2000 }),
      });
      const data = await res.json();
      const raw = data.content?.[0]?.text || data.raw || "";

      // Parse JSON from Claude response
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        setNarrative(prev => ({ ...prev, ...parsed }));
      } else {
        console.error("Could not parse JSON from Claude response:", raw.slice(0, 200));
      }
    } catch (e) {
      console.error("Narrative generation failed:", e);
    } finally {
      setGenerating(false);
    }
  };

  // ── Regenerate a single section ─────────────────────────────────────────────
  const regenerateSection = async (sectionKey) => {
    const section = SECTIONS.find(s => s.key === sectionKey);
    setGenerating(true);

    try {
      const res = await fetch("/api/claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: `You are a world-class sales strategist for Testsigma, an AI-native test automation platform. Rewrite just the "${section.label}" section of a sales narrative. Return only the content for that section — no labels, no JSON, just the text. Use bullet points where appropriate.`,
          user: `Account: ${accountName}\n\nCurrent narrative context:\n${JSON.stringify(narrative, null, 2)}\n\nRewrite the "${section.label}" section. Hint: ${section.hint}`,
          max_tokens: 500,
        }),
      });
      const data = await res.json();
      const text = data.content?.[0]?.text || data.raw || "";
      setNarrative(prev => ({ ...prev, [sectionKey]: text.trim() }));
    } catch (e) {
      console.error("Regenerate failed:", e);
    } finally {
      setGenerating(false);
    }
  };

  // ── Download PPTX ───────────────────────────────────────────────────────────
  const handleDownload = async () => {
    setDownloading(true); setDeckError("");

    try {
      const res = await fetch("/api/narrative-pptx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountName, repName, narrative }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "PPTX generation failed");
      }

      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = `Testsigma - ${accountName}.pptx`;
      a.click();
      URL.revokeObjectURL(url);

      // Log analytics
      fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tab: "NarrativeGenerator",
          row: { Timestamp: new Date().toISOString(), User: userName, Input: accountName },
        }),
      }).catch(() => {});

      setStep(3);
    } catch (e) {
      setDeckError(e.message || "Failed to generate deck.");
    } finally {
      setDownloading(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "'Plus Jakarta Sans', sans-serif", color: C.text }}>
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "48px 24px" }}>

        {/* ── Header ── */}
        <div style={{ marginBottom: 40 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", color: C.accent, marginBottom: 8 }}>
            Sales Tool
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 800, margin: "0 0 8px", letterSpacing: "-0.5px" }}>
            Narrative Generator
          </h1>
          <p style={{ fontSize: 14, color: C.muted, margin: 0, lineHeight: 1.6 }}>
            Pull from Gong and Attive, generate a tailored account narrative, and download a ready-to-present deck.
          </p>
        </div>

        {/* ── Step indicators ── */}
        <div style={{ display: "flex", gap: 8, marginBottom: 32 }}>
          {[
            { n: 1, label: "Account" },
            { n: 2, label: "Narrative" },
            { n: 3, label: "Download" },
          ].map(s => (
            <div key={s.n} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{
                width: 28, height: 28, borderRadius: "50%",
                background: step >= s.n ? C.accent : "rgba(255,255,255,0.06)",
                border: `1.5px solid ${step >= s.n ? C.accent : C.border}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12, fontWeight: 700, color: step >= s.n ? "#fff" : C.muted,
                flexShrink: 0,
              }}>{step > s.n ? "✓" : s.n}</div>
              <span style={{ fontSize: 13, fontWeight: step === s.n ? 700 : 400, color: step >= s.n ? C.text : C.muted }}>
                {s.label}
              </span>
              {s.n < 3 && <div style={{ width: 32, height: 1, background: C.border, marginLeft: 4 }} />}
            </div>
          ))}
        </div>

        {/* ══════════════ STEP 1: Account input ══════════════ */}
        {step === 1 && (
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: 28 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".5px", textTransform: "uppercase", color: C.subtle, marginBottom: 20 }}>
              Account details
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
              <div>
                <label style={labelStyle}>Account name *</label>
                <input
                  type="text"
                  placeholder="e.g. Stripe, Figma, Atlassian"
                  value={accountName}
                  onChange={e => setAccountName(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleFetch()}
                  style={inputStyle}
                  autoFocus
                />
              </div>
              <div>
                <label style={labelStyle}>Your name <span style={{ color: C.muted, fontWeight: 400 }}>(for the deck)</span></label>
                <input
                  type="text"
                  placeholder="e.g. Sarah Chen"
                  value={repName}
                  onChange={e => setRepName(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>

            {fetchError && (
              <div style={{ ...errorBox, marginBottom: 16 }}>{fetchError}</div>
            )}

            <button
              onClick={handleFetch}
              disabled={fetching || !accountName.trim()}
              style={primaryBtn(fetching || !accountName.trim())}
            >
              {fetching ? "Pulling data…" : "Generate narrative →"}
            </button>

            <div style={{ marginTop: 16, fontSize: 12, color: C.muted }}>
              Pulls from Gong (last 6 months) and Attive KB, then generates your narrative with Claude.
            </div>
          </div>
        )}

        {/* ══════════════ STEP 2: Narrative editor ══════════════ */}
        {step === 2 && (
          <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 16 }}>

            {/* Section sidebar */}
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {SECTIONS.map(s => {
                const filled = narrative[s.key]?.length > 10;
                const active = activeSection === s.key;
                return (
                  <button
                    key={s.key}
                    onClick={() => setActiveSection(s.key)}
                    style={{
                      padding: "10px 14px",
                      borderRadius: 9,
                      border: active ? `1.5px solid rgba(217,79,10,0.4)` : `1px solid ${C.border}`,
                      background: active ? C.accentBg : "transparent",
                      color: active ? C.text : C.muted,
                      fontSize: 13, fontWeight: active ? 700 : 400,
                      cursor: "pointer", textAlign: "left",
                      display: "flex", alignItems: "center", gap: 8,
                      fontFamily: "inherit", transition: "all .12s",
                    }}
                  >
                    <span>{s.icon}</span>
                    <span style={{ flex: 1 }}>{s.label}</span>
                    {filled && <span style={{ fontSize: 9, color: C.green }}>●</span>}
                  </button>
                );
              })}

              {/* Source data summary */}
              {sourceData && (
                <div style={{ marginTop: 16, padding: "12px 14px", background: "rgba(255,255,255,0.02)", border: `1px solid ${C.border}`, borderRadius: 9 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: C.subtle, textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 8 }}>
                    Data pulled
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, lineHeight: 1.7 }}>
                    {sourceData.gong?.found
                      ? `✅ Gong: ${sourceData.gong.callCount} calls`
                      : "⚠️ No Gong calls"}
                    <br />
                    {sourceData.attive?.overview
                      ? "✅ Attive: data found"
                      : "⚠️ No Attive data"}
                  </div>
                </div>
              )}
            </div>

            {/* Active section editor */}
            <div>
              {SECTIONS.filter(s => s.key === activeSection).map(s => (
                <div key={s.key} style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: 24 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: C.text }}>
                        {s.icon} {s.label}
                      </div>
                      <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{s.hint}</div>
                    </div>
                    <button
                      onClick={() => regenerateSection(s.key)}
                      disabled={generating}
                      style={{
                        padding: "6px 14px", borderRadius: 7, fontSize: 12, fontWeight: 600,
                        border: `1px solid ${C.border}`, background: "transparent",
                        color: generating ? C.muted : C.subtle,
                        cursor: generating ? "not-allowed" : "pointer",
                        fontFamily: "inherit", transition: "all .12s",
                        flexShrink: 0,
                      }}
                    >
                      {generating ? "…" : "↺ Regenerate"}
                    </button>
                  </div>

                  {generating && !narrative[s.key] ? (
                    <div style={{ padding: "40px 0", textAlign: "center", color: C.muted, fontSize: 13 }}>
                      ✨ Generating with Claude…
                    </div>
                  ) : (
                    <textarea
                      value={narrative[s.key]}
                      onChange={e => setNarrative(prev => ({ ...prev, [s.key]: e.target.value }))}
                      placeholder={generating ? "Generating…" : `Write or paste ${s.label} here…`}
                      rows={10}
                      style={{
                        width: "100%", padding: "12px",
                        background: "#111009", border: `1.5px solid ${C.border}`,
                        borderRadius: 8, fontFamily: "inherit", fontSize: 13,
                        color: C.text, outline: "none", resize: "vertical",
                        lineHeight: 1.7, boxSizing: "border-box",
                      }}
                    />
                  )}
                </div>
              ))}

              {/* Navigation + generate button */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
                <button
                  onClick={() => setStep(1)}
                  style={{
                    padding: "9px 18px", borderRadius: 8, fontSize: 13,
                    border: `1px solid ${C.border}`, background: "transparent",
                    color: C.muted, cursor: "pointer", fontFamily: "inherit",
                  }}
                >
                  ← Back
                </button>

                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  {generating && (
                    <span style={{ fontSize: 12, color: C.muted }}>Generating sections…</span>
                  )}
                  {deckError && (
                    <span style={{ fontSize: 12, color: "#F87171" }}>{deckError}</span>
                  )}
                  <button
                    onClick={handleDownload}
                    disabled={downloading || generating}
                    style={primaryBtn(downloading || generating)}
                  >
                    {downloading ? "Building deck…" : "⬇ Download PPTX"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════ STEP 3: Done ══════════════ */}
        {step === 3 && (
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: 48, textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🎉</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: C.text, marginBottom: 8 }}>
              Deck downloaded
            </div>
            <div style={{ fontSize: 14, color: C.muted, marginBottom: 32, lineHeight: 1.6 }}>
              <strong style={{ color: C.text }}>Testsigma - {accountName}.pptx</strong> is in your Downloads folder.
              <br />Open in PowerPoint or upload to Google Slides.
            </div>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <button
                onClick={() => { setStep(2); setDeckError(""); }}
                style={{
                  padding: "10px 22px", borderRadius: 8, fontSize: 14, fontWeight: 600,
                  border: `1px solid ${C.border}`, background: "transparent",
                  color: C.subtle, cursor: "pointer", fontFamily: "inherit",
                }}
              >
                ← Edit narrative
              </button>
              <button
                onClick={() => {
                  setStep(1); setAccountName(""); setRepName(userName || "");
                  setSourceData(null); setNarrative({ execSummary: "", problemStatement: "", challenges: "", whyNow: "", whyTestsigma: "", roi: "", nextSteps: "" });
                }}
                style={primaryBtn(false)}
              >
                Start new account →
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

// ─── Shared styles ─────────────────────────────────────────────────────────────
const labelStyle = {
  fontSize: 12, fontWeight: 600, color: "#9C978D",
  display: "block", marginBottom: 6,
};

const inputStyle = {
  width: "100%", padding: "10px 12px",
  background: "#111009", border: "1.5px solid #2E2C28",
  borderRadius: 8, fontFamily: "'Plus Jakarta Sans', sans-serif",
  fontSize: 14, color: "#F0EDE6", outline: "none",
  boxSizing: "border-box",
};

const errorBox = {
  background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)",
  borderRadius: 8, padding: "10px 14px", fontSize: 13, color: "#FCA5A5",
};

const primaryBtn = (disabled) => ({
  padding: "11px 24px", borderRadius: 8, fontSize: 14, fontWeight: 700,
  background: disabled ? "#2E2C28" : "#D94F0A",
  border: "none", color: disabled ? "#6B6760" : "#fff",
  cursor: disabled ? "not-allowed" : "pointer",
  fontFamily: "inherit", transition: "all .15s",
  opacity: disabled ? 0.7 : 1,
});
