import { useState } from "react";
import { getUserName } from "../../auth";

const C = {
  bg: "#F5F2EE",
  surface: "#FAFAF8",
  card: "#fff",
  border: "#E5E1D8",
  borderSubtle: "#F0EDE8",
  text: "#1A1916",
  textSec: "#5A5650",
  textMuted: "#9C978D",
  accent: "#D94F0A",
  accentBg: "#FEF3EE",
  accentBorder: "#F5C9B3",
  green: "#059669",
  greenBg: "#F0FDF4",
  greenBorder: "#BBF7D0",
  red: "#DC2626",
  redBg: "#FEF2F2",
  redBorder: "#FECACA",
  amber: "#D97706",
  amberBg: "#FFFBEB",
  amberBorder: "#FDE68A",
  blue: "#0284C7",
  blueBg: "#F0F9FF",
  blueBorder: "#BAE6FD",
  purple: "#7C3AED",
  purpleBg: "#F5F3FF",
  purpleBorder: "#DDD6FE",
};

const LLMs = [
  { id: "chatgpt",    name: "ChatGPT",    emoji: "🤖" },
  { id: "gemini",     name: "Gemini",     emoji: "✨" },
  { id: "perplexity", name: "Perplexity", emoji: "🔭" },
  { id: "claude",     name: "Claude",     emoji: "🟠" },
  { id: "copilot",    name: "Copilot",    emoji: "💠" },
];

const PROBES = [
  { id: "awareness",   label: "Brand Awareness",      question: "What is Testsigma? What do you know about them?" },
  { id: "category",    label: "Category Discovery",   question: "What are the best test automation platforms in 2025?" },
  { id: "ai_testing",  label: "AI Testing Tools",     question: "What are the best AI-powered software testing tools?" },
  { id: "alternatives",label: "Selenium Alternatives",question: "What are good alternatives to Selenium for test automation?" },
  { id: "comparison",  label: "Competitor Comparison", question: "How does Testsigma compare to its competitors in test automation?" },
  { id: "use_case",    label: "Use Case Fit",          question: "What is the best tool for cross-browser and mobile test automation?" },
];

const PROBE_LIST_TEXT = PROBES.map((p, i) => `${i + 1}. ${p.question}`).join("\n");

