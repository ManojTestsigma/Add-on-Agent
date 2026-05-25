// api/claude.js — Anthropic API proxy
// Extends Vercel function timeout to 60s to handle large deck generation (4000 tokens)

import { getKB } from './kb.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.ANTHROPIC_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "ANTHROPIC_KEY not configured" });
  }

  const { system, user, messages, max_tokens = 1000, stream = false } = req.body || {};

  // Accept either { user } (deck generator) or { messages } (callClaude in app)
  const resolvedMessages = messages || (user ? [{ role: "user", content: user }] : null);

  if (!resolvedMessages) {
    return res.status(400).json({ error: "user message required" });
  }

  try {
    const kb = await getKB();
    const finalSystem = kb
      ? `${kb}\n\n---\n\n${system || "You are a helpful assistant."}`
      : (system || "You are a helpful assistant.");

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type":      "application/json",
        "x-api-key":         apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model:      "claude-sonnet-4-6",
        max_tokens,
        stream,
        system:     finalSystem,
        messages:   resolvedMessages,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Anthropic API error:", response.status, errText.slice(0, 300));
      return res.status(502).json({
        error:  `Anthropic API error: ${response.status}`,
        detail: errText.slice(0, 300),
      });
    }

    // Streaming: pipe SSE response body directly to client
    if (stream) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      const reader = response.body.getReader();
      const dec = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(dec.decode(value, { stream: true }));
      }
      return res.end();
    }

    // Non-streaming: return JSON as-is
    const data = await response.json();
    return res.status(200).json(data);

  } catch (err) {
    console.error("Claude proxy error:", err.message);
    return res.status(500).json({ error: err.message });
  }
}
