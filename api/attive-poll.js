// api/attive-poll.js — polls a Slack thread for Attive's reply
// POST { ts, channel } → { text, pending: false } or { pending: true }
// Called by the frontend after /api/ama returns { ts, channel }.
// Collects ALL Attive replies in the thread (text + PDF attachments).

export const config = { maxDuration: 60 };

const ATTIVE_USER = 'U09FP9X2M53'; // Attive bot user ID

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-internal-token");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST")   return res.status(405).json({ error: "Method not allowed" });

  const INTERNAL_TOKEN = process.env.INTERNAL_API_TOKEN;
  const token = req.headers["x-internal-token"];
  if (!INTERNAL_TOKEN || token !== INTERNAL_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { ts, channel } = req.body || {};
  if (!ts || !channel) return res.status(400).json({ error: "ts and channel required" });

  const slackToken = process.env.SLACK_BOT_TOKEN;
  if (!slackToken) return res.status(500).json({ error: "SLACK_BOT_TOKEN not configured" });

  // Poll every 3s for up to 55s (leaves 5s buffer before maxDuration: 60)
  for (let i = 0; i < 18; i++) {
    await new Promise(r => setTimeout(r, 3000));

    try {
      const threadRes = await fetch(
        `https://slack.com/api/conversations.replies?channel=${channel}&ts=${ts}`,
        { headers: { Authorization: `Bearer ${slackToken}` } }
      );
      const thread = await threadRes.json();

      // Collect ALL Attive replies (not just the first one)
      const replies = (thread.messages || []).filter(
        m => m.ts !== ts && (m.user === ATTIVE_USER || m.bot_id)
      );
      if (replies.length === 0) continue;

      console.log(`Attive poll: found ${replies.length} reply(s) after ${(i + 1) * 3}s`);

      // Check if Attive is still processing — ✅ = done, ⏳ = still working
      const parent = (thread.messages || []).find(m => m.ts === ts);
      const reactions = parent?.reactions || [];
      const hasCheckmark = reactions.some(r => r.name === 'white_check_mark');
      const hasHourglass = reactions.some(r => r.name === 'hourglass');
      if (hasHourglass && !hasCheckmark) continue;

      // Check ALL replies for a PDF first — PDF takes priority
      const pdfReply = replies.find(r => r.files?.[0]?.mimetype === 'application/pdf' && r.files[0].url_private);
      if (pdfReply) {
        const otherText = replies
          .filter(r => r !== pdfReply && r.text && r.text.length > 5 && !r.text.includes('too long for Slack blocks'))
          .map(r => r.text)
          .join('\n\n');

        return res.status(200).json({
          pending: false,
          pdfUrl: pdfReply.files[0].url_private,
          text: otherText || null,
        });
      }

      // No PDF — gather all text replies
      const parts = replies
        .filter(r => r.text && r.text.length > 5 && !r.text.includes('too long for Slack blocks'))
        .map(r => r.text);

      if (parts.length > 0) {
        return res.status(200).json({ text: parts.join('\n\n'), pending: false });
      }
    } catch (e) {
      console.error(`Attive poll error on attempt ${i + 1}: ${e.message}`);
    }
  }

  console.log('Attive poll: no reply within 55s');
  return res.status(200).json({ pending: true });
}
