// api/job-signals.js
// For a given company, searches for QA job listings mentioning competing tools.
// Uses Claude with web_search to find live postings on LinkedIn/Indeed/Glassdoor.

export const config = { maxDuration: 45 };

const ANTHROPIC_KEY   = process.env.ANTHROPIC_KEY;
const INTERNAL_TOKEN  = process.env.INTERNAL_API_TOKEN;

// Competing tools we care about — grouped by risk level
const TOOL_GROUPS = {
  critical: ["Provar", "Tosca", "Tricentis", "Katalon", "AccelQ"],
  risk:     ["Selenium", "Playwright", "Appium", "Cypress", "WebdriverIO"],
  watch:    ["BrowserStack", "Sauce Labs", "LambdaTest", "TestRail", "Xray", "Zephyr"],
};
const ALL_TOOLS = [...TOOL_GROUPS.critical, ...TOOL_GROUPS.risk, ...TOOL_GROUPS.watch];

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-internal-token");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST")    return res.status(405).json({ error: "Method not allowed" });

  const token = req.headers["x-internal-token"];
  if (!INTERNAL_TOKEN || token !== INTERNAL_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { companyName, domain } = req.body || {};
  if (!companyName) return res.status(400).json({ error: "companyName required" });
  if (!ANTHROPIC_KEY) return res.status(500).json({ error: "ANTHROPIC_KEY not set" });

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        tools: [{ type: "web_search_20250305", name: "web_search" }],
        system: `You are a competitive intelligence analyst for Testsigma, a QA automation platform.
Search for current QA, SDET, or test automation job listings posted by the given company in the last 90 days.
Look for jobs requiring expertise in: ${ALL_TOOLS.join(", ")}.
Return ONLY valid JSON — no markdown, no explanation.`,
        messages: [{
          role: "user",
          content: `Search for active QA/SDET/test automation job listings at "${companyName}"${domain ? ` (${domain})` : ""}.
Find any that mention: ${ALL_TOOLS.join(", ")}.
Return exactly this JSON shape:
{
  "jobs": [
    {
      "title": "job title",
      "tools": ["Tool1", "Tool2"],
      "riskLevel": "critical|risk|watch",
      "snippet": "brief description or requirement from the listing",
      "postedDate": "approximate date or null"
    }
  ],
  "totalFound": 0,
  "hasSignal": true
}
If no relevant jobs found, return { "jobs": [], "totalFound": 0, "hasSignal": false }.`,
        }],
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(500).json({ error: data.error?.message || "Claude error" });
    }

    const text = (data.content || [])
      .filter(b => b.type === "text")
      .map(b => b.text)
      .join("");

    try {
      const parsed = JSON.parse(text.replace(/```json\n?|```\n?/g, "").trim());
      return res.status(200).json({ companyName, domain, ...parsed });
    } catch {
      return res.status(200).json({ companyName, domain, jobs: [], totalFound: 0, hasSignal: false });
    }
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
