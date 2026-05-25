// api/ama.js — AMA: Send every query to Attive API, return response as-is
// POST { question } → calls Attive chat API → returns { text }

export const config = { maxDuration: 300 };

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-internal-token");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const INTERNAL_TOKEN = process.env.INTERNAL_API_TOKEN;
  const token = req.headers["x-internal-token"];
  if (!INTERNAL_TOKEN || token !== INTERNAL_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { question } = req.body || {};
  if (!question || question.trim().length < 2) {
    return res.status(400).json({ error: "question required" });
  }

  const apiKey = process.env.ATTIVE_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "ATTIVE_API_KEY not configured" });

  try {
    console.log(`AMA: sending to Attive API — "${question.trim().slice(0, 80)}"`);

    // 290s timeout — leave buffer before Vercel's maxDuration
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 290000);

    const r = await fetch('https://app.attive.ai/api/chat', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: question.trim() }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!r.ok) {
      const errText = await r.text();
      console.error(`Attive API error ${r.status}: ${errText}`);
      return res.status(500).json({ error: `Attive error: ${r.status}` });
    }

    const data = await r.json();
    const text = data.response || '';

    console.log(`AMA: Attive replied with ${text.length} chars`);
    return res.status(200).json({ text });
  } catch (e) {
    if (e.name === 'AbortError') {
      console.log('AMA: Attive API timed out');
      return res.status(200).json({
        text: "Attive is still processing your query — this one is taking longer than usual. Please try again in a minute, or try a shorter/more specific question.",
      });
    }
    console.error(`AMA error: ${e.message}`);
    return res.status(500).json({ error: e.message });
  }
}
