// api/slack-digest.js
// GET               → sends the digest to Slack (used by Vercel cron + manual trigger)
// GET ?preview=true → returns ranked accounts without posting to Slack
// GET ?debug=true   → returns raw API responses from all sources (no Slack post)
// POST              → same as GET (manual "Send now" from the UI)

const SLACK_TOKEN      = process.env.SLACK_BOT_TOKEN;
const DIGEST_CHANNEL   = process.env.SLACK_DIGEST_CHANNEL || "#sales";
const G2_TOKEN         = process.env.G2_API_TOKEN;
const FACTORS_KEY      = process.env.FACTORS_API_KEY;
const HUBSPOT_TOKEN    = process.env.HUBSPOT_TOKEN;
const APP_URL          = process.env.APP_URL || "https://battlecard.vercel.app";

// ── Fetch + normalize G2 intent accounts ────────────────────────────────────
async function fetchG2Accounts() {
  if (!G2_TOKEN) return [];
  const headers = {
    Authorization:  `Token token=${G2_TOKEN}`,
    "Content-Type": "application/vnd.api+json",
    Accept:         "application/vnd.api+json",
  };

  const records = [];
  let page = 1;
  while (page <= 3) {
    const url = `https://data.g2.com/api/v1/intent-history?page[size]=100&page[number]=${page}`;
    const r   = await fetch(url, { headers });
    if (!r.ok) break;
    const data  = await r.json();
    const items = data.data || [];
    if (!items.length) break;
    records.push(...items);
    const pageCount = data.meta?.page_count || 1;
    if (page >= pageCount || items.length < 100) break;
    page++;
  }

  return records.map(rec => {
    const a = rec.attributes || {};
    const domain = (a.company_domain || "").replace(/^www\./, "").toLowerCase();
    const signals = [];

    if (a.pricing_pageviews     > 0) signals.push({ type: "pricing_view",          count: a.pricing_pageviews     });
    if (a.comparison_pageviews  > 0) signals.push({ type: "competitor_comparison", count: a.comparison_pageviews, competitors: (a.compared_products || []).map(p => p.name || p.slug).filter(Boolean) });
    if (a.category_pageviews    > 0) signals.push({ type: "category_browse",       count: a.category_pageviews    });
    if (a.product_profile_pageviews > 0) signals.push({ type: "profile_view",      count: a.product_profile_pageviews });

    return {
      domain,
      name:          a.company_name || domain || "Unknown",
      buyingStage:   a.buying_stage  || null,
      activityLevel: a.activity_level || null,
      totalPageviews: a.total_pageviews || 0,
      lastSeen:      a.last_seen_at  || null,
      signals,
      sources:       ["G2"],
      pageDetail: {
        pricingViews:    a.pricing_pageviews || 0,
        comparisonViews: a.comparison_pageviews || 0,
        categoryViews:   a.category_pageviews || 0,
        profileViews:    a.product_profile_pageviews || 0,
        reviewReads:     a.review_pageviews || 0,
        competitors:     (a.compared_products || []).map(p => p.name || p.product_name || p.slug).filter(Boolean),
        activityLevel:   a.activity_level || null,
      },
    };
  }).filter(a => a.domain || a.name !== "Unknown");
}