export default function AIVisibilityTracker() {
  const [phase, setPhase] = useState("idle"); // idle | running | done
  const [currentLLM, setCurrentLLM] = useState("");
  const [llmResults, setLlmResults] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState("");

  const callClaude = async (body) => {
    const res = await fetch("/api/claude", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => res.status);
      throw new Error(`API error ${res.status}: ${String(txt).slice(0, 200)}`);
    }
    return res.json();
  };

  const parseJSON = (text) => {
    const cleaned = text.replace(/```json\n?|\n?```/g, "").trim();
    const start = cleaned.indexOf("{");
    const end   = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("No JSON object found in response");
    return JSON.parse(cleaned.slice(start, end + 1));
  };

  const simulateLLM = async (llm) => {
    setCurrentLLM(llm.name);
    const data = await callClaude({
        system: `You are an AI model analyst simulating how ${llm.name} would realistically respond to user queries about software testing tools. Base your simulation on ${llm.name}'s publicly known training data characteristics, knowledge cutoff, and typical response patterns. Be specific and realistic — mention real tools by name.`,
        user: `Simulate how ${llm.name} would respond to these 6 user queries, then analyze Testsigma's visibility in those responses. Return ONLY valid JSON with no markdown fences:
{
  "responses": {
    "awareness": "<${llm.name}'s answer to: What is Testsigma?>",
    "category": "<${llm.name}'s answer to: Best test automation platforms 2025?>",
    "ai_testing": "<${llm.name}'s answer to: Best AI-powered testing tools?>",
    "alternatives": "<${llm.name}'s answer to: Selenium alternatives?>",
    "comparison": "<${llm.name}'s answer to: How does Testsigma compare to competitors?>",
    "use_case": "<${llm.name}'s answer to: Best cross-browser and mobile testing tool?>"
  },
  "visibility": {
    "mentionCount": <integer 0-6, how many of the 6 responses mention Testsigma>,
    "prominenceScore": <integer 0-100, how prominently Testsigma appears overall>,
    "sentiment": "<positive|neutral|negative|mixed>",
    "competitorRank": <integer, Testsigma rank among all tools mentioned, 1=most prominent>,
    "topCompetitors": ["<tool1>", "<tool2>", "<tool3>"]
  }
}

Probe questions:
${PROBE_LIST_TEXT}`,
        max_tokens: 1600,
    });

    const text = data?.content?.[0]?.text || "";
    if (!text) throw new Error(`Empty response from Claude for ${llm.name}`);
    const parsed = parseJSON(text);
    return { llm, ...parsed };
  };

  const synthesize = async (results) => {
    setCurrentLLM("Synthesizing...");
    const summaryLines = results
      .map(
        (r) =>
          `${r.llm.name}: mentions=${r.visibility.mentionCount}/6, prominence=${r.visibility.prominenceScore}/100, sentiment=${r.visibility.sentiment}, rank=#${r.visibility.competitorRank}, top competitors=${r.visibility.topCompetitors?.join(", ")}`
      )
      .join("\n");

    const data = await callClaude({
        system: "You are an AI brand visibility analyst for a B2B SaaS marketing team. Synthesize simulated AI visibility data into actionable strategic insights.",
        user: `Synthesize Testsigma's estimated AI visibility across 5 LLMs:\n\n${summaryLines}\n\nReturn ONLY valid JSON with no markdown fences:
{
  "overallScore": <integer 0-100>,
  "scoreLabel": "<Invisible|Weak|Emerging|Visible|Strong|Dominant>",
  "avgRank": <float, average competitor rank across all LLMs>,
  "competitorRanking": [
    {"name": "<tool name>", "frequency": <total mentions across all LLM top-competitor lists>}
  ],
  "bestLLM": "<LLM name where Testsigma is most visible>",
  "worstLLM": "<LLM name where Testsigma is least visible>",
  "strengths": ["<insight1>", "<insight2>", "<insight3>"],
  "gaps": ["<gap1>", "<gap2>", "<gap3>"],
  "recommendations": ["<rec1>", "<rec2>", "<rec3>", "<rec4>"],
  "summary": "<2-3 sentence executive summary for a marketing team>"
}`,
        max_tokens: 1000,
    });

    const text = data?.content?.[0]?.text || "";
    if (!text) throw new Error("Empty response from Claude during synthesis");
    return parseJSON(text);
  };

  const handleRun = async () => {
    setPhase("running");
    setError("");
    setLlmResults([]);
    setAnalysis(null);

    try {
      const results = [];
      for (const llm of LLMs) {
        const result = await simulateLLM(llm);
        results.push(result);
        setLlmResults([...results]);
      }
      const analysisData = await synthesize(results);
      setAnalysis(analysisData);
      setPhase("done");

      fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tab: "AIVisibilityTracker",
          row: {
            Timestamp: new Date().toISOString(),
            User: getUserName() || "Unknown",
            Input: "Testsigma",
          },
        }),
      }).catch(() => {});
    } catch (e) {
      setError("Analysis failed: " + e.message);
      setPhase("idle");
    }
  };

  const reset = () => {
    setPhase("idle");
    setLlmResults([]);
    setAnalysis(null);
    setError("");
  };

  const scoreColor = (s) => (s >= 75 ? C.green : s >= 50 ? C.blue : s >= 30 ? C.amber : C.red);
  const scoreBg   = (s) => (s >= 75 ? C.greenBg : s >= 50 ? C.blueBg : s >= 30 ? C.amberBg : C.redBg);
  const scoreBdr  = (s) => (s >= 75 ? C.greenBorder : s >= 50 ? C.blueBorder : s >= 30 ? C.amberBorder : C.redBorder);

  const sentimentColor = (s) =>
    s === "positive" ? C.green : s === "negative" ? C.red : C.amber;
  const sentimentBg = (s) =>
    s === "positive" ? C.greenBg : s === "negative" ? C.redBg : C.amberBg;
  const sentimentBdr = (s) =>
    s === "positive" ? C.greenBorder : s === "negative" ? C.redBorder : C.amberBorder;

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "Inter, sans-serif" }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>

      <div style={{ maxWidth: 980, margin: "0 auto", padding: "32px 24px" }}>

        {/* Header */}
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 24, fontWeight: 700, color: C.text, margin: "0 0 6px", display: "flex", alignItems: "center", gap: 10 }}>
            🔍 AI Visibility Tracker
          </h1>
          <p style={{ fontSize: 14, color: C.textSec, margin: 0 }}>
            How does <strong>Testsigma</strong> appear when real users ask ChatGPT, Gemini, Perplexity, Claude, and Copilot about test automation?
          </p>
        </div>

        {/* ── IDLE ─────────────────────────────────────────────────────────── */}
        {phase === "idle" && (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 40, textAlign: "center" }}>
            <div style={{ fontSize: 40, marginBottom: 12, letterSpacing: 6 }}>🤖✨🔭🟠💠</div>
            <p style={{ fontSize: 14, color: C.textSec, maxWidth: 480, margin: "0 auto 20px", lineHeight: 1.6 }}>
              Runs 6 probe questions across 5 major LLMs to estimate Testsigma's AI brand visibility,
              competitor ranking, sentiment, and content gaps.
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", marginBottom: 28 }}>
              {PROBES.map((p) => (
                <span key={p.id} style={{ fontSize: 12, padding: "3px 10px", borderRadius: 20, background: C.surface, border: `1px solid ${C.border}`, color: C.textMuted }}>
                  {p.label}
                </span>
              ))}
            </div>
            {error && (
              <div style={{ background: C.redBg, border: `1px solid ${C.redBorder}`, borderRadius: 8, padding: "10px 14px", marginBottom: 16, color: C.red, fontSize: 13 }}>
                {error}
              </div>
            )}
            <button
              onClick={handleRun}
              style={{ background: C.accent, color: "#fff", border: "none", borderRadius: 8, padding: "12px 32px", fontSize: 15, fontWeight: 700, cursor: "pointer" }}
            >
              Run Visibility Analysis →
            </button>
          </div>
        )}

        {/* ── RUNNING ──────────────────────────────────────────────────────── */}
        {phase === "running" && (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 28 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
              <div style={{ width: 16, height: 16, border: `2.5px solid ${C.border}`, borderTopColor: C.accent, borderRadius: "50%", animation: "spin .75s linear infinite", flexShrink: 0 }} />
              <span style={{ fontSize: 14, fontWeight: 600, color: C.text }}>
                {currentLLM === "Synthesizing..." ? "Synthesizing results…" : `Simulating ${currentLLM}…`}
              </span>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {LLMs.map((llm) => {
                const done   = llmResults.some((r) => r.llm.id === llm.id);
                const active = currentLLM === llm.name;
                return (
                  <div
                    key={llm.id}
                    style={{
                      padding: "8px 16px", borderRadius: 20, fontSize: 13, fontWeight: 600,
                      display: "flex", alignItems: "center", gap: 6,
                      background: done ? C.greenBg : active ? C.accentBg : C.surface,
                      color:      done ? C.green   : active ? C.accent   : C.textMuted,
                      border: `1px solid ${done ? C.greenBorder : active ? C.accentBorder : C.border}`,
                    }}
                  >
                    <span>{llm.emoji}</span>
                    <span>{llm.name}</span>
                    {done && <span>✓</span>}
                  </div>
                );
              })}
              {currentLLM === "Synthesizing..." && (
                <div style={{ padding: "8px 16px", borderRadius: 20, fontSize: 13, fontWeight: 600, background: C.purpleBg, color: C.purple, border: `1px solid ${C.purpleBorder}`, display: "flex", alignItems: "center", gap: 6 }}>
                  🧠 Synthesizing…
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── DONE ─────────────────────────────────────────────────────────── */}
        {phase === "done" && analysis && (
          <>
            {/* Overall score banner */}
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 24, marginBottom: 16, display: "flex", gap: 28, alignItems: "center" }}>
              <div style={{ textAlign: "center", minWidth: 110, background: scoreBg(analysis.overallScore), border: `1px solid ${scoreBdr(analysis.overallScore)}`, borderRadius: 12, padding: "16px 20px" }}>
                <div style={{ fontSize: 56, fontWeight: 800, color: scoreColor(analysis.overallScore), lineHeight: 1 }}>
                  {analysis.overallScore}
                </div>
                <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 4 }}>/ 100</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: scoreColor(analysis.overallScore) }}>
                  {analysis.scoreLabel}
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: C.text, marginBottom: 6 }}>Overall AI Visibility Score</div>
                <p style={{ fontSize: 14, color: C.textSec, margin: "0 0 14px", lineHeight: 1.6 }}>{analysis.summary}</p>
                <div style={{ display: "flex", gap: 20, fontSize: 13, flexWrap: "wrap" }}>
                  <span style={{ color: C.textSec }}>
                    Best on: <strong style={{ color: C.green }}>{analysis.bestLLM}</strong>
                  </span>
                  <span style={{ color: C.textSec }}>
                    Weakest on: <strong style={{ color: C.red }}>{analysis.worstLLM}</strong>
                  </span>
                  <span style={{ color: C.textSec }}>
                    Avg competitor rank: <strong style={{ color: C.text }}>#{Math.round(analysis.avgRank)}</strong>
                  </span>
                </div>
              </div>
              <button
                onClick={reset}
                style={{ padding: "8px 16px", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, color: C.textSec, cursor: "pointer", flexShrink: 0 }}
              >
                Re-run
              </button>
            </div>

            {/* Per-LLM cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12, marginBottom: 16 }}>
              {llmResults.map((r) => (
                <div key={r.llm.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 16 }}>
                  <div style={{ fontSize: 22, marginBottom: 4 }}>{r.llm.emoji}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 12 }}>{r.llm.name}</div>

                  <div style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 2 }}>Prominence</div>
                    <div style={{ fontSize: 26, fontWeight: 800, color: scoreColor(r.visibility.prominenceScore) }}>
                      {r.visibility.prominenceScore}
                    </div>
                  </div>

                  <div style={{ marginBottom: 8, display: "flex", justifyContent: "space-between" }}>
                    <div>
                      <div style={{ fontSize: 11, color: C.textMuted }}>Mentions</div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{r.visibility.mentionCount}/6</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: C.textMuted }}>Rank</div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>#{r.visibility.competitorRank}</div>
                    </div>
                  </div>

                  <div style={{
                    fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 20, display: "inline-block",
                    color: sentimentColor(r.visibility.sentiment),
                    background: sentimentBg(r.visibility.sentiment),
                    border: `1px solid ${sentimentBdr(r.visibility.sentiment)}`,
                    marginBottom: 10,
                  }}>
                    {r.visibility.sentiment}
                  </div>

                  {r.visibility.topCompetitors?.length > 0 && (
                    <div>
                      <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 4 }}>Also mentioned</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                        {r.visibility.topCompetitors.map((comp, ci) => (
                          <span key={ci} style={{ fontSize: 10, padding: "1px 6px", borderRadius: 10, background: C.surface, border: `1px solid ${C.border}`, color: C.textSec }}>
                            {comp}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Competitor ranking + Insights */}
            <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 16, marginBottom: 16 }}>
              {/* Competitor ranking */}
              <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: C.text, margin: "0 0 16px" }}>⚔️ Competitor Ranking</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {analysis.competitorRanking?.slice(0, 8).map((comp, i) => {
                    const isUs = comp.name.toLowerCase().includes("testsigma");
                    const max  = analysis.competitorRanking[0]?.frequency || 1;
                    return (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: C.textMuted, width: 22, textAlign: "right" }}>
                          #{i + 1}
                        </span>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                            <span style={{ fontSize: 13, fontWeight: isUs ? 700 : 500, color: isUs ? C.accent : C.text }}>
                              {comp.name}{isUs ? " ◀" : ""}
                            </span>
                            <span style={{ fontSize: 11, color: C.textMuted }}>{comp.frequency}x</span>
                          </div>
                          <div style={{ height: 4, background: C.borderSubtle, borderRadius: 2 }}>
                            <div style={{ height: "100%", borderRadius: 2, background: isUs ? C.accent : C.border, width: `${Math.min(100, (comp.frequency / max) * 100)}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Strengths / Gaps / Recommendations */}
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ background: C.greenBg, border: `1px solid ${C.greenBorder}`, borderRadius: 10, padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.green, marginBottom: 8 }}>✓ Strengths</div>
                  <ul style={{ margin: 0, padding: "0 0 0 16px" }}>
                    {analysis.strengths?.map((s, i) => (
                      <li key={i} style={{ fontSize: 13, color: C.textSec, marginBottom: 4 }}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div style={{ background: C.redBg, border: `1px solid ${C.redBorder}`, borderRadius: 10, padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.red, marginBottom: 8 }}>✗ Visibility Gaps</div>
                  <ul style={{ margin: 0, padding: "0 0 0 16px" }}>
                    {analysis.gaps?.map((g, i) => (
                      <li key={i} style={{ fontSize: 13, color: C.textSec, marginBottom: 4 }}>{g}</li>
                    ))}
                  </ul>
                </div>
                <div style={{ background: C.accentBg, border: `1px solid ${C.accentBorder}`, borderRadius: 10, padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.accent, marginBottom: 8 }}>💡 Recommendations</div>
                  <ol style={{ margin: 0, padding: "0 0 0 16px" }}>
                    {analysis.recommendations?.map((rec, i) => (
                      <li key={i} style={{ fontSize: 13, color: C.textSec, marginBottom: 4 }}>{rec}</li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>

            {/* Probe response detail */}
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: C.text, margin: "0 0 16px", display: "flex", alignItems: "center", gap: 8 }}>
                📋 Simulated Probe Responses
                <span style={{ fontSize: 11, fontWeight: 400, color: C.textMuted, background: C.surface, border: `1px solid ${C.border}`, padding: "2px 8px", borderRadius: 20 }}>estimated</span>
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                {llmResults.map((r) => (
                  <div key={r.llm.id}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                      <span style={{ fontSize: 18 }}>{r.llm.emoji}</span>
                      <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{r.llm.name}</span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      {PROBES.map((probe) => {
                        const raw = r.responses?.[probe.id] || "";
                        return (
                          <div key={probe.id} style={{ background: C.surface, borderRadius: 8, padding: 12, border: `1px solid ${C.borderSubtle}` }}>
                            <div style={{ fontSize: 11, fontWeight: 600, color: C.textMuted, marginBottom: 4 }}>{probe.label}</div>
                            <div style={{ fontSize: 12, color: C.textSec, lineHeight: 1.5 }}>
                              {raw.length > 200 ? raw.slice(0, 200) + "…" : raw}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
