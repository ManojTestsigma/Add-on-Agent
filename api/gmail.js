// api/gmail.js — Gmail API proxy (service account + domain-wide delegation)
//
// GET  ?action=list&email=...&q=...&maxResults=20   → list messages with subject/from/date/snippet
// GET  ?action=get&email=...&id=...                 → get full message with decoded body
// GET  ?action=labels&email=...                     → list labels
// POST { action:"send",  email, to, subject, body }                     → send email
// POST { action:"reply", email, to, subject, body, threadId, inReplyTo } → reply in thread
//
// email param = the Gmail address to act as. Defaults to GMAIL_IMPERSONATE_EMAIL.

import { getGoogleAccessToken } from "./google-auth.js";

const SCOPE = "https://mail.google.com/";

function decodeBase64url(str) {
  return Buffer.from(str.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

function extractBody(payload) {
  if (payload.body?.data) return decodeBase64url(payload.body.data);
  if (payload.parts) {
    for (const part of payload.parts) {
      if (part.mimeType === "text/plain" && part.body?.data) return decodeBase64url(part.body.data);
    }
    for (const part of payload.parts) {
      if (part.mimeType === "text/html" && part.body?.data) return decodeBase64url(part.body.data);
    }
  }
  return "";
}

function buildRawEmail({ to, subject, body, inReplyTo, references }) {
  const lines = [
    `To: ${to}`,
    `Subject: ${subject}`,
    "Content-Type: text/plain; charset=utf-8",
    "MIME-Version: 1.0",
  ];
  if (inReplyTo) {
    lines.push(`In-Reply-To: ${inReplyTo}`);
    lines.push(`References: ${references || inReplyTo}`);
  }
  lines.push("", body);
  return Buffer.from(lines.join("\r\n")).toString("base64url");
}

export default async function handler(req, res) {
  const saKey        = process.env.GMAIL_SERVICE_ACCOUNT_KEY;
  const defaultEmail = process.env.GMAIL_IMPERSONATE_EMAIL;

  if (!saKey) {
    return res.status(500).json({ error: "Gmail not configured. Set GMAIL_SERVICE_ACCOUNT_KEY." });
  }

  try {
    if (req.method === "GET") {
      const { action = "list", email, id, q = "", maxResults = "20", pageToken } = req.query;
      const userEmail = email || defaultEmail;
      if (!userEmail) return res.status(400).json({ error: "email required (or set GMAIL_IMPERSONATE_EMAIL)" });

      const token = await getGoogleAccessToken(saKey, SCOPE, userEmail);
      const base  = `https://gmail.googleapis.com/gmail/v1/users/${encodeURIComponent(userEmail)}`;
      const auth  = { Authorization: `Bearer ${token}` };

      if (action === "list") {
        let url = `${base}/messages?maxResults=${maxResults}`;
        if (q)         url += `&q=${encodeURIComponent(q)}`;
        if (pageToken) url += `&pageToken=${encodeURIComponent(pageToken)}`;

        const listRes = await fetch(url, { headers: auth });
        const listData = await listRes.json();

        const messages = await Promise.all(
          (listData.messages || []).map(async (m) => {
            const r = await fetch(
              `${base}/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
              { headers: auth }
            );
            const md = await r.json();
            const hdrs = Object.fromEntries((md.payload?.headers || []).map((h) => [h.name, h.value]));
            return { id: m.id, threadId: md.threadId, subject: hdrs.Subject, from: hdrs.From, date: hdrs.Date, snippet: md.snippet };
          })
        );

        return res.json({ messages, nextPageToken: listData.nextPageToken });
      }

      if (action === "get") {
        if (!id) return res.status(400).json({ error: "id required" });
        const r    = await fetch(`${base}/messages/${id}?format=full`, { headers: auth });
        const data = await r.json();
        const hdrs = Object.fromEntries((data.payload?.headers || []).map((h) => [h.name, h.value]));
        return res.json({
          id:       data.id,
          threadId: data.threadId,
          subject:  hdrs.Subject,
          from:     hdrs.From,
          to:       hdrs.To,
          date:     hdrs.Date,
          body:     extractBody(data.payload),
          snippet:  data.snippet,
          labelIds: data.labelIds,
        });
      }

      if (action === "labels") {
        const r = await fetch(`${base}/labels`, { headers: auth });
        return res.json(await r.json());
      }

      return res.status(400).json({ error: "Unknown action. Use: list, get, labels" });
    }

    if (req.method === "POST") {
      const { action = "send", email, to, subject, body, threadId, inReplyTo, references } = req.body || {};
      const userEmail = email || defaultEmail;
      if (!userEmail) return res.status(400).json({ error: "email required" });

      const token   = await getGoogleAccessToken(saKey, SCOPE, userEmail);
      const base    = `https://gmail.googleapis.com/gmail/v1/users/${encodeURIComponent(userEmail)}`;
      const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

      if (action === "send" || action === "reply") {
        if (!to || !subject || !body) return res.status(400).json({ error: "to, subject, body required" });
        const raw     = buildRawEmail({ to, subject, body, inReplyTo, references });
        const payload = threadId ? { raw, threadId } : { raw };
        const r = await fetch(`${base}/messages/send`, {
          method: "POST",
          headers,
          body:   JSON.stringify(payload),
        });
        return res.json(await r.json());
      }

      return res.status(400).json({ error: "Unknown action. Use: send, reply" });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
