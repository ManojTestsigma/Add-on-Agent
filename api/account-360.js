// api/account-360.js
// GET ?q=stripe.com  OR  ?q=Stripe Corp
// Returns unified account intelligence from HubSpot, Gong, G2, Factors + Claude brief

import { list, put } from "@vercel/blob";

const HUBSPOT_TOKEN = process.env.HUBSPOT_TOKEN;
const G2_TOKEN      = process.env.G2_API_TOKEN;
const FACTORS_KEY   = process.env.FACTORS_API_KEY;
const GONG_KEY      = process.env.GONG_ACCESS_KEY;
const GONG_SECRET   = process.env.GONG_SECRET;
const ANTHROPIC_KEY = process.env.ANTHROPIC_KEY;
const ATTIVE_KEY    = process.env.ATTIVE_API_KEY;
const BLOB_TOKEN    = process.env.BCBLOB_READ_WRITE_TOKEN;
const GONG_BASE     = "https://api.gong.io/v2";

function toSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function gongAuth() {
  return "Basic " + Buffer.from(`${GONG_KEY}:${GONG_SECRET}`).toString("base64");
}

function isDomain(q) {
  return /^[a-z0-9-]+\.[a-z]{2,}$/i.test(q.trim()) && !q.includes(" ");
}

function normaliseDomain(raw = "") {
  return raw.replace(/^https?:\/\/(www\.)?/, "").split("/")[0].toLowerCase().trim();
}

// ── HubSpot: company + deal + contacts ───────────────────────────────────────
async function fetchHubspot(query) {
  if (!HUBSPOT_TOKEN) return null;
  const h = { Authorization: `Bearer ${HUBSPOT_TOKEN}`, "Content-Type": "application/json" };

  try {
    // 1. Search company by domain OR name
    const filterGroups = isDomain(query)
      ? [{ filters: [{ propertyName: "domain", operator: "EQ", value: normaliseDomain(query) }] }]
      : [{ filters: [{ propertyName: "name", operator: "CONTAINS_TOKEN", value: query }] }];

    const coSearch = await fetch("https://api.hubapi.com/crm/v3/objects/companies/search", {
      method: "POST", headers: h,
      body: JSON.stringify({
        filterGroups,
        properties: ["name", "domain", "industry", "numberofemployees", "city", "country", "hubspot_owner_id", "hs_lead_status", "annualrevenue"],
        limit: 1,
      }),
    });
    if (!coSearch.ok) return null;
    const coData = await coSearch.json();
    const company = coData.results?.[0];
    if (!company) return { found: false };

    const coId     = company.id;
    const coProps  = company.properties || {};
    const ownerId  = coProps.hubspot_owner_id;
    const domain   = coProps.domain || "";

    // 2. Parallel: deals + contacts + owner
    const [dealsAssocRes, contactsAssocRes, ownersRes] = await Promise.all([
      fetch(`https://api.hubapi.com/crm/v3/objects/companies/${coId}/associations/deals`, { headers: h }),
      fetch(`https://api.hubapi.com/crm/v3/objects/companies/${coId}/associations/contacts`, { headers: h }),
      fetch("https://api.hubapi.com/crm/v3/owners?limit=200", { headers: h }),
    ]);

    // Owner map
    const ownerMap = {};
    if (ownersRes.ok) {
      const od = await ownersRes.json();
      for (const o of (od.results || [])) {
        ownerMap[String(o.id)] = [o.firstName, o.lastName].filter(Boolean).join(" ") || o.email;
      }
    }

    // Deals
    let deals = [];
    if (dealsAssocRes.ok) {
      const da = await dealsAssocRes.json();
      const dealIds = (da.results || []).map(r => ({ id: r.id })).slice(0, 10);
      if (dealIds.length) {
        const dealBatch = await fetch("https://api.hubapi.com/crm/v3/objects/deals/batch/read", {
          method: "POST", headers: h,
          body: JSON.stringify({ inputs: dealIds, properties: ["dealname", "dealstage", "amount", "closedate", "hubspot_owner_id", "hs_is_closed"] }),
        });
        if (dealBatch.ok) {
          const db = await dealBatch.json();
          deals = (db.results || []).map(d => ({
            name:      d.properties.dealname,
            stage:     d.properties.dealstage,
            amount:    d.properties.amount ? parseFloat(d.properties.amount) : null,
            closeDate: d.properties.closedate,
            closed:    d.properties.hs_is_closed === "true",
            owner:     ownerMap[String(d.properties.hubspot_owner_id)] || null,
          })).sort((a, b) => (a.closed ? 1 : 0) - (b.closed ? 1 : 0)); // open deals first
        }
      }
    }

    // Contacts
    let contacts = [];
    if (contactsAssocRes.ok) {
      const ca = await contactsAssocRes.json();
      const contactIds = (ca.results || []).map(r => ({ id: r.id })).slice(0, 6);
      if (contactIds.length) {
        const contactBatch = await fetch("https://api.hubapi.com/crm/v3/objects/contacts/batch/read", {
          method: "POST", headers: h,
          body: JSON.stringify({ inputs: contactIds, properties: ["firstname", "lastname", "email", "jobtitle", "phone"] }),
        });
        if (contactBatch.ok) {
          const cb = await contactBatch.json();
          contacts = (cb.results || []).map(c => ({
            name:  [c.properties.firstname, c.properties.lastname].filter(Boolean).join(" "),
            title: c.properties.jobtitle || null,
            email: c.properties.email    || null,
            phone: c.properties.phone    || null,
          })).filter(c => c.name);
        }
      }
    }

    return {
      found:    true,
      domain,
      name:     coProps.name,
      industry: coProps.industry   || null,
      size:     coProps.numberofemployees || null,
      city:     coProps.city       || null,
      country:  coProps.country    || null,
      owner:    ownerMap[String(ownerId)] || null,
      deals,
      contacts,
    };
  } catch (e) {
    console.error("fetchHubspot error:", e.message);
    return null;
  }
}