// ── Fetch HubSpot company data: domain → { repName, hasDeal, dealStage } ─────
async function fetchHubspotCompanyData() {
  if (!HUBSPOT_TOKEN) return new Map();
  const headers = { Authorization: `Bearer ${HUBSPOT_TOKEN}`, "Content-Type": "application/json" };
  try {
    // 1. Get all owners (id → name)
    const ownersRes = await fetch("https://api.hubapi.com/crm/v3/owners?limit=500", { headers });
    const ownerMap = {};
    if (ownersRes.ok) {
      const od = await ownersRes.json();
      for (const o of (od.results || [])) {
        ownerMap[String(o.id)] = [o.firstName, o.lastName].filter(Boolean).join(" ") || o.email || null;
      }
    }

    // 2. Search open deals with company associations + owner
    const searchRes = await fetch("https://api.hubapi.com/crm/v3/objects/deals/search", {
      method: "POST",
      headers,
      body: JSON.stringify({
        filterGroups: [{ filters: [{ propertyName: "hs_is_closed", operator: "EQ", value: "false" }] }],
        properties: ["dealname", "dealstage", "hubspot_owner_id"],
        associations: ["companies"],
        limit: 200,
      }),
    });
    if (!searchRes.ok) return new Map();
    const searchData = await searchRes.json();

    // 3. Map company ID → { dealStage, ownerId }
    const companyDealMap = {};
    for (const deal of (searchData.results || [])) {
      for (const assoc of (deal.associations?.companies?.results || [])) {
        const cid = String(assoc.id);
        if (!companyDealMap[cid]) {
          companyDealMap[cid] = {
            dealStage: deal.properties?.dealstage || null,
            ownerId:   String(deal.properties?.hubspot_owner_id || ""),
          };
        }
      }
    }
    if (!Object.keys(companyDealMap).length) return new Map();

    // 4. Batch-read company domains + owner
    const idArr    = Object.keys(companyDealMap);
    const idChunks = [];
    for (let i = 0; i < idArr.length; i += 100) idChunks.push(idArr.slice(i, i + 100));

    const domainMap = new Map();
    await Promise.all(idChunks.map(async chunk => {
      const batchRes = await fetch("https://api.hubapi.com/crm/v3/objects/companies/batch/read", {
        method: "POST",
        headers,
        body: JSON.stringify({
          inputs: chunk.map(id => ({ id })),
          properties: ["domain", "website", "hubspot_owner_id"],
        }),
      });
      if (!batchRes.ok) return;
      const batchData = await batchRes.json();
      for (const co of (batchData.results || [])) {
        const raw = co.properties?.domain || co.properties?.website || "";
        if (!raw) continue;
        const domain   = raw.replace(/^https?:\/\/(www\.)?/, "").split("/")[0].toLowerCase();
        const dealInfo = companyDealMap[String(co.id)] || {};
        const ownerId  = co.properties?.hubspot_owner_id || dealInfo.ownerId;
        domainMap.set(domain, {
          repName:   ownerMap[String(ownerId)] || null,
          hasDeal:   true,
          dealStage: dealInfo.dealStage || null,
        });
      }
    }));

    return domainMap;
  } catch (e) {
    console.error("fetchHubspotCompanyData error:", e.message);
    return new Map();
  }
}

