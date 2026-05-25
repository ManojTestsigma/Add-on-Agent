// api/gong-calls.js — Returns recent Gong calls with rep names resolved
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method === "OPTIONS") return res.status(200).end();

  const accessKey = process.env.GONG_ACCESS_KEY;
  const secret    = process.env.GONG_SECRET;
  if (!accessKey || !secret) {
    return res.status(500).json({ error: "Gong credentials not configured", calls: [] });
  }

  const authHeader = "Basic " + Buffer.from(`${accessKey}:${secret}`).toString("base64");
  const days  = parseInt(req.query.days,  10) || 90;
  const limit = parseInt(req.query.limit, 10) || 50;

  const toDate   = new Date();
  const fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - days);

  try {
    // Fetch calls and users in parallel
    const [callsRes, usersRes] = await Promise.all([
      fetch(`https://api.gong.io/v2/calls?fromDateTime=${fromDate.toISOString()}&toDateTime=${toDate.toISOString()}`, {
        headers: { Authorization: authHeader, accept: "application/json" },
      }),
      fetch("https://api.gong.io/v2/users", {
        headers: { Authorization: authHeader, accept: "application/json" },
      }),
    ]);

    if (!callsRes.ok) {
      const errText = await callsRes.text();
      return res.status(200).json({ calls: [], error: `Gong API error: ${callsRes.status} — ${errText.slice(0,150)}` });
    }

    // Build userId → full name map
    const userMap = {};
    if (usersRes.ok) {
      const usersData = await usersRes.json();
      for (const u of (usersData.users || [])) {
        if (u.id) {
          userMap[u.id] = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.emailAddress || u.id;
        }
      }
    }

    const data = await callsRes.json();
    const raw  = data.calls || [];

    const calls = raw
      .filter(c => c.duration && c.duration > 120) // skip calls under 2 mins
      .sort((a, b) => new Date(b.started || b.scheduled || 0) - new Date(a.started || a.scheduled || 0))
      .slice(0, limit)
      .map(c => ({
        id:      c.id,
        title:   c.title || "Untitled Call",
        started: c.started || c.scheduled || null,
        duration: c.duration || 0,
        repName: userMap[c.primaryUserId] || userMap[c.ownerId] || null,
      }));

    return res.status(200).json({ calls, total: raw.length });
  } catch (e) {
    console.error("gong-calls error:", e);
    return res.status(200).json({ calls: [], error: e.message });
  }
}
