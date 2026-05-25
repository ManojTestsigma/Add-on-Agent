// api/gemini.js — Google Gemini (Generative Language API) proxy
// POST { model, system, user, max_tokens }                → { text, raw }
// POST { model, messages: [{role,content}], max_tokens }  → { text, raw }
// model defaults to "gemini-2.0-flash"

export default async function handler(req, res) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "Gemini not configured. Set GEMINI_API_KEY." });

  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const {
    model      = "gemini-2.0-flash",
    system,
    user,
    messages,
    max_tokens = 1000,
  } = req.body || {};

  let contents;
  if (messages) {
    contents = messages.map((m) => ({
      role:  m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));
  } else if (user) {
    contents = [{ role: "user", parts: [{ text: user }] }];
  } else {
    return res.status(400).json({ error: "user or messages required" });
  }

  const body = {
    contents,
    generationConfig: { maxOutputTokens: max_tokens },
  };
  if (system) {
    body.systemInstruction = { parts: [{ text: system }] };
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const r   = await fetch(url, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(body),
    });

    const data = await r.json();

    if (!r.ok) {
      return res.status(r.status).json({ error: data.error?.message || "Gemini API error", detail: data });
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return res.json({ text, raw: text });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