// ── Enrich accounts with Factors.ai website journey data ────────────────────
async function enrichWithFactors(accounts) {
  if (!FACTORS_KEY || !accounts.length) return accounts;

  const from = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  const to   = new Date().toISOString().split("T")[0];

  const results = await Promise.allSettled(
    accounts.map(async acct => {
      if (!acct.domain) return acct;
      try {
        const url = `https://api.factors.ai/open/v1/account/${encodeURIComponent(acct.domain)}/journey?from=${from}&to=${to}`;
        const r = await fetch(url, { headers: { Authorization: `Bearer ${FACTORS_KEY}` } });
        if (r.status === 404 || !r.ok) return acct;

        const timelines = await r.json();
        if (!Array.isArray(timelines) || !timelines.length) return acct;

        let totalEvents    = 0;
        let lastFactorsSeen = null;
        const pageMap      = {}; // path → { count, lastVisit }
        const campaignSet  = new Set();

        for (const tl of timelines) {
          // Fallback timestamp from timeline header
          if (tl.user_last_event_at) {
            if (!lastFactorsSeen || new Date(tl.user_last_event_at) > new Date(lastFactorsSeen))
              lastFactorsSeen = tl.user_last_event_at;
          }

          for (const activity of (tl.user_activities || [])) {
            totalEvents++;

            // Extract page URL — handle various Factors field shapes
            const rawUrl = activity.url
              || activity.page_url
              || activity.properties?.url
              || activity.properties?.page_url
              || "";
            if (rawUrl) {
              try {
                const path = new URL(rawUrl).pathname.replace(/\/$/, "") || "/";
                if (!pageMap[path]) pageMap[path] = { count: 0, lastVisit: null };
                pageMap[path].count++;
                const ts = activity.timestamp || activity.event_time || activity.properties?.timestamp;
                if (ts && (!pageMap[path].lastVisit || new Date(ts) > new Date(pageMap[path].lastVisit)))
                  pageMap[path].lastVisit = ts;
                if (ts && (!lastFactorsSeen || new Date(ts) > new Date(lastFactorsSeen)))
                  lastFactorsSeen = ts;
              } catch {}
            }

            // Extract campaign/source signals
            const props    = activity.properties || activity;
            const campaign = props.campaign || props.utm_campaign;
            const medium   = props.medium   || props.utm_medium;
            const source   = props.source   || props.utm_source;
            if (campaign)                                   campaignSet.add(campaign);
            else if (/webinar/i.test(medium + source))      campaignSet.add("Webinar");
            else if (/event/i.test(medium + source))        campaignSet.add("Event");
            else if (/linkedin/i.test(medium + source))     campaignSet.add("LinkedIn");
            else if (/email/i.test(medium + source))        campaignSet.add("Email");
          }
        }

        if (!totalEvents) return acct;

        const factorsPages = Object.entries(pageMap)
          .map(([path, d]) => ({ path, count: d.count, lastVisit: d.lastVisit }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 12);

        return {
          ...acct,
          lastSeen:     lastFactorsSeen || acct.lastSeen,
          signals:      [...acct.signals, { type: "website_visit", count: totalEvents }],
          sources:      [...acct.sources, "Factors"],
          factorsPages,
          campaigns:    [...campaignSet],
        };
      } catch { return acct; }
    })
  );

  return results.map((r, i) => r.status === "fulfilled" ? r.value : accounts[i]);
}

// ── Fetch HubSpot active deal domains (to exclude from digest) ───────────────
async function fetchHubspotActiveDomains() {
  if (!HUBSPOT_TOKEN) return new Set();
  const headers = { Authorization: `Bearer ${HUBSPOT_TOKEN}`, "Content-Type": "application/json" };
  try {
    // Search for all open (non-closed) deals, pull their company associations
    const searchRes = await fetch("https://api.hubapi.com/crm/v3/objects/deals/search", {
      method: "POST",
      headers,
      body: JSON.stringify({
        filterGroups: [{
          filters: [{ propertyName: "hs_is_closed", operator: "EQ", value: "false" }],
        }],
        properties: ["dealname", "dealstage"],
        associations: ["companies"],
        limit: 200,
      }),
    });
    if (!searchRes.ok) { console.error("HubSpot search error:", searchRes.status); return new Set(); }
    const searchData = await searchRes.json();

    // Collect unique company IDs across all active deals
    const companyIds = new Set();
    for (const deal of (searchData.results || [])) {
      for (const assoc of (deal.associations?.companies?.results || [])) {
        companyIds.add(String(assoc.id));
      }
    }
    if (!companyIds.size) return new Set();

    // Batch-read company domains (max 100 per request)
    const idChunks = [];
    const idArr = [...companyIds];
    for (let i = 0; i < idArr.length; i += 100) idChunks.push(idArr.slice(i, i + 100));

    const domains = new Set();
    await Promise.all(idChunks.map(async chunk => {
      const batchRes = await fetch("https://api.hubapi.com/crm/v3/objects/companies/batch/read", {
        method: "POST",
        headers,
        body: JSON.stringify({
          inputs: chunk.map(id => ({ id })),
          properties: ["domain", "website"],
        }),
      });
      if (!batchRes.ok) return;
      const batchData = await batchRes.json();
      for (const co of (batchData.results || [])) {
        const raw = co.properties?.domain || co.properties?.website || "";
        if (raw) domains.add(raw.replace(/^https?:\/\/(www\.)?/, "").split("/")[0].toLowerCase());
      }
    }));

    return domains;
  } catch (e) {
    console.error("fetchHubspotActiveDomains error:", e.message);
    return new Set();
  }
}

// ── Score each account ───────────────────────────────────────────────────────
function scoreAccount(account) {
  let score = 0;

  const stage = (account.buyingStage || "").toLowerCase();
  if      (stage.includes("decision"))    score += 40;
  else if (stage.includes("consider"))   score += 25;
  else if (stage.includes("aware"))      score += 10;

  const level = (account.activityLevel || "").toLowerCase();
  if      (level === "high")   score += 15;
  else if (level === "medium") score += 8;

  for (const sig of account.signals) {
    if (sig.type === "pricing_view")          score += 30;
    if (sig.type === "competitor_comparison") score += 25;
    if (sig.type === "category_browse")       score += 10;
    if (sig.type === "profile_view")          score += Math.min((sig.count || 1) * 2, 12);
    if (sig.type === "website_visit")         score += Math.min((sig.count || 1) * 2, 20);
  }

  // Recency bonus
  if (account.lastSeen) {
    const daysAgo = (Date.now() - new Date(account.lastSeen).getTime()) / 86400000;
    if      (daysAgo < 2) score += 15;
    else if (daysAgo < 7) score += 8;
  }

  return score;
}

// ── Format a date string ─────────────────────────────────────────────────────
function fmtDate(ts) {
  if (!ts) return "recently";
  try {
    return new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  } catch { return "recently"; }
}

// ── Signal summary line ──────────────────────────────────────────────────────
function signalSummary(signals) {
  const parts = [];
  for (const sig of signals) {
    if (sig.type === "pricing_view")          parts.push(`💰 Pricing page (${sig.count}x)`);
    if (sig.type === "competitor_comparison") {
      const vs = (sig.competitors || []).slice(0, 2).join(", ");
      parts.push(vs ? `🆚 vs ${vs}` : `🆚 Competitor comparison`);
    }
    if (sig.type === "category_browse")       parts.push("🔍 Browsing category");
    if (sig.type === "profile_view")          parts.push(`👀 Profile (${sig.count}x)`);
    if (sig.type === "website_visit")         parts.push(`🌐 Website (${sig.count} events)`);
  }
  return parts.join(" · ") || "General activity";
}

// ── Stage emoji ──────────────────────────────────────────────────────────────
function stageEmoji(stage) {
  const s = (stage || "").toLowerCase();
  if (s.includes("decision"))   return "🔴";
  if (s.includes("consider"))   return "🟡";
  if (s.includes("aware"))      return "🟢";
  return "⚪";
}

// ── Build Slack Block Kit payload ────────────────────────────────────────────
function buildSlackBlocks(accounts, date) {
  const blocks = [];

  blocks.push({
    type: "header",
    text: { type: "plain_text", text: "🔥 Hot Accounts — Intent Digest", emoji: true },
  });

  blocks.push({
    type: "context",
    elements: [{
      type: "mrkdwn",
      text: `${date} · G2 Intent + Factors · *${accounts.length} account${accounts.length !== 1 ? "s" : ""}* showing buying signals · not in HubSpot pipeline`,
    }],
  });

  blocks.push({ type: "divider" });

  for (const acct of accounts) {
    const stageLine = acct.buyingStage
      ? `${stageEmoji(acct.buyingStage)} *${acct.buyingStage}*`
      : "";
    const sigLine   = signalSummary(acct.signals);
    const lastLine  = `Last seen: ${fmtDate(acct.lastSeen)}`;

    const lines = [`*${acct.name}*`];
    if (stageLine) lines.push(stageLine);
    lines.push(sigLine);
    lines.push(lastLine);

    blocks.push({
      type: "section",
      text: { type: "mrkdwn", text: lines.join("  ·  ") },
    });
  }

  blocks.push({ type: "divider" });

  blocks.push({
    type: "context",
    elements: [{
      type: "mrkdwn",
      text: `<${APP_URL}/hot-accounts|Open Hot Accounts ↗>  ·  Powered by Testsigma Intelligence`,
    }],
  });

  return blocks;
}

// ── Post to Slack ────────────────────────────────────────────────────────────
async function postToSlack(blocks) {
  if (!SLACK_TOKEN) throw new Error("SLACK_BOT_TOKEN not configured");

  const r = await fetch("https://slack.com/api/chat.postMessage", {
    method:  "POST",
    headers: { Authorization: `Bearer ${SLACK_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      channel: DIGEST_CHANNEL,
      text:    "🔥 Hot Accounts — Intent Digest",  // fallback for notifications
      blocks,
    }),
  });

  const data = await r.json();
  if (!data.ok) throw new Error(`Slack error: ${data.error}`);
  return data;
}

// ── Main handler ─────────────────────────────────────────────────────────────
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  const previewOnly = req.method === "GET" && req.query.preview === "true";
  const debugMode   = req.method === "GET" && req.query.debug === "true";

  try {
    // 1. Fetch G2 accounts + HubSpot company data in parallel
    const [g2Accounts, hsCompanyData] = await Promise.all([
      fetchG2Accounts(),
      fetchHubspotCompanyData(),
    ]);

    // 2. Deduplicate G2 by domain
    const byDomain = {};
    for (const acct of g2Accounts) {
      const key = acct.domain || acct.name.toLowerCase();
      if (!byDomain[key]) byDomain[key] = acct;
      else {
        byDomain[key].signals.push(...acct.signals);
        for (const s of acct.sources) {
          if (!byDomain[key].sources.includes(s)) byDomain[key].sources.push(s);
        }
      }
    }

    // 3. Annotate all accounts with HubSpot rep + deal info (no filtering)
    const candidates = Object.values(byDomain).map(a => {
      const hs = a.domain ? hsCompanyData.get(a.domain) : null;
      return {
        ...a,
        repName:   hs?.repName   || null,
        hasDeal:   hs?.hasDeal   || false,
        dealStage: hs?.dealStage || null,
      };
    });

    // 4. Enrich with Factors.ai website journey data
    const enriched = await enrichWithFactors(candidates);

    // 5. Score + rank — no cap for UI, cap at 10 for Slack digest
    const ranked = enriched
      .map(a => ({ ...a, score: scoreAccount(a) }))
      .filter(a => a.score > 0)
      .sort((a, b) => b.score - a.score);

    if (debugMode) {
      return res.json({
        g2AccountCount:      g2Accounts.length,
        hsCompanyCount:      hsCompanyData.size,
        enrichedWithFactors: enriched.filter(a => a.sources.includes("Factors")).length,
        ranked: ranked.slice(0, 5),
      });
    }

    if (previewOnly) {
      return res.json({ accounts: ranked, total: ranked.length, channel: DIGEST_CHANNEL });
    }

    if (!ranked.length) {
      return res.json({ ok: true, sent: false, reason: "No accounts with intent signals found" });
    }

    // Build + post (Slack digest capped at top 10)
    const date   = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const blocks = buildSlackBlocks(ranked.slice(0, 10), date);
    await postToSlack(blocks);

    return res.json({ ok: true, sent: true, accountCount: ranked.length, channel: DIGEST_CHANNEL });

  } catch (e) {
    console.error("slack-digest error:", e);
    return res.status(500).json({ error: e.message });
  }
};
