// api/apollo.js — Apollo.io API v1 proxy
// POST { action:"people",   q_keywords, person_titles, person_locations, page, per_page }  → people search
// POST { action:"org",      q_organization_name, organization_locations, page, per_page }  → org search
// POST { action:"enrich",   email, first_name, last_name, organization_name }              → person match/enrich
// POST { action:"contacts", q_keywords, ... }                                              → contacts search

export default async function handler(req, res) {
  const apiKey = process.env.APOLLO_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "Apollo not configured. Set APOLLO_API_KEY." });

  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { action = "people", ...params } = req.body || {};

  const endpoints = {
    people:   "https://api.apollo.io/v1/mixed_people/search",
    org:      "https://api.apollo.io/v1/mixed_companies/search",
    enrich:   "https://api.apollo.io/v1/people/match",
    contacts: "https://api.apollo.io/v1/contacts/search",
  };

  const url = endpoints[action];
  if (!url) {
    return res.status(400).json({ error: `Unknown action "${action}". Use: ${Object.keys(endpoints).join(", ")}` });
  }

  try {
    const r = await fetch(url, {
      method:  "POST",
      headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
      body:    JSON.stringify({ api_key: apiKey, ...params }),
    });
    return res.json(await r.json());
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
