// api/slack.js
import crypto from "crypto";

const SHEET_WEBHOOK = process.env.SHEET_WEBHOOK_URL;
const SHEET_SECRET  = process.env.SHEET_SECRET;
const SLACK_TOKEN   = process.env.SLACK_BOT_TOKEN;
const SLACK_SIGNING = process.env.SLACK_SIGNING_SECRET;
const ATTIVE_BOT    = "Attive";
const TRIGGER_EMOJI = "pushpin"; // 📌

// ── Verify Slack signature ────────────────────────────────────────────────────
function verifySlack(timestamp, signature, rawBody) {
  if (!SLACK_SIGNING) return true; // skip in dev if not set
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const base     = `v0:${timestamp}:${rawBody}`;
  const expected = "v0=" + crypto.createHmac("sha256", SLACK_SIGNING).update(base).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch (e) {
    return false;
  }
}

// ── Fetch message (handles both channel messages and thread replies) ──────────
async function fetchMessage(channel, ts) {
  try {
    // First try conversations.history (main channel messages)
    const res1  = await fetch(`https://slack.com/api/conversations.history?channel=${channel}&latest=${ts}&inclusive=true&limit=1`, {
      headers: { Authorization: `Bearer ${SLACK_TOKEN}` },
    });
    const data1 = await res1.json();
    const msg   = data1.messages?.[0];

    // If found and matches timestamp exactly, return it
    if (msg && msg.ts === ts) return msg;

    // Otherwise it's a thread reply — use conversations.replies
    // We need the thread_ts which for replies is the parent ts
    // Try fetching as a reply using the ts as thread_ts first
    const res2  = await fetch(`https://slack.com/api/conversations.replies?channel=${channel}&ts=${ts}&inclusive=true&limit=10`, {
      headers: { Authorization: `Bearer ${SLACK_TOKEN}` },
    });
    const data2 = await res2.json();
    // Find the specific reply matching our ts
    const reply = data2.messages?.find(m => m.ts === ts);
    if (reply) return reply;

    // If still not found, return the first history result as fallback
    return msg || null;
  } catch (e) {
    console.error("fetchMessage error:", e);
    return null;
  }
}

// ── Get user name ─────────────────────────────────────────────────────────────
async function getUserName(userId) {
  try {
    const res  = await fetch(`https://slack.com/api/users.info?user=${userId}`, {
      headers: { Authorization: `Bearer ${SLACK_TOKEN}` },
    });
    const data = await res.json();
    return data.user?.real_name || data.user?.name || userId;
  } catch (e) {
    return userId;
  }
}

// ── Save to Google Sheet ──────────────────────────────────────────────────────
async function saveToSheet(payload) {
  if (!SHEET_WEBHOOK) { console.error("SHEET_WEBHOOK_URL not configured"); return; }
  try {
    const res = await fetch(SHEET_WEBHOOK, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ ...payload, secret: SHEET_SECRET }),
    });
    console.log("Sheet response:", res.status);
  } catch (e) {
    console.error("saveToSheet error:", e);
  }
}

