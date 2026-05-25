// api/user-groups.js
// GET              → return all user→tier mappings
// POST { email, tiers }  → upsert a user's tiers
// DELETE { email }       → remove a user
import { list, put } from "@vercel/blob";

const BLOB_KEY      = "config/user-groups.json";
const BLOB_TOKEN    = process.env.BCBLOB_READ_WRITE_TOKEN;
const INTERNAL_TOKEN = process.env.INTERNAL_API_TOKEN;

async function readGroups() {
  if (!BLOB_TOKEN) return {};
  // Do NOT catch errors here — let them propagate so POST never writes over empty data
  const { blobs } = await list({ prefix: "config/user-groups", token: BLOB_TOKEN });
  if (!blobs.length) return {}; // genuinely empty store, fine to start fresh
  const target = blobs.find(b => b.pathname === BLOB_KEY)
              ?? blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))[0];
  const r = await fetch(target.downloadUrl);
  if (!r.ok) throw new Error(`Blob read failed: HTTP ${r.status}`);
  const data = await r.json();
  if (typeof data !== "object" || Array.isArray(data)) throw new Error("Blob returned unexpected data shape");
  return data;
}

async function writeGroups(groups) {
  await put(BLOB_KEY, JSON.stringify(groups, null, 2), {
    access: "public", addRandomSuffix: false, token: BLOB_TOKEN,
  });
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-internal-token");
  if (req.method === "OPTIONS") return res.status(200).end();

  if (!BLOB_TOKEN) return res.status(500).json({ error: "BCBLOB_READ_WRITE_TOKEN not set" });

  // Require internal token on all requests — fail closed if env var not set
  // Debug: ?debug=1&t=TOKEN — openable directly in browser, token via query param
  if (req.method === "GET" && req.query.debug === "1") {
    const queryToken = req.query.t;
    if (!INTERNAL_TOKEN || queryToken !== INTERNAL_TOKEN) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const { blobs } = await list({ prefix: "config/user-groups", token: BLOB_TOKEN });
    return res.json({ blobs: blobs.map(b => ({ pathname: b.pathname, uploadedAt: b.uploadedAt, url: b.url })) });
  }

  const token = req.headers["x-internal-token"];
  if (!INTERNAL_TOKEN || token !== INTERNAL_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (req.method === "GET") {
    try {
      const groups = await readGroups();
      // ?email=... → return tiers for that specific user (used by fetchUserTiers in auth.js)
      const emailParam = req.query.email;
      if (emailParam) {
        const tiers = groups[emailParam.toLowerCase()] || [];
        return res.json({ tiers });
      }
      return res.json({ groups });
    } catch (e) {
      return res.status(500).json({ error: `Failed to read users: ${e.message}` });
    }
  }

  if (req.method === "POST") {
    const { email, emails, tiers, callerEmail } = req.body || {};
    if (!Array.isArray(tiers)) return res.status(400).json({ error: "tiers[] required" });

    const allowedDomains = ["@testsigma.com", "@speargrowth.com"];

    // Read first — if this fails, abort rather than silently overwriting with empty data
    let groups;
    try {
      groups = await readGroups();
    } catch (e) {
      console.error("readGroups failed in POST:", e.message);
      return res.status(500).json({ error: `Could not read existing users — aborting to avoid data loss: ${e.message}` });
    }

    // Require caller to be an existing admin
    const callerTiers = callerEmail ? (groups[callerEmail.toLowerCase()] || []) : [];
    if (!callerTiers.includes("admin")) return res.status(403).json({ error: "Admin access required" });

    // Support single email or bulk emails[] — one read/write either way
    const targets = emails
      ? emails.map(e => e.toLowerCase()).filter(e => allowedDomains.some(d => e.endsWith(d)))
      : email ? [email.toLowerCase()].filter(e => allowedDomains.some(d => e.endsWith(d))) : [];

    if (!targets.length) return res.status(400).json({ error: "No valid emails provided" });

    targets.forEach(e => { groups[e] = tiers; });
    await writeGroups(groups);
    return res.json({ ok: true, added: targets.length, groups });
  }

  if (req.method === "DELETE") {
    const { email, callerEmail } = req.body || {};
    if (!email) return res.status(400).json({ error: "email required" });

    const groups = await readGroups();

    // Require caller to be an existing admin
    const callerTiers = callerEmail ? (groups[callerEmail.toLowerCase()] || []) : [];
    if (!callerTiers.includes("admin")) return res.status(403).json({ error: "Admin access required" });

    delete groups[email.toLowerCase()];
    await writeGroups(groups);
    return res.json({ ok: true, groups });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
