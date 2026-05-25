// api/openai.js — OpenAI Chat Completions proxy
// POST { model, system, user, max_tokens, temperature } → { text, raw, usage }
// POST { model, messages: [{role,content}], max_tokens } → { text, raw, usage }
// model defaults to "gpt-4o"

export default async function handler(req, res) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "OpenAI not configured. Set OPENAI_API_KEY." });

  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const {
    model       = "gpt-4o",
    system,
    user,
    messages,
    max_tokens  = 1000,
    temperature = 0.7,
  } = req.body || {};

  const resolvedMessages = messages ||
    (system && user
      ? [{ role: "system", content: system }, { role: "user", content: user }]
      : user
      ? [{ role: "user", content: user }]
      : null);

  if (!resolvedMessages) return res.status(400).json({ error: "user or messages required" });

  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method:  "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body:    JSON.stringify({ model, messages: resolvedMessages, max_tokens, temperature }),
    });

    const data = await r.json();

    if (!r.ok) {
      return res.status(r.status).json({ error: data.error?.message || "OpenAI API error", detail: data });
    }

    const text = data.choices?.[0]?.message?.content || "";
    return res.json({ text, raw: text, usage: data.usage });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
