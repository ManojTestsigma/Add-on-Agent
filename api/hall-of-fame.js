const { list, put } = require("@vercel/blob");

const CALLS_KEY     = "hall-of-fame/calls.json";
const REACTIONS_KEY = "hall-of-fame/reactions.json";
const CACHE_TTL_MS  = 4 * 60 * 60 * 1000; // 4 hours

const GONG_BASE = "https://api.gong.io/v2";

function gongAuth() {
  const k = process.env.GONG_ACCESS_KEY;
  const s = process.env.GONG_SECRET;
  if (!k || !s) throw new Error("Gong credentials not configured");
  return "Basic " + Buffer.from(`${k}:${s}`).toString("base64");
}

async function readBlob(key) {
  try {
    const { blobs } = await list({ prefix: key });
    if (!blobs.length) return null;
    const r = await fetch(blobs[0].downloadUrl);
    return await r.json();
  } catch { return null; }
}

async function writeBlob(key, data) {
  await put(key, JSON.stringify(data), { access: "public", addRandomSuffix: false });
}

async function fetchGongCalls(auth) {
  const to   = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 10);

  const [callsRes, usersRes] = await Promise.all([
    fetch(`${GONG_BASE}/calls?fromDateTime=${from.toISOString()}&toDateTime=${to.toISOString()}`, {
      headers: { Authorization: auth, accept: "application/json" },
    }),
    fetch(`${GONG_BASE}/users`, {
      headers: { Authorization: auth, accept: "application/json" },
    }),
  ]);

  if (!callsRes.ok) {
    const err = await callsRes.text();
    throw new Error(`Gong calls error: ${callsRes.status} — ${err.slice(0, 100)}`);
  }

  // Build userId → full name map
  const userMap = {};
  if (usersRes.ok) {
    const ud = await usersRes.json();
    for (const u of (ud.users || [])) {
      if (u.id) userMap[u.id] = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.emailAddress || u.id;
    }
  }

  const data = await callsRes.json();
  const raw  = data.calls || [];

  // Filter > 10 min, sort newest first, take top 15 for scoring
  return raw
    .filter(c => c.duration && c.duration >= 600)
    .sort((a, b) => new Date(b.started || b.scheduled || 0) - new Date(a.started || a.scheduled || 0))
    .slice(0, 15)
    .map(c => ({
      id:       c.id,
      title:    c.title || "Untitled Call",
      started:  c.started || c.scheduled || null,
      duration: c.duration || 0,
      repName:  userMap[c.primaryUserId] || userMap[c.ownerId] || null,
    }));
}

async function fetchTranscript(auth, callId) {
  try {
    const r = await fetch(`${GONG_BASE}/calls/transcript`, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({ filter: { callIds: [callId] } }),
    });
    if (!r.ok) return "";
    const data = await r.json();
    let text = "";
    for (const ct of (data.callTranscripts || [])) {
      for (const seg of (ct.transcript || [])) {
        for (const s of (seg.sentences || [])) {
          if (s.text) text += s.text + " ";
        }
        text += "\n";
      }
    }
    return text.trim().slice(0, 4000);
  } catch { return ""; }
}

async function scoreCall(call, transcript) {
  const key = process.env.ANTHROPIC_KEY;
  if (!key) return null;

  const mins = Math.round(call.duration / 60);
  // If no transcript, do a light score based on metadata only
  const transcriptSection = transcript
    ? `TRANSCRIPT EXCERPT:\n${transcript}`
    : `No transcript available. Score based on call metadata only — a long call (${mins} min) on its own suggests real engagement.`;

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type":      "application/json",
        "x-api-key":         key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model:      "claude-haiku-4-5",
        max_tokens: 400,
        system: "You celebrate great sales calls. Score generously — a solid, well-run call is a 7. Return ONLY valid JSON.",
        messages: [{
          role: "user",
          content: `Score this ${mins}-minute Gong call by ${call.repName || "the rep"}.
Call title: "${call.title}"

Scoring guide:
- 8-10: exceptional — outstanding rapport, sharp discovery, major objection handled, or clear win
- 7: solid, well-run call — good pacing, clear value prop, strong next step
- 5-6: decent but unremarkable
- 1-4: poor or very short

Return exactly this JSON (no markdown):
{
  "score": <1-10>,
  "category": <"Best Cold Call"|"Best Demo"|"Deal Closed"|"Pipeline Builder"|"Top Performance">,
  "accountName": "<prospect/customer company name, or empty string if unknown>",
  "headline": "<one punchy line, max 12 words, what made this call stand out>",
  "story": "<2-3 sentences: what happened, what the rep did well>"
}

${transcriptSection}`,
        }],
      }),
    });
    if (!r.ok) return null;
    const d    = await r.json();
    const text = (d.content || []).map(b => b.text || "").join("").trim();
    const parsed = JSON.parse(text.replace(/```json\n?|```\n?/g, "").trim());
    // Normalize: worthy if score >= 6
    parsed.worthy = parsed.score >= 6;
    return parsed;
  } catch { return null; }
}

