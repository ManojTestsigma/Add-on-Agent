// /api/g2-competitor.js
// Fetches competitor intent data from G2:
// - Which companies are browsing competitor profiles on G2
// - Then cross-referenced against customer list in App.jsx client-side
//
// G2 API endpoints tried (in order of likelihood):
//   1. /v1/competitor-intent-histories  (Stack Intelligence add-on)
//   2. /v1/intent-history with filter[intent_type]=competitor
//   3. /v1/intent-history with filter[product_type]=competitive
//
// Response shape: { byDomain: { [domain]: { domain, accountName, competitors: [...], lastSeen, signals: [...] } } }

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const apiToken = process.env.G2_API_TOKEN;
  if (!apiToken) return res.status(500).json({ error: "G2_API_TOKEN not configured" });

  const headers = {
    Authorization: `Token token=${apiToken}`,
    "Content-Type": "application/vnd.api+json",
    Accept: "application/vnd.api+json",
  };

  // Debug mode: probe available endpoints
  if (req.query.debug === "1") {
    const probes = [
      "https://data.g2.com/api/v1/competitor-intent-histories?page[size]=5",
      "https://data.g2.com/api/v1/intent-history?filter[intent_type]=competitor&page[size]=5",
      "https://data.g2.com/api/v1/intent-history?filter[product_type]=competitive&page[size]=5",
      "https://data.g2.com/api/v1/products?filter[slug]=tricentis&page[size]=1",
      "https://data.g2.com/api/v1/products?filter[slug]=katalon&page[size]=1",
    ];
    const results = [];
    for (const url of probes) {
      try {
        const r = await fetch(url, { headers });
        const body = await r.text();
        results.push({ url, status: r.status, body: body.slice(0, 600) });
      } catch (e) {
        results.push({ url, error: e.message });
      }
    }
    return res.status(200).json({ debug: true, results });
  }

  // Known competitor G2 product slugs for test automation
  const COMPETITOR_SLUGS = [
    "tricentis-tosca",
    "katalon-studio",
    "uipath-test-suite",
    "lambdatest",
    "browserstack-automate",
    "testim",
    "mabl",
    "leapwork",
    "accelq",
    "provar",
    "worksoft",
    "selenium",
  ];

  const byDomain = {};
  let source = null;
  let rawEndpointStatus = {};

  // --- Attempt 1: dedicated competitor-intent-histories endpoint ---
  try {
    const r = await fetch(
      "https://data.g2.com/api/v1/competitor-intent-histories?page[size]=100",
      { headers }
    );
    rawEndpointStatus.competitor_intent = r.status;

    if (r.ok) {
      const data = await r.json();
      source = "competitor-intent-histories";
      const items = data.data || [];
      items.forEach(record => {
        const attr = record.attributes || {};
        const domain = (attr.company_domain || "").replace(/^www\./, "").toLowerCase();
        if (!domain) return;
        const competitor = attr.product_name || attr.product_slug || "Unknown";
        if (!byDomain[domain]) {
          byDomain[domain] = {
            domain,
            accountName: attr.company_name || null,
            competitors: [],
            lastSeen: formatDate(attr.last_seen_at),
            rawDate: attr.last_seen_at,
            signals: [],
          };
        }
        if (!byDomain[domain].competitors.includes(competitor)) {
          byDomain[domain].competitors.push(competitor);
        }
        byDomain[domain].signals.push({
          type: "competitor_profile_view",
          competitor,
          date: formatDate(attr.last_seen_at),
          rawDate: attr.last_seen_at,
          count: attr.total_pageviews || 1,
        });
      });
    }
  } catch (e) {
    rawEndpointStatus.competitor_intent_error = e.message;
  }

  // --- Attempt 2: intent-history filtered by competitor intent type ---
  if (!source) {
    try {
      const url = "https://data.g2.com/api/v1/intent-history?filter[intent_type]=competitor&page[size]=100";
      const r = await fetch(url, { headers });
      rawEndpointStatus.filtered_intent = r.status;

      if (r.ok) {
        const data = await r.json();
        if ((data.data || []).length > 0) {
          source = "intent-history-filtered";
          (data.data || []).forEach(record => {
            const attr = record.attributes || {};
            const domain = (attr.company_domain || "").replace(/^www\./, "").toLowerCase();
            if (!domain) return;
            const comparedProducts = attr.compared_products || [];
            const competitors = comparedProducts.map(p => p.name || p.slug).filter(Boolean);
            if (!byDomain[domain]) {
              byDomain[domain] = { domain, accountName: attr.company_name || null, competitors: [], lastSeen: formatDate(attr.last_seen_at), rawDate: attr.last_seen_at, signals: [] };
            }
            competitors.forEach(c => {
              if (!byDomain[domain].competitors.includes(c)) byDomain[domain].competitors.push(c);
            });
            byDomain[domain].signals.push({ type: "competitor_comparison", competitor: competitors[0] || null, date: formatDate(attr.last_seen_at), rawDate: attr.last_seen_at, count: attr.comparison_pageviews || 1 });
          });
        }
      }
    } catch (e) {
      rawEndpointStatus.filtered_intent_error = e.message;
    }
  }

  // --- Attempt 3: fetch competitor product IDs then query intent for each ---
  // (only if other approaches returned nothing)
  if (!source) {
    const competitorProductIds = [];
    for (const slug of COMPETITOR_SLUGS.slice(0, 4)) { // limit to avoid timeout
      try {
        const r = await fetch(`https://data.g2.com/api/v1/products?filter[slug]=${slug}&page[size]=1`, { headers });
        if (r.ok) {
          const d = await r.json();
          const id = d.data?.[0]?.id;
          if (id) competitorProductIds.push({ slug, id });
        }
      } catch {}
    }
    rawEndpointStatus.competitor_product_ids = competitorProductIds;

    for (const { slug, id } of competitorProductIds) {
      try {
        const r = await fetch(
          `https://data.g2.com/api/v1/intent-history?filter[product_id]=${id}&page[size]=100`,
          { headers }
        );
        if (r.ok) {
          const data = await r.json();
          const items = data.data || [];
          if (items.length > 0) {
            source = source || `competitor-product-queries`;
            items.forEach(record => {
              const attr = record.attributes || {};
              const domain = (attr.company_domain || "").replace(/^www\./, "").toLowerCase();
              if (!domain) return;
              if (!byDomain[domain]) {
                byDomain[domain] = { domain, accountName: attr.company_name || null, competitors: [], lastSeen: formatDate(attr.last_seen_at), rawDate: attr.last_seen_at, signals: [] };
              }
              if (!byDomain[domain].competitors.includes(slug)) byDomain[domain].competitors.push(slug);
              byDomain[domain].signals.push({ type: "competitor_profile_view", competitor: slug, date: formatDate(attr.last_seen_at), rawDate: attr.last_seen_at, count: attr.total_pageviews || 1 });
            });
          }
        }
      } catch {}
    }
  }

  return res.status(200).json({
    byDomain,
    total: Object.keys(byDomain).length,
    source: source || "none",
    endpointStatus: rawEndpointStatus,
  });
}

function formatDate(dateStr) {
  if (!dateStr) return "Recent";
  try {
    return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  } catch { return "Recent"; }
}
