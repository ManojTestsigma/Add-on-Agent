/**
 * api/event-prep.js — Event Prep CRUD + AI generation + Google Sheet/Calendar sync.
 *
 * GET  ?action=list              → all events (lightweight, no prepKit)
 * GET  ?action=get&id=xxx        → full event incl. prepKit (public, powers share links)
 * POST { action: "create", ... } → create event + push to Sheet + Calendar
 * POST { action: "generate", id } → generate prep kit via Claude + web search (streams SSE)
 * POST { action: "delete", id }  → remove event
 */

import { list, put, del } from "@vercel/blob";

export const config = { maxDuration: 60 };

const INDEX_KEY = "event-prep/index.json";
const BLOB_TOKEN = process.env.BCBLOB_READ_WRITE_TOKEN;

// ── Blob helpers ─────────────────────────────────────────────────────────────

async function readBlob(key) {
  try {
    const { blobs } = await list({ prefix: key, token: BLOB_TOKEN });
    if (!blobs.length) return null;
    // cache: "no-store" — CDN otherwise serves stale blob after writeBlob updates
    const r = await fetch(blobs[0].downloadUrl, { cache: "no-store" });
    return r.json();
  } catch { return null; }
}

async function writeBlob(key, data) {
  await put(key, JSON.stringify(data), { access: "public", addRandomSuffix: false, token: BLOB_TOKEN });
}

async function deleteBlob(key) {
  try {
    const { blobs } = await list({ prefix: key, token: BLOB_TOKEN });
    if (blobs.length) await del(blobs[0].url, { token: BLOB_TOKEN });
  } catch { /* ignore */ }
}

// ── Google Sheet webhook ─────────────────────────────────────────────────────

async function pushToSheet(event) {
  const webhook = process.env.EVENT_SHEET_WEBHOOK;
  if (!webhook) return;
  try {
    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: event.name,
        startDate: event.startDate,
        endDate: event.endDate,
        location: event.location,
        boothNumber: event.boothNumber || "",
        status: event.status,
        createdBy: event.createdBy || "",
        createdAt: event.createdAt,
        shareLink: `${process.env.APP_URL || ""}/event-prep/${event.id}`,
      }),
    });
  } catch (e) { console.error("Sheet push error:", e.message); }
}

// ── Google Calendar ──────────────────────────────────────────────────────────

async function createCalendarEvent(event) {
  const calendarId = process.env.EVENT_CALENDAR_ID;
  const token = process.env.GOOGLE_CALENDAR_TOKEN;
  if (!calendarId || !token) return null;
  try {
    const r = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: `🎪 ${event.name}`,
          location: event.location || "",
          description: [
            event.boothNumber ? `Booth: ${event.boothNumber}` : "",
            `Prep kit: ${process.env.APP_URL || ""}/event-prep/${event.id}`,
          ].filter(Boolean).join("\n"),
          start: { date: event.startDate },
          end: { date: event.endDate || event.startDate },
        }),
      }
    );
    if (r.ok) {
      const data = await r.json();
      return data.id;
    }
  } catch (e) { console.error("Calendar error:", e.message); }
  return null;
}

// ── Prep kit prompt ──────────────────────────────────────────────────────────

const PREP_KIT_SYSTEM = `You are the Testsigma Event Prep Kit generator. Research the event online and produce a comprehensive, actionable prep kit for the booth team.

## Brand context
- Testsigma is a Quality Intelligence Platform for the AI-Driven Coding Era.
- Hero message: "Release with confidence. Every sprint. Every time."
- Tagline: "AI made coding fast. Testsigma makes it trustworthy."
- Lead with quality intelligence and release confidence, not test automation.

## Rules
- NEVER use em dashes (--). Use commas, periods, colons, or semicolons.
- NEVER name-drop competitors. Use category language.
- Use Oxford comma. Sentence case headlines. Active voice.
- Short, punchy paragraphs.

Return the prep kit using these EXACT section headers:

## PREP TIMELINE
Week-by-week countdown from T-4 weeks to event day and T+1 week post-event.
Format: **T-X [timeframe]: [task]**
Include: finalize messaging, design collateral, ship booth assets, pre-event social, brief booth staff, post-event follow-up.

## BOOTH TALKING POINTS
- **Elevator pitch** (30 seconds): Tailored to event audience
- **Opener questions** (3-4): Conversation starters relevant to event context
- **Qualifying questions** (3-4): Identify ICP fit
- **Objection handling** (3-4 common objections with responses)
- **Closing / next step**: Capture lead and set follow-up

## DEMO FLOW
Recommended demo sequence for target personas:
1. Opening hook (tied to pain point)
2. Platform overview (30 seconds)
3. Key feature walkthrough (prioritized for persona)
4. Proof points / metrics
5. Close with next step

## FOLLOW-UP EMAIL TEMPLATES
Three templates:
1. **Hot lead** (strong booth interest) with subject + body
2. **Warm lead** (brief conversation) with subject + body
3. **Nurture** (badge scan / general) with subject + body

## SOCIAL MEDIA POSTS
Three phases, each with LinkedIn + X posts:
1. **Pre-event** (2 posts): Build anticipation, mention booth number
2. **During event** (2 posts): Real-time engagement
3. **Post-event** (2 posts): Recap, thank attendees, share takeaway`;

