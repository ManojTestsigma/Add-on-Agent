export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { company, city, country, type } = req.body || {};
  if (!company) return res.status(400).json({ error: "company required" });

  const apiKey = process.env.ANTHROPIC_KEY;
  if (!apiKey) return res.status(500).json({ error: "ANTHROPIC_KEY not configured" });

  // Reviews mode: search for G2/Capterra complaints, no date restriction
  if (type === "reviews") {
    try {
      const searchPrompt = `Search for customer reviews, complaints, and problems reported by users of "${company}" software on G2, Capterra, Gartner Peer Insights, TrustRadius, and Reddit.

Find real user complaints and pain points. Focus on:
- Common problems users report
- Reasons customers leave or switch
- Negative reviews and criticisms
- Limitations mentioned repeatedly

Return ONLY valid JSON, no markdown:
{
  "news": [
    { "title": "review or complaint headline", "url": "source URL", "age": "when posted", "description": "summary of the complaint or pain point" }
  ]
}

Return up to 6 items. Focus on the most commonly mentioned pain points.`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 1500,
          tools: [{ type: "web_search_20250305", name: "web_search" }],
          messages: [{ role: "user", content: searchPrompt }]
        })
      });

      if (!response.ok) return res.status(502).json({ news: [], error: "Search API error" });

      const data = await response.json();
      const textBlocks = (data.content || []).filter(b => b.type === "text");
      const rawText = textBlocks.map(b => b.text).join("").trim();
      const cleaned = rawText.replace(/```json|```/g, "").trim();
      let parsed;
      try { parsed = JSON.parse(cleaned); }
      catch { const match = cleaned.match(/\{[\s\S]*\}/); parsed = match ? JSON.parse(match[0]) : { news: [] }; }

      return res.status(200).json({ news: (parsed.news || []).slice(0, 6) });
    } catch (err) {
      return res.status(500).json({ news: [], error: err.message });
    }
  }

  // Build date-anchored queries to force recency
  const now = new Date();
  const year = now.getFullYear();
  const month = now.toLocaleString("en-US", { month: "long" });
  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1).toLocaleString("en-US", { month: "long" });

  // Multiple targeted queries - each anchored to recent dates
  const queries = [
    `"${company}" news ${month} ${year}`,
    `"${company}" news ${prevMonth} ${year}`,
    `"${company}" announcement OR launch OR funding OR layoff OR acquisition ${year}`,
  ];

  try {
    const searchPrompt = `You are a B2B sales research assistant. Search for RECENT news about "${company}"${country ? ` (${country})` : ""}. 

Today is ${month} ${year}. You MUST only include news from the last 60 days. Reject anything older than 60 days.

Search using these queries in order:
1. ${queries[0]}
2. ${queries[1]}  
3. ${queries[2]}

For each news item found, extract:
- title: the news headline
- url: source URL
- age: how old it is (e.g. "3 days ago", "2 weeks ago") — if you cannot confirm it's within 60 days, skip it
- description: 1-sentence summary focused on business impact

Return ONLY valid JSON, no markdown:
{
  "news": [
    { "title": "...", "url": "...", "age": "...", "description": "..." }
  ]
}

If no news from the last 60 days is found, return: { "news": [] }
CRITICAL: Never include news older than 60 days. Never fabricate items.`;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 1500,
        tools: [{ type: "web_search_20250305", name: "web_search" }],
        messages: [{ role: "user", content: searchPrompt }]
      })
    });

    if (!response.ok) {
      const err = await response.text();
      console.error("Anthropic error:", err);
      return res.status(502).json({ news: [], error: "Search API error" });
    }

    const data = await response.json();

    // Extract the final text response from content blocks
    const textBlocks = (data.content || []).filter(b => b.type === "text");
    const rawText = textBlocks.map(b => b.text).join("").trim();

    // Parse JSON — strip any accidental markdown fences
    const cleaned = rawText.replace(/```json|```/g, "").trim();
    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      // Try to extract JSON object from within the text
      const match = cleaned.match(/\{[\s\S]*\}/);
      parsed = match ? JSON.parse(match[0]) : { news: [] };
    }

    // Final safety filter: drop any item that mentions years before last year
    const cutoffYear = year - 1;
    const safeNews = (parsed.news || []).filter(item => {
      const text = (item.title + " " + item.age + " " + item.description).toLowerCase();
      // Reject if age explicitly says "year ago" or "years ago" or mentions old years
      if (/\d+ years? ago/.test(text)) return false;
      if (/\b(202[0-3])\b/.test(text)) return false;
      return true;
    });

    return res.status(200).json({ news: safeNews.slice(0, 5) });

  } catch (err) {
    console.error("Search handler error:", err);
    return res.status(500).json({ news: [], error: err.message });
  }
}
