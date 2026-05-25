// api/gamma.js — Gamma presentation generator
// POST /api/gamma { slides, deckTitle, accountName }  → { generationId }
// GET  /api/gamma?id=xxx                              → { status, gammaUrl? }

const GAMMA_BASE = "https://public-api.gamma.app/v1.0";
const TESTSIGMA_THEME = "qe3syxakk3stmia";

export default async function handler(req, res) {
  const apiKey = process.env.GAMMA_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GAMMA_API_KEY not configured" });
  }

  // ── GET: poll status of an existing generation ──────────────────────────
  if (req.method === "GET") {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: "id required" });

    try {
      const pollRes = await fetch(`${GAMMA_BASE}/generations/${id}`, {
        headers: { "X-API-KEY": apiKey, "accept": "application/json" },
      });

      if (!pollRes.ok) {
        return res.status(502).json({ error: `Gamma poll error: ${pollRes.status}` });
      }

      const data = await pollRes.json();
      console.log(`Gamma poll for ${id}: status=${data.status}`);

      return res.status(200).json({
        status:   data.status,
        gammaUrl: data.gammaUrl || null,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // ── POST: start a new generation ─────────────────────────────────────────
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { slides, deckTitle, accountName, themeId } = req.body || {};

  if (!slides || !Array.isArray(slides) || slides.length === 0) {
    return res.status(400).json({ error: "slides array required" });
  }

  const inputText = slides
    .map(slide => `# ${slide.title || `Slide ${slide.num}`}\n${slide.body || ""}`)
    .join("\n\n---\n\n");

  const payload = {
    inputText,
    textMode:   "preserve",
    format:     "presentation",
    cardSplit:  "inputTextBreaks",
    themeId:    themeId || TESTSIGMA_THEME,
    imageOptions: { source: "noImages" },
    cardOptions:  { dimensions: "16x9" },
    textOptions:  { tone: "professional, confident", language: "en" },
    additionalInstructions:
      `This is a B2B sales deck for ${accountName || "a prospect"}. ` +
      "Keep all slide titles and body text exactly as provided. " +
      "Use clean, minimal layouts with strong visual hierarchy.",
  };

  try {
    const genRes = await fetch(`${GAMMA_BASE}/generations`, {
      method:  "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": apiKey },
      body:    JSON.stringify(payload),
    });

    if (!genRes.ok) {
      const err = await genRes.text();
      console.error("Gamma generate error:", genRes.status, err.slice(0, 200));
      return res.status(502).json({ error: `Gamma API error: ${genRes.status}`, detail: err.slice(0, 200) });
    }

    const { generationId } = await genRes.json();
    if (!generationId) {
      return res.status(502).json({ error: "Gamma did not return a generationId" });
    }

    console.log("Gamma generation started:", generationId);
    return res.status(200).json({ generationId });

  } catch (err) {
    console.error("Gamma handler error:", err.message);
    return res.status(500).json({ error: err.message });
  }
}
