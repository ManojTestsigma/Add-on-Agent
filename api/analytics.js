const { list, put } = require("@vercel/blob");

const BLOB_KEY   = "analytics/logs.json";
const BLOB_TOKEN = process.env.BCBLOB_READ_WRITE_TOKEN;

// ── Historical Google Sheet tabs ─────────────────────────────────────────────
const SHEET_BASE = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTHWfAySWlOc8kX8IiuLh9X2vuSpEoEGgBXSMyoY_r1XKR0hQQlSNoCHSwiH8RnihwTO5FYHXGJ25Ez/pub?single=true&output=csv&gid=";
const SHEET_TABS = [
  { gid: "1345514672", app: "ColdCall",       userCol: "SDR",       inputCol: "Company" },
  { gid: "204210547",  app: "ContentReview",  userCol: "Submitter", inputCol: "Topic"   },
  { gid: "165999185",  app: "CompetitionIntel", userCol: "Rep",     inputCol: "Account" },
];

// ── Simple CSV parser (handles quoted fields) ────────────────────────────────
function parseCSVLine(line) {
  const out = []; let cur = ""; let inQ = false;
  for (const ch of line) {
    if (ch === '"') { inQ = !inQ; }
    else if (ch === "," && !inQ) { out.push(cur.trim()); cur = ""; }
    else { cur += ch; }
  }
  out.push(cur.trim());
  return out;
}
function parseCSV(text) {
  const lines = text.trim().split("\n").filter(Boolean);
  if (lines.length < 2) return [];
  const headers = parseCSVLine(lines[0]);
  return lines.slice(1).map(line => {
    const vals = parseCSVLine(line);
    const obj = {};
    headers.forEach((h, i) => { obj[h.trim()] = vals[i] || ""; });
    return obj;
  });
}

// ── Read historical data from Google Sheet ───────────────────────────────────
async function readSheetLogs() {
  const all = [];
  await Promise.all(SHEET_TABS.map(async ({ gid, app, userCol, inputCol }) => {
    try {
      const r = await fetch(SHEET_BASE + gid);
      const text = await r.text();
      const rows = parseCSV(text);
      rows.forEach(row => {
        const ts = row["Timestamp"] || row["Date"] || "";
        if (!ts) return;
        all.push({
          app,
          User:  row[userCol] || "—",
          Input: row[inputCol] || "—",
          _ts:   ts,
          _source: "sheet",
        });
      });
    } catch (e) {
      console.warn(`Sheet fetch failed for gid ${gid}:`, e.message);
    }
  }));
  return all;
}

// ── Blob helpers ─────────────────────────────────────────────────────────────
async function readBlobLogs() {
  if (!BLOB_TOKEN) return [];
  try {
    const { blobs } = await list({ prefix: BLOB_KEY, token: BLOB_TOKEN });
    if (!blobs.length) return [];
    const r = await fetch(blobs[0].downloadUrl);
    const data = await r.json();
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

async function writeBlobLogs(logs) {
  await put(BLOB_KEY, JSON.stringify(logs), { access: "public", addRandomSuffix: false, token: BLOB_TOKEN });
}

// ── Handler ──────────────────────────────────────────────────────────────────
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  // ── POST: log a new usage event ──────────────────────────────────────────────
  if (req.method === "POST") {
    const { tab, row } = req.body || {};
    if (!tab || !row) return res.status(400).json({ error: "tab and row required" });

    const logs = await readBlobLogs();
    logs.push({ app: tab, ...row, _ts: row.Timestamp || new Date().toISOString() });
    try {
      await writeBlobLogs(logs);
    } catch (e) {
      console.error("Analytics write error:", e.message);
      return res.status(500).json({ error: e.message });
    }

    // Forward to sheet webhook if still configured
    const webhookUrl = process.env.SHEET_WEBHOOK_URL;
    if (webhookUrl) {
      fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tab, row, secret: process.env.SHEET_SECRET }),
      }).catch(() => {});
    }

    return res.json({ ok: true, total: logs.length });
  }

  // ── GET: merge sheet history + blob logs ─────────────────────────────────────
  if (req.method === "GET") {
    const [sheetLogs, blobLogs] = await Promise.all([readSheetLogs(), readBlobLogs()]);

    // Deduplicate: blob logs take priority (they're newer / more accurate)
    const blobTs = new Set(blobLogs.map(l => l._ts));
    const historical = sheetLogs.filter(l => !blobTs.has(l._ts));

    const all = [...blobLogs, ...historical];
    all.sort((a, b) => new Date(b._ts) - new Date(a._ts));
    return res.json({ logs: all, total: all.length });
  }

  res.status(405).json({ error: "Method not allowed" });
};