// ── Gong: recent calls for account ───────────────────────────────────────────
async function fetchGong(companyName) {
  if (!GONG_KEY || !GONG_SECRET) return null;
  const auth = gongAuth();

  try {
    const from = new Date();
    from.setDate(from.getDate() - 90);

    // Fetch + paginate until we find a match (max 5 pages)
    const nameLower = companyName.toLowerCase().trim();
    let allCalls = [], cursor = null;

    for (let page = 0; page < 5; page++) {
      const params = new URLSearchParams({
        fromDateTime: from.toISOString(),
        toDateTime:   new Date().toISOString(),
      });
      if (cursor) params.set("cursor", cursor);

      const r = await fetch(`${GONG_BASE}/calls?${params}`, {
        headers: { Authorization: auth, accept: "application/json" },
      });
      if (!r.ok) break;
      const data = await r.json();
      const pageCalls = data.calls || [];
      allCalls = allCalls.concat(pageCalls);

      const hits = pageCalls.filter(c => JSON.stringify(c).toLowerCase().includes(nameLower));
      if (hits.length) break; // found on this page — stop early

      cursor = data.records?.cursor || null;
      if (!cursor || !pageCalls.length) break;
    }

    const matched = allCalls
      .filter(c => JSON.stringify(c).toLowerCase().includes(nameLower))
      .sort((a, b) => new Date(b.started || 0) - new Date(a.started || 0))
      .slice(0, 5);

    if (!matched.length) return { found: false, callCount: 0 };

    // Build user map for rep names
    const usersRes = await fetch(`${GONG_BASE}/users`, {
      headers: { Authorization: auth, accept: "application/json" },
    });
    const userMap = {};
    if (usersRes.ok) {
      const ud = await usersRes.json();
      for (const u of (ud.users || [])) {
        userMap[u.id] = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.emailAddress;
      }
    }

    // Get transcript for most recent call only
    const recent = matched[0];
    let recentThemes = null;
    if (recent?.id) {
      try {
        const txRes = await fetch(`${GONG_BASE}/calls/transcript`, {
          method: "POST",
          headers: { Authorization: auth, "Content-Type": "application/json" },
          body: JSON.stringify({ filter: { callIds: [recent.id] } }),
        });
        if (txRes.ok && ANTHROPIC_KEY) {
          const txData = await txRes.json();
          let text = "";
          for (const ct of (txData.callTranscripts || [])) {
            for (const seg of (ct.transcript || [])) {
              for (const s of (seg.sentences || [])) { if (s.text) text += s.text + " "; }
            }
          }
          if (text.trim()) {
            const cr = await fetch("https://api.anthropic.com/v1/messages", {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-api-key": ANTHROPIC_KEY, "anthropic-version": "2023-06-01" },
              body: JSON.stringify({
                model: "claude-haiku-4-5", max_tokens: 200,
                messages: [{ role: "user", content: `From this call transcript, extract 2-3 key themes as a short comma-separated list (e.g. "Pricing discussion, Integration questions, Security concerns"). Only the list, no preamble.\n\nTRANSCRIPT:\n${text.slice(0, 3000)}` }],
              }),
            });
            if (cr.ok) {
              const cd = await cr.json();
              recentThemes = cd.content?.[0]?.text?.trim() || null;
            }
          }
        }
      } catch {}
    }

    return {
      found:     true,
      callCount: matched.length,
      calls:     matched.map(c => ({
        id:       c.id,
        title:    c.title || "Untitled Call",
        date:     c.started || c.scheduled || null,
        duration: c.duration || 0,
        rep:      userMap[c.primaryUserId] || userMap[c.ownerId] || null,
      })),
      recentThemes,
    };
  } catch (e) {
    console.error("fetchGong error:", e.message);
    return null;
  }
}

