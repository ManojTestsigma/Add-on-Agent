// api/chargebee.js — Chargebee REST API v2 proxy
// GET ?action=subscriptions&limit=100              → list subscriptions
// GET ?action=customers&limit=100                  → list customers
// GET ?action=invoices&limit=100                   → list invoices
// GET ?action=subscription&id=...                  → get subscription
// GET ?action=customer&id=...                      → get customer

export default async function handler(req, res) {
  const apiKey = process.env.CHARGEBEE_API_KEY;
  const site   = process.env.CHARGEBEE_SITE;

  if (!apiKey || !site) {
    return res.status(500).json({ error: "Chargebee not configured. Set CHARGEBEE_API_KEY, CHARGEBEE_SITE." });
  }

  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const auth    = Buffer.from(`${apiKey}:`).toString("base64");
  const headers = { Authorization: `Basic ${auth}`, Accept: "application/json" };
  const base    = `https://${site}.chargebee.com/api/v2`;

  try {
    const { action = "subscriptions", id, limit = "100", offset } = req.query;
    let url;

    if (action === "subscriptions") {
      url = `${base}/subscriptions?limit=${limit}${offset ? `&offset=${encodeURIComponent(offset)}` : ""}`;
    } else if (action === "customers") {
      url = `${base}/customers?limit=${limit}${offset ? `&offset=${encodeURIComponent(offset)}` : ""}`;
    } else if (action === "invoices") {
      url = `${base}/invoices?limit=${limit}${offset ? `&offset=${encodeURIComponent(offset)}` : ""}`;
    } else if (action === "subscription") {
      if (!id) return res.status(400).json({ error: "id required" });
      url = `${base}/subscriptions/${id}`;
    } else if (action === "customer") {
      if (!id) return res.status(400).json({ error: "id required" });
      url = `${base}/customers/${id}`;
    } else {
      return res.status(400).json({ error: `Unknown action. Use: subscriptions, customers, invoices, subscription, customer` });
    }

    const r = await fetch(url, { headers });
    return res.json(await r.json());
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