// ── Open modal ────────────────────────────────────────────────────────────────
async function openModal(triggerId, reactorId) {
  try {
    await fetch("https://slack.com/api/views.open", {
      method:  "POST",
      headers: { Authorization: `Bearer ${SLACK_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        trigger_id: triggerId,
        view: {
          type:          "modal",
          callback_id:   "kb_paste_modal",
          private_metadata: JSON.stringify({ reactorId }),
          title:  { type: "plain_text", text: "Add to KB" },
          submit: { type: "plain_text", text: "Save to KB" },
          close:  { type: "plain_text", text: "Skip" },
          blocks: [
            {
              type: "section",
              text: { type: "mrkdwn", text: "📌 This Attive answer has a PDF. Paste the full content below to save it to the Testsigma KB." },
            },
            {
              type:     "input",
              block_id: "kb_content",
              label:    { type: "plain_text", text: "Paste PDF content" },
              element:  {
                type:        "plain_text_input",
                action_id:   "content_input",
                multiline:   true,
                placeholder: { type: "plain_text", text: "Open the PDF → Select All → Copy → Paste here" },
              },
            },
            {
              type:     "input",
              block_id: "kb_section",
              label:    { type: "plain_text", text: "Category" },
              optional: true,
              element:  {
                type:        "static_select",
                action_id:   "section_select",
                placeholder: { type: "plain_text", text: "Select category" },
                options: [
                  { text: { type: "plain_text", text: "Customer Win"       }, value: "Customer Win"       },
                  { text: { type: "plain_text", text: "Competitive Intel"  }, value: "Competitive Intel"  },
                  { text: { type: "plain_text", text: "Objection Handling" }, value: "Objection Handling" },
                  { text: { type: "plain_text", text: "Product Intel"      }, value: "Product Intel"      },
                  { text: { type: "plain_text", text: "General"            }, value: "General"            },
                ],
              },
            },
          ],
        },
      }),
    });
  } catch (e) {
    console.error("openModal error:", e);
  }
}

// ── Post a plain message to a Slack channel ───────────────────────────────────
async function postMessage(channel, text) {
  if (!SLACK_TOKEN) throw new Error("SLACK_BOT_TOKEN not configured");
  const r = await fetch("https://slack.com/api/chat.postMessage", {
    method:  "POST",
    headers: { Authorization: `Bearer ${SLACK_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ channel, text }),
  });
  const data = await r.json();
  if (!data.ok) throw new Error(`Slack error: ${data.error}`);
  return data;
}

// ── Main handler ──────────────────────────────────────────────────────────────
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST")    return res.status(405).end();

  // Body is already parsed by Vercel for CRA projects
  const body = req.body || {};

  // ── Internal post_message action (from frontend) ────────────────────────────
  if (body.action === "post_message") {
    const INTERNAL_TOKEN = process.env.INTERNAL_API_TOKEN;
    const token = req.headers["x-internal-token"];
    if (!INTERNAL_TOKEN || token !== INTERNAL_TOKEN) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const { channel, text } = body;
    if (!channel || !text) return res.status(400).json({ error: "channel and text required" });
    try {
      await postMessage(channel, text);
      return res.status(200).json({ ok: true });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
  }

  // ── URL verification challenge ──────────────────────────────────────────────
  if (body.type === "url_verification") {
    return res.status(200).json({ challenge: body.challenge });
  }

  // ── Slash command: /kb-add ──────────────────────────────────────────────────
  if (body.command === "/kb-add") {
    await openModal(body.trigger_id, body.user_id);
    return res.status(200).end();
  }

  // ── Modal submission ────────────────────────────────────────────────────────
  if (body.payload) {
    const payload = typeof body.payload === "string" ? JSON.parse(body.payload) : body.payload;
    if (payload.type === "view_submission" && payload.view?.callback_id === "kb_paste_modal") {
      // Respond to Slack immediately (must be within 3 seconds)
      res.status(200).json({ response_action: "clear" });

      // Save to sheet async after responding
      const values    = payload.view.state.values;
      const text      = values.kb_content?.content_input?.value || "";
      const section   = values.kb_section?.section_select?.selected_option?.value || "General";
      const reactedBy = await getUserName(payload.user.id);
      if (text.trim()) {
        await saveToSheet({
          type: "pdf_paste", content: text.trim(), section,
          source: "Attive PDF via Slack", reactedBy, date: new Date().toISOString(),
        });
      }
      return;
    }
    return res.status(200).end();
  }

  // ── Reaction added event ────────────────────────────────────────────────────
  if (body.event?.type === "reaction_added" && body.event?.reaction === TRIGGER_EMOJI) {
    const { user: reactorId, item } = body.event;
    console.log("📌 reaction detected by:", reactorId, "on item type:", item.type);

    if (item.type !== "message") return res.status(200).end();

    const message = await fetchMessage(item.channel, item.ts);
    if (!message) return res.status(200).end();

    // Log full message metadata to identify Attive's bot identifier
    console.log("Message metadata:", JSON.stringify({
      username: message.username,
      bot_id: message.bot_id,
      bot_profile_name: message.bot_profile?.name,
      bot_profile_app_id: message.bot_profile?.app_id,
      subtype: message.subtype,
      app_id: message.app_id,
      text_preview: (message.text||"").slice(0, 50),
    }));

    // Only capture Attive bot messages
    const isAttive = message.bot_profile?.name === "Attive" ||
                     message.bot_id === "B09FP9X1FFF";

    console.log("Is Attive:", isAttive);

    const reactedBy = await getUserName(reactorId);
    const hasFile   = (message.files?.length > 0) || (message.attachments?.some(a => a.is_file));

    if (hasFile) {
      // Notify user to use /kb-add for PDF content
      await fetch("https://slack.com/api/chat.postEphemeral", {
        method:  "POST",
        headers: { Authorization: `Bearer ${SLACK_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: item.channel,
          user:    reactorId,
          text:    `📌 This Attive answer has a PDF. To save the content to the KB, type \`/kb-add\` in any channel.`,
        }),
      });
    } else {
      const text = message.text || "";
      console.log("Text length:", text.length);
      if (text.length < 20) return res.status(200).end();
      await saveToSheet({
        type: "text", content: text, section: "General",
        source: "Attive via Slack", reactedBy, date: new Date().toISOString(),
      });
      console.log("Saved to sheet ✓");
    }

    return res.status(200).end();
  }

  return res.status(200).end();
}
