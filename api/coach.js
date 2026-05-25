// api/coach.js — Gong transcript coaching via Claude
// Called once per Gong call. Returns structured coaching JSON.

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const { callId, title, started, rep } = req.body || {};
  if (!callId) return res.status(400).json({ error: "callId required" });

  const GONG_ACCESS_KEY = process.env.GONG_ACCESS_KEY;
  const GONG_SECRET     = process.env.GONG_SECRET;
  const ANTHROPIC_KEY   = process.env.ANTHROPIC_KEY;

  if (!GONG_ACCESS_KEY || !GONG_SECRET || !ANTHROPIC_KEY) {
    return res.status(500).json({ error: "Missing env vars" });
  }

  // ── 1. Fetch Gong transcript ──────────────────────────────────────────────
  let transcript = "";
  try {
    const authHeader = "Basic " + Buffer.from(`${GONG_ACCESS_KEY}:${GONG_SECRET}`).toString("base64");
    const tRes = await fetch("https://api.gong.io/v2/calls/transcript", {
      method: "POST",
      headers: { "Authorization": authHeader, "Content-Type": "application/json" },
      body: JSON.stringify({ filter: { callIds: [callId] } }),
    });
    const tData = await tRes.json();
    const callTranscripts = tData?.callTranscripts || [];
    if (callTranscripts.length === 0) return res.status(200).json({ skip: true, reason: "no transcript" });

    // Build readable transcript from speaker turns
    const turns = callTranscripts[0]?.transcript || [];
    transcript = turns
      .map(turn => {
        const speaker = turn.speakerName || turn.speakerId || "Unknown";
        const words = (turn.sentences || []).map(s => s.text).join(" ");
        return `${speaker}: ${words}`;
      })
      .filter(t => t.trim().length > 10)
      .join("\n");

    if (transcript.length < 200) return res.status(200).json({ skip: true, reason: "transcript too short" });
  } catch (e) {
    return res.status(200).json({ skip: true, reason: "transcript fetch failed", detail: e.message });
  }

  // Truncate to ~6000 chars to stay well within context
  const truncated = transcript.length > 6000 ? transcript.slice(0, 6000) + "\n[transcript truncated]" : transcript;

  // ── 2. Run Claude coaching ────────────────────────────────────────────────
  const SYSTEM = `You are a senior sales coach at Testsigma, reviewing recorded Gong calls.

TESTSIGMA PLAYBOOK CONTEXT:
- Core positioning: "Release confidence at scale" — Testsigma is the only purpose-built QA platform that unifies web + mobile (real devices) + API + Salesforce testing with an AI-first TMS.
- AI engine is Atto. Copilot is the tester-facing interface. Seven Atto agents: Sprint Planner, Generator, Automator, Executor, Healer, Analyzer, Bug Reporter.
- Self-healing benchmark: 530,863 production instances, 83.6% success rate, 3.7% false positive rate — only vendor to publish this.
- Core competitive narrative: "Claude helps a developer run one test. Testsigma gives your team release confidence."
- Two Claude threat patterns: (1) Claude Code + Playwright = fragmented toolchain story, (2) Claude Cowork = expensive manual testing reframe.
- Key differentiators: no-code QA ownership, intent-based execution (no locators), parallel execution at scale, CI/CD autonomy, AI-first TMS out of the box.
- Strong discovery questions probe: release process, mobile testing gaps, who owns quality, test suite size, locator maintenance pain, tool sprawl.
- Winning objection handles: "cutting budget" → platform consolidation ROI; "we use open source" → fragmented toolchain cost; "AI handles it" → scale gap + no release confidence.
- ICP: mid-market to enterprise, 100+ person eng orgs, multiple platforms, QA team owns quality.
- G2 Leader Fall 2025, 4.5/5 rating.

YOUR TASK:
Review this Gong call transcript and produce coaching output that is genuinely useful to read.

RATING SCALE:
- "Strong": Rep ran a purposeful call. Asked at least one good discovery question, handled the conversation with confidence, moved toward a next step. Default to Strong when in doubt.
- "Solid": Rep was present but passive. No discovery, no positioning, no clear next step.

CATEGORIES (pick one that best fits):
- "Objection Handle" — rep navigated a hard pushback well
- "Discovery" — rep asked sharp questions that uncovered real pain
- "Close" — rep drove to a committed next step with urgency
- "Overall" — consistently good throughout

CONTENT RULES — critical:
- keyMoment: For Strong calls — name the specific thing the rep did well and why it worked. For Solid calls — one concrete coaching tip written as "Next time, when X comes up, try Y." Never write "rep missed opportunity to..." — that is not useful.
- pullQuote: For Strong calls — a verbatim quote showing the rep at their best. For Solid calls — a verbatim prospect quote that reveals an opening the rep could have taken. If no good quote exists, return an empty string.
- Both fields must be specific to this call. No generic observations.

OUTPUT: Return ONLY valid JSON, no markdown, no preamble:
{
  "rating": "Strong" or "Solid",
  "category": "Objection Handle" | "Discovery" | "Close" | "Overall",
  "keyMoment": "Specific, useful sentence as described above.",
  "pullQuote": "Verbatim quote or empty string"
}`;

  try {
    const cRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 400,
        system: SYSTEM,
        messages: [{ role: "user", content: `CALL TITLE: ${title || "Untitled"}\nREP: ${rep || "Unknown"}\n\nTRANSCRIPT:\n${truncated}` }],
      }),
    });

    const cData = await cRes.json();
    const raw = cData.content?.map(b => b.text || "").join("") || "";
    let parsed;
    try {
      parsed = JSON.parse(raw.replace(/```json\n?|```\n?/g, "").trim());
    } catch {
      return res.status(200).json({ skip: true, reason: "parse failed", raw });
    }

    return res.status(200).json({
      callId,
      title: title || "Untitled",
      started,
      rep: rep || "Unknown",
      rating: parsed.rating,
      category: parsed.category,
      keyMoment: parsed.keyMoment,
      pullQuote: parsed.pullQuote,
    });
  } catch (e) {
    return res.status(200).json({ skip: true, reason: "claude failed", detail: e.message });
  }
}
