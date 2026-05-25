// netlify/edge-functions/claude.js
// Handles /api/claude at the CDN edge — true streaming + no timeout limit.
// Mirrors api/claude.js exactly: same params, same KB injection, same model.
// Runs on Deno, so uses Deno.env.get() and native fetch (no Node.js deps).

async function fetchBlobText(pathname, token) {
  try {
    const listRes = await fetch(
      `https://blob.vercel-storage.com?prefix=${encodeURIComponent(pathname)}&limit=1`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!listRes.ok) return "";
    const { blobs } = await listRes.json();
    const match = blobs?.find((b) => b.pathname === pathname);
    if (!match) return "";
    const r = await fetch(match.url);
    return r.ok ? await r.text() : "";
  } catch {
    return "";
  }
}

async function getKB() {
  const token = Deno.env.get("BCBLOB_READ_WRITE_TOKEN");
  if (!token) return "";
  const [core, intel] = await Promise.all([
    fetchBlobText("kb/claude-core.md", token),
    fetchBlobText("kb/claude-intel.md", token),
  ]);
  return [core, intel].filter(Boolean).join("\n\n");
}

export default async function handler(request) {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const apiKey = Deno.env.get("ANTHROPIC_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "ANTHROPIC_KEY not configured" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { system, user, messages, max_tokens = 1000, stream = false } = body;

  // Accept either { user } (single message) or { messages } (conversation history)
  const resolvedMessages = messages || (user ? [{ role: "user", content: user }] : null);
  if (!resolvedMessages) {
    return new Response(JSON.stringify({ error: "user message required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const kb = await getKB();
    const finalSystem = kb
      ? `${kb}\n\n---\n\n${system || "You are a helpful assistant."}`
      : (system || "You are a helpful assistant.");

    const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type":      "application/json",
        "x-api-key":         apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model:     "claude-sonnet-4-6",
        max_tokens,
        stream,
        system:    finalSystem,
        messages:  resolvedMessages,
      }),
    });

    if (!anthropicRes.ok) {
      const errText = await anthropicRes.text();
      return new Response(
        JSON.stringify({
          error:  `Anthropic API error: ${anthropicRes.status}`,
          detail: errText.slice(0, 300),
        }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    if (stream) {
      // Pipe the SSE stream directly to the browser — no buffering
      return new Response(anthropicRes.body, {
        headers: {
          "Content-Type":  "text/event-stream",
          "Cache-Control": "no-cache",
          "Connection":    "keep-alive",
        },
      });
    }

    const data = await anthropicRes.json();
    return new Response(JSON.stringify(data), {
      headers: { "Content-Type": "application/json" },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

// Intercepts /api/claude before the api-router wildcard redirect
export const config = { path: "/api/claude" };
