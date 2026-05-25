export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiToken = process.env.G2_API_TOKEN;
  if (!apiToken) {
    return res.status(500).json({ error: "G2_API_TOKEN not configured in environment" });
  }

  const headers = {
    Authorization: `Token token=${apiToken}`,
    "Content-Type": "application/vnd.api+json",
    Accept: "application/vnd.api+json",
  };

  // Debug mode: hit ?debug=1 to see raw G2 responses
  if (req.query.debug === "1") {
    const endpoints = [
      "https://data.g2.com/api/v1/intent-history?page[size]=5",
      "https://data.g2.com/api/v1/intent-history?page[size]=5&page[number]=1",
      "https://data.g2.com/api/v1/products?filter[slug]=testsigma",
    ];
    const results = [];
    for (const endpoint of endpoints) {
      try {
        const r = await fetch(endpoint, { headers });
        const body = await r.text();
        results.push({ endpoint, status: r.status, body: body.slice(0, 800) });
      } catch (e) {
        results.push({ endpoint, error: e.message });
      }
    }
    return res.status(200).json({ debug: true, results });
  }

  try {
    // Fetch intent history — token is scoped to product, no product filter needed
    // Returns aggregated buyer intent per company (intent_histories type)
    const records = [];
    let pageNumber = 1;
    let hasMore = true;

    while (hasMore && pageNumber <= 5) {
      const url = new URL("https://data.g2.com/api/v1/intent-history");
      url.searchParams.set("page[size]", "100");
      url.searchParams.set("page[number]", pageNumber.toString());

      const response = await fetch(url.toString(), { headers });

      if (!response.ok) {
        const errBody = await response.text();
        let errMsg = `G2 API error ${response.status}`;
        try {
          const j = JSON.parse(errBody);
          errMsg = j.message || j.error || j.errors?.[0]?.title || errMsg;
        } catch {}
        if (pageNumber === 1) {
          return res.status(response.status).json({ error: errMsg, raw: errBody.slice(0, 400) });
        }
        hasMore = false;
        break;
      }

      const data = await response.json();
      const items = data.data || [];

      if (!Array.isArray(items) || items.length === 0) {
        hasMore = false;
      } else {
        records.push(...items);
        const meta = data.meta || {};
        const pageCount = meta.page_count || 1;
        if (pageNumber >= pageCount || items.length < 100) hasMore = false;
        else pageNumber++;
      }
    }

    // Normalize intent_histories into the shape Account Intel expects
    const byDomain = {};

    records.forEach((record) => {
      const attr = record.attributes || {};
      const domain = (attr.company_domain || "").replace(/^www\./, "").toLowerCase();
      if (!domain) return;

      const signals = [];

      // Product profile views
      if (attr.product_profile_pageviews > 0) {
        signals.push({
          type: "profile_view",
          competitor: null,
          date: formatDate(attr.last_seen_at),
          rawDate: attr.last_seen_at,
          count: attr.product_profile_pageviews,
        });
      }

      // Pricing page views
      if (attr.pricing_pageviews > 0) {
        signals.push({
          type: "pricing_view",
          competitor: null,
          date: formatDate(attr.last_seen_at),
          rawDate: attr.last_seen_at,
          count: attr.pricing_pageviews,
        });
      }

      // Competitor comparisons — with named competitors if available
      const comparedProducts = attr.compared_products || [];
      if (comparedProducts.length > 0) {
        comparedProducts.forEach((cp) => {
          const competitorName = cp.name || cp.product_name || cp.slug || null;
          signals.push({
            type: "competitor_comparison",
            competitor: competitorName,
            date: formatDate(attr.last_seen_at),
            rawDate: attr.last_seen_at,
            count: 1,
          });
        });
      } else if (attr.comparison_pageviews > 0) {
        signals.push({
          type: "competitor_comparison",
          competitor: null,
          date: formatDate(attr.last_seen_at),
          rawDate: attr.last_seen_at,
          count: attr.comparison_pageviews,
        });
      }

      // Category / alternatives browsing
      if (attr.category_pageviews > 0) {
        signals.push({
          type: "category_browse",
          competitor: null,
          date: formatDate(attr.last_seen_at),
          rawDate: attr.last_seen_at,
          count: attr.category_pageviews,
        });
      }

      // Fallback: any pageview activity
      if (signals.length === 0 && attr.total_pageviews > 0) {
        signals.push({
          type: "profile_view",
          competitor: null,
          date: formatDate(attr.last_seen_at),
          rawDate: attr.last_seen_at,
          count: attr.total_pageviews,
        });
      }

      byDomain[domain] = {
        domain,
        accountName: attr.company_name || null,
        activityLevel: attr.activity_level || null,
        buyingStage: attr.buying_stage || null,
        totalPageviews: attr.total_pageviews || 0,
        lastSeen: formatDate(attr.last_seen_at),
        signals,
      };
    });

    // Sample domains/names for debugging match failures
    const sampleDomains = Object.keys(byDomain).slice(0, 30);
    const sampleNames = Object.values(byDomain).slice(0, 30).map(a => a.accountName).filter(Boolean);

    return res.status(200).json({
      byDomain,
      total: records.length,
      uniqueAccounts: Object.keys(byDomain).length,
      debug_sampleDomains: sampleDomains,
      debug_sampleNames: sampleNames,
    });
  } catch (err) {
    console.error("G2 proxy error:", err);
    return res.status(500).json({ error: err.message });
  }
}

function formatDate(dateStr) {
  if (!dateStr) return "Recent";
  try {
    return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  } catch {
    return "Recent";
  }
}
