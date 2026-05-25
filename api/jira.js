// api/jira.js — Jira REST API v3 proxy
// GET ?action=projects          → list projects
// GET ?action=issue&key=PROJ-1  → get issue
// GET ?action=search&q=...      → issue picker search
// POST { action:"search", jql, maxResults, fields } → JQL search
// POST { action:"create", issue: {...} }             → create issue

export default async function handler(req, res) {
  const baseUrl = process.env.JIRA_BASE_URL;
  const email   = process.env.JIRA_EMAIL;
  const token   = process.env.JIRA_API_TOKEN;

  if (!baseUrl || !email || !token) {
    return res.status(500).json({ error: "Jira not configured. Set JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN." });
  }

  const auth    = Buffer.from(`${email}:${token}`).toString("base64");
  const headers = {
    Authorization:  `Basic ${auth}`,
    "Content-Type": "application/json",
    Accept:         "application/json",
  };

  try {
    if (req.method === "GET") {
      const { action = "projects", key, q, maxResults = "20" } = req.query;
      let url;
      if (action === "projects") {
        url = `${baseUrl}/rest/api/3/project/search?maxResults=${maxResults}`;
      } else if (action === "issue") {
        if (!key) return res.status(400).json({ error: "key required" });
        url = `${baseUrl}/rest/api/3/issue/${key}`;
      } else if (action === "search") {
        url = `${baseUrl}/rest/api/3/issue/picker?query=${encodeURIComponent(q || "")}`;
      } else {
        return res.status(400).json({ error: `Unknown action. Use: projects, issue, search` });
      }
      const r = await fetch(url, { headers });
      return res.json(await r.json());
    }

    if (req.method === "POST") {
      const { action = "search", jql, maxResults = 20, fields, issue } = req.body || {};
      if (action === "search") {
        const r = await fetch(`${baseUrl}/rest/api/3/search`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            jql:        jql || "order by updated DESC",
            maxResults,
            fields:     fields || ["summary", "status", "assignee", "priority", "created", "updated", "project"],
          }),
        });
        return res.json(await r.json());
      }
      if (action === "create") {
        if (!issue) return res.status(400).json({ error: "issue object required" });
        const r = await fetch(`${baseUrl}/rest/api/3/issue`, {
          method: "POST",
          headers,
          body: JSON.stringify(issue),
        });
        return res.json(await r.json());
      }
      return res.status(400).json({ error: `Unknown action. Use: search, create` });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
