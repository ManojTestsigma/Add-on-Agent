// api/g2-ratings.js
// Fetches G2 star ratings, review counts, and recent review highlights
// for Testsigma + key competitors.
// Used by the Onboarding Competitive Landscape module.
// Results are cached in-process for 60 min to avoid hammering G2.

export const config = { maxDuration: 20 };

const INTERNAL_TOKEN = process.env.INTERNAL_API_TOKEN;

// Competitors shown in the Onboarding competitive module
const COMPETITORS = [
  { label: "Tricentis Tosca", slug: "tricentis-tosca" },
  { label: "Katalon",         slug: "katalon-studio"  },
  { label: "Cypress",         slug: "cypress-io"       },
  { label: "LambdaTest",      slug: "lambdatest"       },
  { label: "BrowserStack",    slug: "browserstack-automate" },
  { label: "Mabl",            slug: "mabl"             },
  { label: "Testim",          slug: "testim"           },
];

// Simple in-process cache (resets on cold start, which is fine)
let _cache = null;
let _cacheTs = 0;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

async function fetchProduct(slug, headers) {
  const r = await fetch(
    `https://data.g2.com/api/v1/products?filter[slug]=${slug}&page[size]=1`,
    { headers }
  );
  if (!r.ok) return null;
  const d = await r.json();
  const item = d.data?.[0];
  if (!item) return null;
  const a = item.attributes || {};
  return {
    id:          item.id,
    name:        a.name || slug,
    slug,
    rating:      a.star_rating     ?? null,
    reviewCount: a.reviews_count   ?? null,
    url:         a.url             || `https://www.g2.com/products/${slug}/reviews`,
  };
}

async function fetchRecentReviews(productId, headers, count = 3) {
  try {
    const r = await fetch(
      `https://data.g2.com/api/v1/reviews?filter[product_id]=${productId}&page[size]=${count}&sort=-published_at`,
      { headers }
    );
    if (!r.ok) return [];
    const d = await r.json();
    return (d.data || []).map(item => {
      const a = item.attributes || {};
      return {
        rating:    a.star_rating   ?? null,
        title:     a.title         || "",
        pros:      a.love          || a.pros || "",
        reviewer:  a.reviewer_title || a.reviewer_role || "",
        date:      a.submitted_at  ? new Date(a.submitted_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "",
      };
    }).filter(r => r.pros);
  } catch {
    return [];
  }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-internal-token");
  if (req.method === "OPTIONS") return res.status(204).end();

  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const token = req.headers["x-internal-token"];
  if (!INTERNAL_TOKEN || token !== INTERNAL_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Return cache if fresh
  if (_cache && Date.now() - _cacheTs < CACHE_TTL_MS) {
    return res.status(200).json({ ..._cache, cached: true });
  }

  const apiToken = process.env.G2_API_TOKEN;
  if (!apiToken) return res.status(500).json({ error: "G2_API_TOKEN not configured" });

  const headers = {
    Authorization: `Token token=${apiToken}`,
    "Content-Type": "application/vnd.api+json",
    Accept:         "application/vnd.api+json",
  };

  // Fetch Testsigma + all competitors in parallel
  const [tsProduct, ...competitorProducts] = await Promise.all([
    fetchProduct("testsigma", headers),
    ...COMPETITORS.map(c => fetchProduct(c.slug, headers)),
  ]);

  // Fetch recent Testsigma reviews (best-effort)
  const recentReviews = tsProduct?.id
    ? await fetchRecentReviews(tsProduct.id, headers, 3)
    : [];

  // Build competitor list — merge label with fetched data
  const competitors = COMPETITORS.map((c, i) => {
    const p = competitorProducts[i];
    return {
      label:       c.label,
      slug:        c.slug,
      rating:      p?.rating      ?? null,
      reviewCount: p?.reviewCount ?? null,
      url:         p?.url         || `https://www.g2.com/products/${c.slug}/reviews`,
    };
  });

  const result = {
    testsigma: tsProduct
      ? {
          rating:      tsProduct.rating,
          reviewCount: tsProduct.reviewCount,
          url:         tsProduct.url,
        }
      : null,
    competitors,
    recentReviews,
    fetchedAt: new Date().toISOString(),
  };

  _cache   = result;
  _cacheTs = Date.now();

  return res.status(200).json({ ...result, cached: false });
}
