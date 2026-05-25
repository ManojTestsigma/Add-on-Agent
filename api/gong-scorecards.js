// api/gong-scorecards.js — Gong scorecard data for the Coaching Dashboard.
//
// Pulls scorecard definitions (`/v2/settings/scorecards`) and filled answers
// (`/v2/stats/activity/scorecards`) over a rolling window, plus the user map,
// then returns a flat list the UI groups by scorecard name / week / manager.
//
// Query params:
//   weeks  — rolling window size, default 8, max 26
//
// Response shape:
//   { weeks, scorecards: [{ id, name, team }], answers: [{ callId, scorecardId,
//     scorecardName, team, reviewerId, reviewerName, callOwnerId, callOwnerName,
//     overallScore, reviewTime }], users: { [id]: name } }

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method === "OPTIONS") return res.status(200).end();

  const accessKey = process.env.GONG_ACCESS_KEY;
  const secret    = process.env.GONG_SECRET;
  if (!accessKey || !secret) {
    return res.status(500).json({ error: "Gong credentials not configured", scorecards: [], answers: [] });
  }

  const authHeader = "Basic " + Buffer.from(`${accessKey}:${secret}`).toString("base64");
  const weeks = Math.min(parseInt(req.query.weeks, 10) || 8, 26);

  const toDate   = new Date();
  const fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - weeks * 7);

  try {
    // ── Fetch scorecard definitions + user map in parallel ─────────────────
    const [scRes, usersRes] = await Promise.all([
      fetch("https://api.gong.io/v2/settings/scorecards", {
        headers: { Authorization: authHeader, accept: "application/json" },
      }),
      fetch("https://api.gong.io/v2/users", {
        headers: { Authorization: authHeader, accept: "application/json" },
      }),
    ]);

    const scData = scRes.ok ? await scRes.json() : { scorecards: [] };
    const rawScorecards = scData.scorecards || scData || [];

    // Build scorecard id → { name, team } map. Team is inferred from the name —
    // "BDR Scorecard" → BDR, "AE Discovery Call" → AE, "CSM QBR" → CSM,
    // otherwise the scorecard name itself is the team label.
    const scorecards = rawScorecards.map(s => ({
      id:   s.scorecardId || s.id,
      name: s.scorecardName || s.name || "Untitled",
      team: classifyTeam(s.scorecardName || s.name || ""),
    })).filter(s => s.id);
    const scMap = Object.fromEntries(scorecards.map(s => [s.id, s]));

    const users = {};
    if (usersRes.ok) {
      const uData = await usersRes.json();
      for (const u of (uData.users || [])) {
        if (u.id) {
          users[u.id] = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.emailAddress || u.id;
        }
      }
    }

    // ── Fetch scorecard answers (paginated via cursor) ─────────────────────
    // Gong paginates via `records.cursor` on this endpoint.
    const answers = [];
    let cursor = null;
    const MAX_PAGES = 20; // safety cap
    for (let page = 0; page < MAX_PAGES; page++) {
      const body = {
        filter: {
          fromDateTime: fromDate.toISOString(),
          toDateTime:   toDate.toISOString(),
        },
      };
      if (cursor) body.cursor = cursor;

      const r = await fetch("https://api.gong.io/v2/stats/activity/scorecards", {
        method: "POST",
        headers: { Authorization: authHeader, "Content-Type": "application/json", accept: "application/json" },
        body: JSON.stringify(body),
      });

      if (!r.ok) {
        // If the endpoint returns an error on the first page, return what we have with the error surfaced.
        if (page === 0) {
          const errText = await r.text();
          return res.status(200).json({
            weeks, scorecards, answers: [], users,
            error: `Gong scorecards API error: ${r.status} — ${errText.slice(0, 200)}`,
          });
        }
        break;
      }
      const data = await r.json();
      const rows = data.scorecards || data.answers || [];
      for (const row of rows) {
        // Gong's response nests the actual answer envelope — handle both shapes.
        const answered = row.answeredScorecards || row.answers || [row];
        for (const a of answered) {
          const scorecardId = a.scorecardId || row.scorecardId;
          const def = scMap[scorecardId] || { name: "Unknown", team: "Other" };
          const reviewerId  = a.reviewerUserId || a.reviewerId || row.reviewerUserId || null;
          const callOwnerId = a.callOwnerId || row.callOwnerId || row.ownerId || null;

          // Overall score: either explicit field or the question flagged
          // isOverallScore, or average of answered question scores.
          let overallScore = a.overallScore ?? null;
          if (overallScore == null && Array.isArray(a.answeredQuestions)) {
            const overall = a.answeredQuestions.find(q => q.answer?.isOverallScore);
            if (overall && typeof overall.answer.score === "number") {
              overallScore = overall.answer.score;
            } else {
              const scores = a.answeredQuestions
                .map(q => q.answer?.score)
                .filter(s => typeof s === "number");
              if (scores.length) overallScore = scores.reduce((t, s) => t + s, 0) / scores.length;
            }
          }

          answers.push({
            callId:          a.callId || row.callId,
            scorecardId,
            scorecardName:   def.name,
            team:            def.team,
            reviewerId,
            reviewerName:    reviewerId ? (users[reviewerId] || "Unknown") : "Unknown",
            callOwnerId,
            callOwnerName:   callOwnerId ? (users[callOwnerId] || "Unknown") : "Unknown",
            overallScore:    overallScore == null ? null : Number(overallScore),
            reviewTime:      a.reviewTime || a.scorecardReviewTime || row.reviewTime || null,
          });
        }
      }

      cursor = data.records?.cursor || data.cursor || null;
      if (!cursor) break;
    }

    return res.status(200).json({ weeks, scorecards, answers, users });
  } catch (e) {
    console.error("gong-scorecards error:", e);
    return res.status(200).json({ scorecards: [], answers: [], users: {}, error: e.message });
  }
}

function classifyTeam(name) {
  const n = (name || "").toLowerCase();
  if (/\bbdr\b|\bsdr\b/.test(n)) return "BDR";
  if (/\bae\b|account\s*exec/.test(n)) return "AE";
  if (/\bcsm\b|customer\s*success/.test(n)) return "CSM";
  return name || "Other";
}