// ── G2: intent for a domain ───────────────────────────────────────────────────
async function fetchG2(domain) {
  if (!G2_TOKEN || !domain) return null;
  try {
    const url = `https://data.g2.com/api/v1/intent-history?filter[company_domain]=${encodeURIComponent(domain)}&page[size]=5`;
    const r = await fetch(url, {
      headers: { Authorization: `Token token=${G2_TOKEN}`, "Content-Type": "application/vnd.api+json", Accept: "application/vnd.api+json" },
    });
    // Fallback: if filter not supported, fetch all and find domain
    const data = await r.json();
    const items = data.data || [];
    const rec = items.find(i => (i.attributes?.company_domain || "").toLowerCase() === domain) || items[0];
    if (!rec) return { found: false };
    const a = rec.attributes || {};
    return {
      found:         true,
      buyingStage:   a.buying_stage   || null,
      activityLevel: a.activity_level || null,
      lastSeen:      a.last_seen_at   || null,
      pricingViews:  a.pricing_pageviews || 0,
      comparisonViews: a.comparison_pageviews || 0,
      competitors:   (a.compared_products || []).map(p => p.name || p.slug).filter(Boolean),
    };
  } catch (e) {
    console.error("fetchG2 error:", e.message);
    return null;
  }
}

// ── Factors: website journey for domain ──────────────────────────────────────
async function fetchFactors(domain) {
  if (!FACTORS_KEY || !domain) return null;
  try {
    const from = new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0];
    const to   = new Date().toISOString().split("T")[0];
    const r = await fetch(`https://api.factors.ai/open/v1/account/${encodeURIComponent(domain)}/journey?from=${from}&to=${to}`, {
      headers: { Authorization: `Bearer ${FACTORS_KEY}` },
    });
    if (!r.ok) return { found: false };
    const timelines = await r.json();
    if (!Array.isArray(timelines) || !timelines.length) return { found: false };

    let totalEvents = 0, lastSeen = null;
    const pageMap = {}, campaigns = new Set();

    for (const tl of timelines) {
      for (const act of (tl.user_activities || [])) {
        totalEvents++;
        const rawUrl = act.url || act.page_url || act.properties?.url || "";
        if (rawUrl) {
          try {
            const path = new URL(rawUrl).pathname.replace(/\/$/, "") || "/";
            if (path !== "/") {
              pageMap[path] = (pageMap[path] || 0) + 1;
            }
          } catch {}
        }
        const props = act.properties || act;
        const camp  = props.campaign || props.utm_campaign;
        if (camp) campaigns.add(camp);
        const ts = act.timestamp || act.event_time || tl.user_last_event_at;
        if (ts && (!lastSeen || new Date(ts) > new Date(lastSeen))) lastSeen = ts;
      }
      if (tl.user_last_event_at && (!lastSeen || new Date(tl.user_last_event_at) > new Date(lastSeen)))
        lastSeen = tl.user_last_event_at;
    }

    if (!totalEvents) return { found: false };

    return {
      found:        true,
      totalEvents,
      lastSeen,
      campaigns:    [...campaigns],
      pages:        Object.entries(pageMap)
        .map(([path, count]) => ({ path, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
    };
  } catch (e) {
    console.error("fetchFactors error:", e.message);
    return null;
  }
}

// ── Attive: call API, save to Blob (so Attive KB stays current), return data ──
async function fetchAttive(companyName) {
  if (!ATTIVE_KEY) return { found: false };
  const slug = toSlug(companyName);

  // 1. Check cache first (Vercel Blob)
  if (BLOB_TOKEN) {
    try {
      const { blobs } = await list({ prefix: `accounts/${slug}`, token: BLOB_TOKEN });
      if (blobs.length) {
        const cached = await fetch(blobs[0].downloadUrl, { cache: "no-store" }).then(r => r.json());
        const raw = cached.raw || cached.presale?.overview || "";
        return { found: true, fromCache: true, raw, syncedAt: cached.syncedAt || null };
      }
    } catch {}
  }

  // 2. Call Attive API (8s timeout — uncached accounts can hang indefinitely)
  try {
    const prompt = `Summarize everything you know about "${companyName}": who they are, deal stage, pain points, tech stack, competitors evaluated, and latest activity.`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const r = await fetch("https://app.attive.ai/api/chat", {
      method: "POST",
      headers: { Authorization: `Bearer ${ATTIVE_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: prompt }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    if (!r.ok) return { found: false };
    const d = await r.json();
    const raw = d.response || "";
    if (!raw) return { found: false };

    const syncedAt = new Date().toISOString();
    const record = {
      accountName: companyName, slug, syncedAt, raw,
      presale:  { overview: raw, painPoints: raw, techStack: raw, competitive: raw, conversations: raw },
      postsale: { adoptionHealth: raw, supportRisks: raw, expansionSignals: raw, csmNotes: raw, recentActivity: raw },
      errors: [],
    };

    // 3. Save to Blob so Attive KB is up to date
    if (BLOB_TOKEN) {
      put(`accounts/${slug}.json`, JSON.stringify(record, null, 2), {
        access: "public", addRandomSuffix: false, token: BLOB_TOKEN,
      }).catch(() => {});
    }

    return { found: true, fromCache: false, raw, syncedAt };
  } catch (e) {
    console.error("fetchAttive error:", e.message);
    return { found: false };
  }
}

// ── Claude: situation brief ───────────────────────────────────────────────────
async function generateBrief(companyName, hs, gong, g2, factors) {
  if (!ANTHROPIC_KEY) return null;
  try {
    const lines = [`Account: ${companyName}`];

    if (hs?.found) {
      const openDeal = hs.deals?.find(d => !d.closed);
      if (openDeal) lines.push(`HubSpot Deal: "${openDeal.name}" | Stage: ${openDeal.stage} | Value: ${openDeal.amount ? "$" + openDeal.amount.toLocaleString() : "unknown"} | Closes: ${openDeal.closeDate || "TBC"} | Rep: ${openDeal.owner || hs.owner || "unassigned"}`);
      else lines.push(`HubSpot: No open deal. Owner: ${hs.owner || "unassigned"}`);
      if (hs.contacts?.length) lines.push(`Contacts: ${hs.contacts.map(c => `${c.name}${c.title ? " (" + c.title + ")" : ""}`).join(", ")}`);
    }

    if (gong?.found) {
      const last = gong.calls?.[0];
      const lastDate = last?.date ? new Date(last.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "unknown";
      lines.push(`Gong: ${gong.callCount} call(s) in last 90 days. Last call: ${lastDate} (${Math.round((last?.duration || 0) / 60)}m)${gong.recentThemes ? ". Themes: " + gong.recentThemes : ""}`);
    }

    if (g2?.found) {
      lines.push(`G2: ${g2.buyingStage || "unknown"} stage | Activity: ${g2.activityLevel || "unknown"}${g2.competitors?.length ? " | Comparing with: " + g2.competitors.join(", ") : ""}${g2.pricingViews > 0 ? " | Pricing page: " + g2.pricingViews + "x" : ""}`);
    }

    if (factors?.found) {
      const topPages = factors.pages?.slice(0, 3).map(p => p.path).join(", ");
      lines.push(`Website: ${factors.totalEvents} events in last 30 days. Top pages: ${topPages || "n/a"}`);
    }

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": ANTHROPIC_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-haiku-4-5", max_tokens: 180,
        messages: [{
          role: "user",
          content: `${lines.join("\n")}\n\nIn exactly 2 sentences: (1) where does this account stand right now, (2) what is the single best next action for the rep. Be specific and direct. No preamble.`,
        }],
      }),
    });
    if (!r.ok) return null;
    const d = await r.json();
    return d.content?.[0]?.text?.trim() || null;
  } catch { return null; }
}

// ── Main handler ──────────────────────────────────────────────────────────────
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  const query = (req.query.q || "").trim();
  if (!query || query.length < 2) {
    return res.status(400).json({ error: "q param required (company name or domain)" });
  }

  try {
    // Determine domain for G2 + Factors
    const domainGuess = isDomain(query) ? normaliseDomain(query) : null;

    // 1. HubSpot first — we need the domain it stores before running G2/Factors
    const hs = await fetchHubspot(query);
    const domain = domainGuess || (hs?.found ? normaliseDomain(hs.domain || "") : null);
    const companyName = hs?.found ? hs.name : query;

    // 2. Remaining sources in parallel
    const [gong, g2, factors, attive] = await Promise.all([
      fetchGong(companyName).catch(() => null),
      fetchG2(domain).catch(() => null),
      fetchFactors(domain).catch(() => null),
      fetchAttive(companyName).catch(() => null),
    ]);

    // 3. Claude brief
    const brief = await generateBrief(companyName, hs, gong, g2, factors).catch(() => null);

    return res.json({
      query,
      companyName,
      domain,
      brief,
      hs:      hs      || null,
      gong:    gong    || null,
      g2:      g2      || null,
      factors: factors || null,
      attive:  attive  || null,
    });
  } catch (e) {
    console.error("account-360 error:", e);
    return res.status(500).json({ error: e.message });
  }
}