// ── Handler ──────────────────────────────────────────────────────────────────

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  // ── GET ──
  if (req.method === "GET") {
    const { action, id } = req.query;

    if (action === "list") {
      const index = await readBlob(INDEX_KEY) || [];
      return res.status(200).json({ events: index });
    }

    if (action === "get" && id) {
      const event = await readBlob(`event-prep/events/${id}.json`);
      if (!event) return res.status(404).json({ error: "Event not found" });
      return res.status(200).json(event);
    }

    return res.status(400).json({ error: "Invalid action" });
  }

  // ── POST ──
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const body = req.body || {};
  const { action } = body;

  // ── CREATE ──
  if (action === "create") {
    try {
      const { name, startDate, endDate, location, boothNumber, productFocus, targetPersonas, additionalContext, createdBy } = body;
      if (!name || !startDate) return res.status(400).json({ error: "name and startDate required" });

      if (!BLOB_TOKEN) {
        return res.status(500).json({ error: "BCBLOB_READ_WRITE_TOKEN not configured" });
      }

      const id = Date.now().toString(36);
      const event = {
        id,
        name,
        startDate,
        endDate: endDate || startDate,
        location: location || "",
        boothNumber: boothNumber || "",
        productFocus: productFocus || "platform",
        targetPersonas: targetPersonas || [],
        additionalContext: additionalContext || "",
        createdAt: new Date().toISOString(),
        createdBy: createdBy || "",
        status: "draft",
        prepKit: null,
      };

      // Save event blob
      await writeBlob(`event-prep/events/${id}.json`, event);

      // Update index
      const index = await readBlob(INDEX_KEY) || [];
      index.push({
        id, name, startDate, endDate: event.endDate, location: event.location,
        boothNumber: event.boothNumber, status: "draft", createdAt: event.createdAt,
      });
      index.sort((a, b) => a.startDate.localeCompare(b.startDate));
      await writeBlob(INDEX_KEY, index);

      // Side-effects (fire and forget, guarded)
      pushToSheet(event).catch(e => console.error("sheet push failed:", e.message));
      createCalendarEvent(event).catch(e => console.error("calendar failed:", e.message));

      return res.status(200).json({ id, event });
    } catch (err) {
      console.error("create error:", err?.message, err?.stack);
      return res.status(500).json({ error: err?.message || "create failed" });
    }
  }

  // ── GENERATE ──
  if (action === "generate") {
    const { id } = body;
    if (!id) return res.status(400).json({ error: "id required" });

    const event = await readBlob(`event-prep/events/${id}.json`);
    if (!event) return res.status(404).json({ error: "Event not found" });

    const apiKey = process.env.ANTHROPIC_KEY;
    if (!apiKey) return res.status(500).json({ error: "ANTHROPIC_KEY not configured" });

    const personaLabels = (event.targetPersonas || []).join(", ") || "All personas";
    const userMessage = [
      `Event: ${event.name}`,
      `Dates: ${event.startDate}${event.endDate !== event.startDate ? ` to ${event.endDate}` : ""}`,
      event.location ? `Location: ${event.location}` : "",
      event.boothNumber ? `Booth Number: ${event.boothNumber}` : "",
      `Product Focus: ${event.productFocus}`,
      `Target Personas: ${personaLabels}`,
      event.additionalContext ? `Additional Context: ${event.additionalContext}` : "",
      "",
      "Research this event online to understand the attendee profile, event theme, and relevant industry context. Tailor all content to this specific event and audience.",
    ].filter(Boolean).join("\n");

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 4000,
          stream: true,
          system: PREP_KIT_SYSTEM,
          tools: [{ type: "web_search_20250305", name: "web_search" }],
          messages: [{ role: "user", content: userMessage }],
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error("Anthropic error:", response.status, errText.slice(0, 500));
        return res.status(502).json({
          error: `AI generation failed (${response.status})`,
          detail: errText.slice(0, 400),
        });
      }

      // Stream SSE to client while accumulating full text
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const reader = response.body.getReader();
      const dec = new TextDecoder();
      let fullText = "";
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = dec.decode(value, { stream: true });
        buf += chunk;

        // Forward raw SSE to client
        res.write(chunk);

        // Also extract text deltas for saving
        const lines = buf.split("\n");
        buf = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const p = JSON.parse(data);
            if (p.delta?.text) fullText += p.delta.text;
          } catch { /* skip non-JSON lines */ }
        }
      }

      // Save completed prep kit to blob
      if (fullText) {
        event.prepKit = fullText;
        event.status = "ready";
        await writeBlob(`event-prep/events/${id}.json`, event);

        // Update index status
        const index = await readBlob(INDEX_KEY) || [];
        const entry = index.find(e => e.id === id);
        if (entry) {
          entry.status = "ready";
          await writeBlob(INDEX_KEY, index);
        }
      }

      return res.end();
    } catch (err) {
      console.error("Generate error:", err?.message, err?.stack);
      return res.status(500).json({ error: err?.message || "generate failed" });
    }
  }

  // ── DELETE ──
  if (action === "delete") {
    const { id } = body;
    if (!id) return res.status(400).json({ error: "id required" });

    await deleteBlob(`event-prep/events/${id}.json`);

    const index = await readBlob(INDEX_KEY) || [];
    const updated = index.filter(e => e.id !== id);
    await writeBlob(INDEX_KEY, updated);

    return res.status(200).json({ ok: true });
  }

  return res.status(400).json({ error: "Unknown action" });
}