async function refreshCalls(debugMode = false) {
  const auth  = gongAuth();
  const calls = await fetchGongCalls(auth);

  const debugInfo = {
    totalCallsOver10Min: calls.length,
    callsMeta: calls.map(c => ({ id: c.id, title: c.title, repName: c.repName, durationMins: Math.round(c.duration / 60) })),
    transcriptLengths: [],
    scores: [],
  };

  if (!calls.length) {
    await writeBlob(CALLS_KEY, { entries: [], cachedAt: new Date().toISOString() });
    return debugMode ? { entries: [], debugInfo } : [];
  }

  // Fetch all transcripts in parallel
  const transcripts = await Promise.all(calls.map(c => fetchTranscript(auth, c.id)));
  debugInfo.transcriptLengths = transcripts.map(t => t.length);

  // Score each call with Claude Haiku in parallel
  const scores = await Promise.all(calls.map((c, i) => scoreCall(c, transcripts[i])));
  debugInfo.scores = scores.map((s, i) => ({ callId: calls[i].id, title: calls[i].title, ...s }));

  const entries = [];
  for (let i = 0; i < calls.length; i++) {
    const s = scores[i];
    // Threshold: score >= 6
    if (!s || s.score < 6) continue;
    entries.push({
      id:          calls[i].id,
      repName:     calls[i].repName || "Team Member",
      accountName: (s.accountName || "").trim() || calls[i].title,
      category:    s.category  || "Top Performance",
      headline:    s.headline  || calls[i].title,
      story:       s.story     || "",
      score:       s.score,
      duration:    calls[i].duration,
      ts:          calls[i].started,
      reactions:   { "🔥": 0, "🎉": 0, "👏": 0, "🚀": 0, "⭐": 0 },
    });
  }

  // Sort best calls first
  entries.sort((a, b) => b.score - a.score);
  await writeBlob(CALLS_KEY, { entries, cachedAt: new Date().toISOString() });
  return debugMode ? { entries, debugInfo } : entries;
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  // ── GET ───────────────────────────────────────────────────────────────────
  if (req.method === "GET") {
    const forceRefresh = req.query.refresh === "true";
    const debugMode    = req.query.debug === "true";

    // Debug mode always re-fetches and returns raw diagnostic info
    if (debugMode) {
      try {
        const result = await refreshCalls(true);
        return res.json(result);
      } catch (e) {
        return res.status(500).json({ error: e.message });
      }
    }

    // Try cache first
    let cached   = await readBlob(CALLS_KEY);
    let entries  = null;
    let cachedAt = null;

    if (!forceRefresh && cached?.cachedAt) {
      const age = Date.now() - new Date(cached.cachedAt).getTime();
      if (age < CACHE_TTL_MS) {
        entries  = cached.entries || [];
        cachedAt = cached.cachedAt;
      }
    }

    if (entries === null) {
      try {
        entries  = await refreshCalls(false);
        cachedAt = new Date().toISOString();
      } catch (e) {
        console.error("Hall of Fame refresh error:", e);
        entries  = cached?.entries || [];
        cachedAt = cached?.cachedAt || null;
      }
    }

    // Merge persisted reactions on top of call reactions
    const reactions = (await readBlob(REACTIONS_KEY)) || {};
    const merged = entries.map(e => ({
      ...e,
      reactions: reactions[e.id] || e.reactions || { "🔥":0,"🎉":0,"👏":0,"🚀":0,"⭐":0 },
    }));

    return res.json({ entries: merged, cachedAt, total: merged.length });
  }

  // ── POST ─────────────────────────────────────────────────────────────────
  if (req.method === "POST") {
    const { action, id, emoji } = req.body || {};

    if (action === "react") {
      const ALLOWED = ["🔥","🎉","👏","🚀","⭐"];
      if (!id || !ALLOWED.includes(emoji)) {
        return res.status(400).json({ error: "Invalid reaction" });
      }
      const reactions = (await readBlob(REACTIONS_KEY)) || {};
      if (!reactions[id]) reactions[id] = { "🔥":0,"🎉":0,"👏":0,"🚀":0,"⭐":0 };
      reactions[id][emoji] = (reactions[id][emoji] || 0) + 1;
      await writeBlob(REACTIONS_KEY, reactions);
      return res.json({ ok: true, reactions: reactions[id] });
    }

    return res.status(400).json({ error: "Unknown action" });
  }

  res.status(405).json({ error: "Method not allowed" });
};
