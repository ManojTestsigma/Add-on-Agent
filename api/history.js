// api/history.js — Per-user history: read, append, delete entries in Vercel Blob
// GET  ?app=ama&user=Narain → { entries: [...] }
// POST { app, user, entry } → { ok: true, total: N }
// DELETE { app, user, entryId } → { ok: true }

import { list, put } from "@vercel/blob";

const TOKEN = process.env.BCBLOB_READ_WRITE_TOKEN;
const MAX_ENTRIES = 100;

function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unknown';
}

function blobKey(app, userSlug) {
  return `history/${app}/${userSlug}/entries.json`;
}

async function readEntries(key) {
  try {
    const { blobs } = await list({ prefix: key, token: TOKEN });
    if (!blobs.length) return [];
    const r = await fetch(blobs[0].url);
    return await r.json();
  } catch { return []; }
}

async function writeEntries(key, entries) {
  await put(key, JSON.stringify(entries), {
    access: "public", addRandomSuffix: false, token: TOKEN,
  });
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(204).end();

  if (!TOKEN) return res.status(500).json({ error: "BCBLOB_READ_WRITE_TOKEN not set" });

  // ── GET: read entries ──
  if (req.method === "GET") {
    const { app, user } = req.query || {};
    if (!app || !user) return res.status(400).json({ error: "app and user required" });

    const key = blobKey(app, slugify(user));
    const entries = await readEntries(key);
    return res.status(200).json({ entries });
  }

  // ── POST: append entry ──
  if (req.method === "POST") {
    const { app, user, entry } = req.body || {};
    if (!app || !user || !entry) return res.status(400).json({ error: "app, user, entry required" });

    const key = blobKey(app, slugify(user));
    const existing = await readEntries(key);

    // Dedupe by id
    const filtered = existing.filter(e => e.id !== entry.id);
    const updated = [entry, ...filtered].slice(0, MAX_ENTRIES);

    await writeEntries(key, updated);
    return res.status(200).json({ ok: true, total: updated.length });
  }

  // ── DELETE: remove entry ──
  if (req.method === "DELETE") {
    const { app, user, entryId } = req.body || {};
    if (!app || !user || !entryId) return res.status(400).json({ error: "app, user, entryId required" });

    const key = blobKey(app, slugify(user));
    const existing = await readEntries(key);
    const updated = existing.filter(e => e.id !== entryId);

    await writeEntries(key, updated);
    return res.status(200).json({ ok: true, total: updated.length });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
