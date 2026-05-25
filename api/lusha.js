// api/lusha.js — Lusha API v1 proxy
// GET ?action=person&email=...                                    → person by email
// GET ?action=person&firstName=...&lastName=...&company=...       → person by name + company
// GET ?action=company&domain=...                                  → company by domain

export default async function handler(req, res) {
  const apiKey = process.env.LUSHA_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "Lusha not configured. Set LUSHA_API_KEY." });

  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const { action = "person", email, firstName, lastName, company, domain } = req.query;
  const headers = { api_key: apiKey, Accept: "application/json" };
  const base    = "https://api.lusha.com/v1";

  try {
    let url;
    if (action === "person") {
      if (email) {
        url = `${base}/person?email=${encodeURIComponent(email)}`;
      } else if (firstName && lastName && company) {
        url = `${base}/person?firstName=${encodeURIComponent(firstName)}&lastName=${encodeURIComponent(lastName)}&company=${encodeURIComponent(company)}`;
      } else {
        return res.status(400).json({ error: "Provide email, or firstName+lastName+company" });
      }
    } else if (action === "company") {
      if (!domain) return res.status(400).json({ error: "domain required" });
      url = `${base}/company?domain=${encodeURIComponent(domain)}`;
    } else {
      return res.status(400).json({ error: "Unknown action. Use: person, company" });
    }

    const r = await fetch(url, { headers });
    return res.json(await r.json());
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
