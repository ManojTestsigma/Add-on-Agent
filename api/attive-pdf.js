// api/attive-pdf.js — Downloads a Slack PDF and extracts text using Claude Haiku
// POST { pdfUrl } → { text }

export const config = { maxDuration: 60 };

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

  const { pdfUrl } = req.body || {};
  if (!pdfUrl) return res.status(400).json({ error: "pdfUrl required" });

  const slackToken = process.env.SLACK_BOT_TOKEN;
  const apiKey = process.env.ANTHROPIC_KEY;
  if (!slackToken) return res.status(500).json({ error: "SLACK_BOT_TOKEN not configured" });
  if (!apiKey) return res.status(500).json({ error: "ANTHROPIC_KEY not configured" });

  try {
    // Step 1: Download PDF from Slack
    const fileRes = await fetch(pdfUrl, {
      headers: { Authorization: `Bearer ${slackToken}` },
    });
    if (!fileRes.ok) {
      return res.status(500).json({ error: `Failed to download PDF: ${fileRes.status}` });
    }
    const buf = Buffer.from(await fileRes.arrayBuffer());
    const base64 = buf.toString('base64');
    console.log(`attive-pdf: downloaded ${buf.length} bytes`);

    // Step 2: Send to Claude Haiku for text extraction
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 8192,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'document',
              source: { type: 'base64', media_type: 'application/pdf', data: base64 },
            },
            {
              type: 'text',
              text: 'Extract all the text content from this PDF exactly as written. Preserve all formatting — headers, bullet points, sections, numbered lists, tables, quotes. Output the text as-is, do not summarize or rephrase anything. Use markdown formatting (## for headers, - for bullets, **bold**, _italic_).',
            },
          ],
        }],
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      console.error(`Claude PDF extract failed: ${response.status}`, err);
      return res.status(500).json({ error: `Claude extraction failed: ${response.status}` });
    }

    const data = await response.json();
    const text = (data.content || [])
      .filter(c => c.type === 'text')
      .map(c => c.text)
      .join('\n\n')
      .trim();

    console.log(`attive-pdf: extracted ${text.length} chars`);
    return res.status(200).json({ text: text || "Could not extract text from PDF." });
  } catch (e) {
    console.error(`attive-pdf error: ${e.message}`);
    return res.status(500).json({ error: e.message });
  }
}
