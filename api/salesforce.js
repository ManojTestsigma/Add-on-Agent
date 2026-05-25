// api/salesforce.js — Salesforce funnel data for Funnel Analysis app
// ESM — Vercel serverless function
//
// GTM Playbook field definitions (Nov 2025):
//   Lead Source:      Organic Search, Paid Search, Organic Social, Paid Social,
//                     Email Marketing, Direct Traffic, Referral, Other Campaigns,
//                     Offline Sources, AI Referral
//   Lead Status:      New → Attempted to Connect → Connected → Nurturing → Converted → Unqualified
//   Lifecycle Stage:  Lead → MQL → SQL → Opportunity → Park → Customer → Closed Lost → Churned
//   Deal Stages:      Discovery → Demo Completed → Qualified → Co-Creation/POC →
//                     Proposal/Price Quote → Negotiation/Review → Park → Closed Won → Closed Lost

// ── SOQL injection defense ─────────────────────────────────────────────────────
// Escape single quotes and backslashes per SOQL spec.
function escapeSoql(str) {
  if (typeof str !== "string") return "";
  return str.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}
// Salesforce IDs are 15 or 18 alphanumeric chars.
function isSalesforceId(str) {
  return typeof str === "string" && /^[a-zA-Z0-9]{15,18}$/.test(str);
}
// Quarter filter must match Q[1-4]-YYYY.
function isValidQuarter(str) {
  return typeof str === "string" && /^Q[1-4]-\d{4}$/.test(str);
}

// ── GTM stage ordering (funnel top → bottom) ──────────────────────────────────
const LIFECYCLE_ORDER = [
  "Subscriber", "Lead",
  "Marketing Qualified Lead", "MQL",
  "Product Qualified Lead",
  "Sales Qualified Lead", "SQL",
  "Opportunity",
  "Park",
  "Customer", "Evangelist",
  "Closed Lost", "Churned",
];
const DEAL_STAGE_ORDER = [
  "Discovery", "Demo Completed", "Qualified", "Co-Creation/POC",
  "Proposal/Price Quote", "Negotiation/Review", "Park", "Closed Won", "Closed Lost",
];
// Stages that count as "active pipeline" (exclude terminal states)
const PIPELINE_STAGES = ["Discovery", "Demo Completed", "Qualified", "Co-Creation/POC", "Proposal/Price Quote", "Negotiation/Review"];

// GTM motion classification — outbound sources (everything else is inbound)
const OUTBOUND_SOURCES = ["Field Event", "Outbound", "Partner", "Referrals", "Referral", "Webinar"];

// ── Auth: client credentials OAuth ─────────────────────────────────────────────
async function tryTokenEndpoint(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json();
  return { ok: res.ok && !!data.access_token, status: res.status, data };
}

function getEndpoints(inst) {
  return [
    `${inst}/services/oauth2/token`,
    "https://login.salesforce.com/services/oauth2/token",
    "https://test.salesforce.com/services/oauth2/token",
  ];
}

async function getAccessToken() {
  const { SALESFORCE_CONSUMER_KEY, SALESFORCE_CONSUMER_SECRET, SALESFORCE_INSTANCE_URL } = process.env;
  if (!SALESFORCE_CONSUMER_KEY || !SALESFORCE_CONSUMER_SECRET || !SALESFORCE_INSTANCE_URL) {
    throw new Error("Missing Salesforce env vars");
  }

  const inst = SALESFORCE_INSTANCE_URL.replace(/\/+$/, "").replace(/^http:\/\//, "https://");
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: SALESFORCE_CONSUMER_KEY,
    client_secret: SALESFORCE_CONSUMER_SECRET,
  });

  const endpoints = getEndpoints(inst);
  for (const ep of endpoints) {
    const result = await tryTokenEndpoint(ep, body);
    if (result.ok) return { token: result.data.access_token, instanceUrl: result.data.instance_url || inst };
  }

  throw new Error("SF auth failed on all endpoints");
}

// Debug auth
async function debugAuth() {
  const { SALESFORCE_CONSUMER_KEY, SALESFORCE_CONSUMER_SECRET, SALESFORCE_INSTANCE_URL } = process.env;
  const inst = (SALESFORCE_INSTANCE_URL || "").replace(/\/+$/, "").replace(/^http:\/\//, "https://");
  const results = { envVars: {
    SALESFORCE_INSTANCE_URL: inst || "(not set)",
    SALESFORCE_CONSUMER_KEY: SALESFORCE_CONSUMER_KEY ? `${SALESFORCE_CONSUMER_KEY.slice(0, 8)}...` : "(not set)",
    SALESFORCE_CONSUMER_SECRET: SALESFORCE_CONSUMER_SECRET ? "****set****" : "(not set)",
  }, endpoints: [] };

  if (!SALESFORCE_CONSUMER_KEY || !SALESFORCE_CONSUMER_SECRET || !inst) return results;

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: SALESFORCE_CONSUMER_KEY,
    client_secret: SALESFORCE_CONSUMER_SECRET,
  });

  for (const ep of getEndpoints(inst)) {
    try {
      const r = await tryTokenEndpoint(ep, body);
      results.endpoints.push({ url: ep, status: r.status, error: r.data.error || null, errorDesc: r.data.error_description || null, gotToken: r.ok });
    } catch (e) {
      results.endpoints.push({ url: ep, error: e.message });
    }
  }
  return results;
}

// ── SF query helpers ───────────────────────────────────────────────────────────
const API = "/services/data/v59.0";

async function sfQuery(token, instanceUrl, soql) {
  const url = `${instanceUrl}${API}/query?q=${encodeURIComponent(soql)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`SOQL error: ${err}`);
  }
  return res.json();
}

async function sfDescribe(token, instanceUrl, objectName) {
  const url = `${instanceUrl}${API}/sobjects/${objectName}/describe`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Describe ${objectName} failed`);
  return res.json();
}

// ── Lifecycle field discovery ──────────────────────────────────────────────────
// Scans Contact and Lead describe for lifecycle/stage picklist fields.
// Returns the actual API field name in your SF org.
async function discoverLifecycleField(token, instanceUrl) {
  // Try Contact first — GTM playbook uses lifecycle stages on Contact
  const contactDesc = await sfDescribe(token, instanceUrl, "Contact");
  const contactCandidates = contactDesc.fields.filter(f => {
    const n = f.name.toLowerCase();
    return f.type === "picklist" && (
      n.includes("lifecycle") || n.includes("life_cycle") || n.includes("stage")
    );
  });
  // Prefer a field whose picklist values match our GTM lifecycle stages
  for (const field of contactCandidates) {
    const vals = field.picklistValues.filter(v => v.active).map(v => v.value);
    const matchCount = LIFECYCLE_ORDER.filter(s => vals.includes(s)).length;
    if (matchCount >= 3) {
      return { object: "Contact", fieldName: field.name, stages: vals, matchCount };
    }
  }
  // If any lifecycle-named field exists, use it
  if (contactCandidates.length > 0) {
    const field = contactCandidates[0];
    return {
      object: "Contact", fieldName: field.name,
      stages: field.picklistValues.filter(v => v.active).map(v => v.value),
    };
  }
  // Fallback: Lead Status
  const leadDesc = await sfDescribe(token, instanceUrl, "Lead");
  const statusField = leadDesc.fields.find(f => f.name === "Status");
  if (statusField) {
    return {
      object: "Lead", fieldName: "Status",
      stages: statusField.picklistValues.filter(v => v.active).map(v => v.value),
    };
  }
  return { object: null, fieldName: null, stages: [] };
}

// ── Quarter helpers ────────────────────────────────────────────────────────────
function quarterDates(q) {
  const [qStr, year] = q.split("-");
  const qNum = parseInt(qStr.replace("Q", ""), 10);
  const startMonth = (qNum - 1) * 3 + 1;
  const endMonth = startMonth + 3;
  const pad = n => String(n).padStart(2, "0");
  if (endMonth <= 12) {
    return { start: `${year}-${pad(startMonth)}-01`, end: `${year}-${pad(endMonth)}-01` };
  }
  return { start: `${year}-${pad(startMonth)}-01`, end: `${parseInt(year) + 1}-01-01` };
}

function generateQuarters() {
  const now = new Date();
  const curY = now.getFullYear();
  const curQ = Math.ceil((now.getMonth() + 1) / 3);
  const quarters = [];
  for (let i = 0; i < 8; i++) {
    let q = curQ - i;
    let y = curY;
    while (q <= 0) { q += 4; y--; }
    quarters.push(`Q${q}-${y}`);
  }
  return quarters;
}

// ── WHERE clause builder ───────────────────────────────────────────────────────
// SF doesn't allow nested semi-joins, so for Opportunity/Account we pre-resolve
// IDs in a separate step and pass them via `resolvedIds`.
// resolvedIds = { oppIds: [...], accountIds: [...] } — populated by prefetchFilterIds()
function buildWhere(filters, objectType, resolvedIds) {
  const clauses = [];
  if (filters.quarter && isValidQuarter(filters.quarter)) {
    const { start, end } = quarterDates(filters.quarter);
    clauses.push(`CreatedDate >= ${start}T00:00:00Z AND CreatedDate < ${end}T00:00:00Z`);
  }
  if (filters.rep && isSalesforceId(filters.rep)) {
    clauses.push(`OwnerId = '${filters.rep}'`);
  }
  // Lead Source — direct on Contact/Lead, via pre-resolved IDs on Account/Opp
  if (filters.leadSource) {
    const safeLeadSource = escapeSoql(filters.leadSource);
    if (objectType === "Contact" || objectType === "Lead") {
      clauses.push(`LeadSource = '${safeLeadSource}'`);
    } else if (objectType === "Account" && resolvedIds.accountIds) {
      if (resolvedIds.accountIds.length === 0) clauses.push("Id = 'NONE'");
      else clauses.push(`Id IN ('${resolvedIds.accountIds.filter(isSalesforceId).join("','")}')`);
    } else if (objectType === "Opportunity" && resolvedIds.oppIds) {
      if (resolvedIds.oppIds.length === 0) clauses.push("Id = 'NONE'");
      else clauses.push(`Id IN ('${resolvedIds.oppIds.filter(isSalesforceId).join("','")}')`);
    }
  }
  // Pipeline Source — LeadSource on the Opportunity object (direct, no subquery needed)
  if (filters.pipelineSource && objectType === "Opportunity") {
    clauses.push(`LeadSource = '${escapeSoql(filters.pipelineSource)}'`);
  }
  // Motion: Inbound vs Outbound — applies to LeadSource on Contact/Lead/Opportunity
  // Inbound = everything NOT in OUTBOUND_SOURCES; Outbound = only OUTBOUND_SOURCES
  if (filters.motion === "inbound" || filters.motion === "outbound") {
    const outList = OUTBOUND_SOURCES.map(s => `'${escapeSoql(s)}'`).join(",");
    const op = filters.motion === "inbound" ? "NOT IN" : "IN";
    if (objectType === "Contact" || objectType === "Lead" || objectType === "Opportunity") {
      clauses.push(`LeadSource ${op} (${outList})`);
    } else if (objectType === "Account" && resolvedIds.accountIds) {
      if (resolvedIds.accountIds.length === 0) clauses.push("Id = 'NONE'");
      else clauses.push(`Id IN ('${resolvedIds.accountIds.filter(isSalesforceId).join("','")}')`);
    }
  }
  // Campaign
  if (filters.campaign && isSalesforceId(filters.campaign)) {
    if (objectType === "Contact") {
      clauses.push(`Id IN (SELECT ContactId FROM CampaignMember WHERE CampaignId = '${filters.campaign}')`);
    } else if (objectType === "Lead") {
      clauses.push(`Id IN (SELECT LeadId FROM CampaignMember WHERE CampaignId = '${filters.campaign}')`);
    } else if (objectType === "Account" && resolvedIds.accountIds) {
      if (resolvedIds.accountIds.length === 0) clauses.push("Id = 'NONE'");
      else clauses.push(`Id IN ('${resolvedIds.accountIds.filter(isSalesforceId).join("','")}')`);
    } else if (objectType === "Opportunity" && resolvedIds.oppIds) {
      if (resolvedIds.oppIds.length === 0) clauses.push("Id = 'NONE'");
      else clauses.push(`Id IN ('${resolvedIds.oppIds.filter(isSalesforceId).join("','")}')`);
    }
  }
  return clauses.length > 0 ? " WHERE " + clauses.join(" AND ") : "";
}

// Pre-resolve IDs for Account/Opportunity when filtering by leadSource or campaign.
// SF doesn't allow nested semi-joins, so we do two hops:
//   1. Get Contact IDs matching the filter (single-level subquery is fine)
//   2. Use those Contact IDs to find Account IDs and Opp IDs
// Cap at 200 IDs to stay under GET URL length limits (~16KB).
async function prefetchFilterIds(token, instanceUrl, filters) {
  const result = { accountIds: null, oppIds: null };
  const isMotion = filters.motion === "inbound" || filters.motion === "outbound";
  if (!filters.leadSource && !filters.campaign && !isMotion) return result;

  // Step 1: Get matching contact IDs + their AccountIds
  const contactClauses = [];
  if (filters.leadSource) contactClauses.push(`LeadSource = '${escapeSoql(filters.leadSource)}'`);
  if (filters.campaign && isSalesforceId(filters.campaign)) {
    contactClauses.push(`Id IN (SELECT ContactId FROM CampaignMember WHERE CampaignId = '${filters.campaign}')`);
  }
  if (isMotion) {
    const outList = OUTBOUND_SOURCES.map(s => `'${escapeSoql(s)}'`).join(",");
    const op = filters.motion === "inbound" ? "NOT IN" : "IN";
    contactClauses.push(`LeadSource ${op} (${outList})`);
  }
  if (contactClauses.length === 0) return result;
  const contactWhere = " WHERE " + contactClauses.join(" AND ");

  const contactRes = await sfQuery(token, instanceUrl,
    `SELECT Id, AccountId FROM Contact${contactWhere} LIMIT 200`
  );
  const contactIds = (contactRes.records || []).map(r => r.Id).filter(isSalesforceId);
  result.accountIds = [...new Set((contactRes.records || []).map(r => r.AccountId).filter(isSalesforceId))];

  // Step 2: Get Opp IDs from OpportunityContactRole using flat Contact ID list
  if (contactIds.length > 0) {
    const idList = contactIds.map(id => `'${id}'`).join(",");
    const oppRes = await sfQuery(token, instanceUrl,
      `SELECT OpportunityId FROM OpportunityContactRole WHERE ContactId IN (${idList}) LIMIT 200`
    );
    result.oppIds = [...new Set((oppRes.records || []).map(r => r.OpportunityId).filter(Boolean))];
  } else {
    result.oppIds = [];
  }

  return result;
}

// ── Handlers ───────────────────────────────────────────────────────────────────

// Pipeline Source = LeadSource on the Opportunity object (standard field, same name as on Contact/Lead)
// This is the "Pipeline Source" dropdown in SF reports showing: Field Event, Email Marketing, Paid Search, etc.
async function discoverPipelineSourceField(token, instanceUrl) {
  const oppDesc = await sfDescribe(token, instanceUrl, "Opportunity");
  const field = oppDesc.fields.find(f => f.name === "LeadSource");
  if (field) {
    return { fieldName: "LeadSource", label: "Pipeline Source", values: field.picklistValues.filter(v => v.active).map(v => v.value) };
  }
  return { fieldName: null, values: [] };
}

// List ALL custom picklist fields on Opportunity (for discover endpoint)
function listOppPicklists(oppDesc) {
  return oppDesc.fields
    .filter(f => f.type === "picklist" && (f.name.endsWith("__c") || f.name === "LeadSource"))
    .map(f => ({ name: f.name, label: f.label, values: f.picklistValues.filter(v => v.active).map(v => v.value) }));
}

// Discover: show what fields SF has and which we'll use
async function handleDiscover(token, instanceUrl) {
  const [lifecycle, pipelineSource, oppDesc] = await Promise.all([
    discoverLifecycleField(token, instanceUrl),
    discoverPipelineSourceField(token, instanceUrl),
    sfDescribe(token, instanceUrl, "Opportunity"),
  ]);
  const contactDesc = await sfDescribe(token, instanceUrl, "Contact");
  const lifecycleFields = contactDesc.fields
    .filter(f => f.type === "picklist" && (f.name.toLowerCase().includes("lifecycle") || f.name.toLowerCase().includes("stage")))
    .map(f => ({ name: f.name, label: f.label, values: f.picklistValues.filter(v => v.active).map(v => v.value) }));

  return {
    ok: true,
    selectedField: lifecycle,
    pipelineSourceField: pipelineSource,
    allOppPicklists: listOppPicklists(oppDesc),
    allLifecycleFields: lifecycleFields,
    expectedStages: { lifecycle: LIFECYCLE_ORDER, dealStages: DEAL_STAGE_ORDER },
  };
}

// Filters: dropdown options
async function handleFilters(token, instanceUrl) {
  const [campaignRes, repRes, contactDesc, pipelineSource] = await Promise.all([
    sfQuery(token, instanceUrl, "SELECT Id, Name FROM Campaign WHERE IsActive = true ORDER BY Name LIMIT 200"),
    sfQuery(token, instanceUrl, "SELECT Id, Name FROM User WHERE IsActive = true AND UserType = 'Standard' ORDER BY Name LIMIT 200"),
    sfDescribe(token, instanceUrl, "Contact"),
    discoverPipelineSourceField(token, instanceUrl),
  ]);

  const leadSourceField = contactDesc.fields.find(f => f.name === "LeadSource");
  const leadSources = leadSourceField
    ? leadSourceField.picklistValues.filter(v => v.active).map(v => v.value)
    : [];

  return {
    ok: true,
    filters: {
      campaigns: campaignRes.records.map(r => ({ id: r.Id, name: r.Name })),
      reps: repRes.records.map(r => ({ id: r.Id, name: r.Name })),
      leadSources,
      pipelineSources: pipelineSource.values,
      pipelineSourceField: pipelineSource.fieldName,
      quarters: generateQuarters(),
    },
  };
}

// Funnel: the main data
async function handleFunnel(token, instanceUrl, filters) {
  // Pre-resolve IDs for cross-object filters (avoids nested semi-joins)
  const [lifecycle, resolvedIds] = await Promise.all([
    discoverLifecycleField(token, instanceUrl),
    prefetchFilterIds(token, instanceUrl, filters),
  ]);

  const where = {
    Account: buildWhere(filters, "Account", resolvedIds),
    Contact: buildWhere(filters, "Contact", resolvedIds),
    Lead: buildWhere(filters, "Lead", resolvedIds),
    Opportunity: buildWhere(filters, "Opportunity", resolvedIds),
  };

  // Core queries — always run
  const queries = [
    /* 0 */ sfQuery(token, instanceUrl, `SELECT COUNT(Id) cnt FROM Account${where.Account}`),
    /* 1 */ sfQuery(token, instanceUrl, `SELECT COUNT(Id) cnt FROM Contact${where.Contact}`),
    /* 2 */ sfQuery(token, instanceUrl, `SELECT StageName, COUNT(Id) cnt, SUM(Amount) total FROM Opportunity${where.Opportunity} GROUP BY StageName`),
    /* 3 */ sfQuery(token, instanceUrl, `SELECT LeadSource, COUNT(Id) cnt FROM Contact${where.Contact} GROUP BY LeadSource`),
    /* 4 */ sfQuery(token, instanceUrl, `SELECT Status, COUNT(Id) cnt FROM Lead${where.Lead} GROUP BY Status`),
    /* 5 */ sfQuery(token, instanceUrl, `SELECT LeadSource, COUNT(Id) cnt FROM Lead${where.Lead} GROUP BY LeadSource`),
  ];

  // Lifecycle stage queries (if field discovered)
  if (lifecycle.fieldName && lifecycle.object === "Contact") {
    queries.push(
      /* 6 */ sfQuery(token, instanceUrl, `SELECT ${lifecycle.fieldName}, COUNT(Id) cnt FROM Contact${where.Contact} GROUP BY ${lifecycle.fieldName}`),
      /* 7 */ sfQuery(token, instanceUrl, `SELECT ${lifecycle.fieldName}, LeadSource, COUNT(Id) cnt FROM Contact${where.Contact} GROUP BY ${lifecycle.fieldName}, LeadSource`),
    );
  }

  const results = await Promise.all(queries);

  // ── Parse results ──
  const accountCount = results[0].records?.[0]?.cnt || 0;
  const contactCount = results[1].records?.[0]?.cnt || 0;

  // Opportunities by stage (ordered per GTM playbook)
  const oppRaw = {};
  for (const r of results[2].records || []) {
    oppRaw[r.StageName] = { count: r.cnt || 0, amount: r.total || 0 };
  }
  const dealStages = DEAL_STAGE_ORDER
    .filter(s => oppRaw[s])
    .map(s => ({ stage: s, count: oppRaw[s].count, amount: oppRaw[s].amount }));
  // Add any stages not in our ordered list
  for (const r of results[2].records || []) {
    if (!DEAL_STAGE_ORDER.includes(r.StageName)) {
      dealStages.push({ stage: r.StageName, count: r.cnt || 0, amount: r.total || 0 });
    }
  }

  const closedWon = oppRaw["Closed Won"] || { count: 0, amount: 0 };
  const pipelineOpps = dealStages.filter(s => PIPELINE_STAGES.includes(s.stage));
  const totalPipeline = pipelineOpps.reduce((s, r) => s + r.count, 0);
  const totalPipelineAmount = pipelineOpps.reduce((s, r) => s + r.amount, 0);

  // Contacts by LeadSource (channel breakdown)
  const contactsBySource = {};
  for (const r of results[3].records || []) {
    if (r.LeadSource) contactsBySource[r.LeadSource] = r.cnt || 0;
  }

  // Lead statuses
  const leadStatuses = {};
  for (const r of results[4].records || []) {
    if (r.Status) leadStatuses[r.Status] = r.cnt || 0;
  }
  const totalLeads = Object.values(leadStatuses).reduce((s, v) => s + v, 0);

  // Leads by source
  const leadsBySource = {};
  for (const r of results[5].records || []) {
    if (r.LeadSource) leadsBySource[r.LeadSource] = r.cnt || 0;
  }

  // Lifecycle stages (ordered per GTM playbook)
  let lifecycleStages = [];
  if (results[6]) {
    const stageMap = {};
    for (const r of results[6].records || []) {
      const stage = r[lifecycle.fieldName] || "(blank)";
      stageMap[stage] = (stageMap[stage] || 0) + (r.cnt || 0);
    }
    const bySourceMap = {};
    if (results[7]) {
      for (const r of results[7].records || []) {
        const stage = r[lifecycle.fieldName] || "(blank)";
        const src = r.LeadSource || "(none)";
        if (!bySourceMap[stage]) bySourceMap[stage] = {};
        bySourceMap[stage][src] = (bySourceMap[stage][src] || 0) + (r.cnt || 0);
      }
    }
    // Order by GTM playbook lifecycle, append extras
    const ordered = LIFECYCLE_ORDER.filter(s => stageMap[s] !== undefined);
    for (const s of Object.keys(stageMap)) {
      if (!ordered.includes(s) && s !== "(blank)") ordered.push(s);
    }
    lifecycleStages = ordered.map(stage => ({
      stage,
      count: stageMap[stage] || 0,
      bySource: bySourceMap[stage] || {},
    }));
  }

  return {
    ok: true,
    funnel: {
      accounts: { total: accountCount },
      leads: { total: totalLeads, byStatus: leadStatuses, bySource: leadsBySource },
      contacts: { total: contactCount, bySource: contactsBySource },
      lifecycleStages,
      lifecycleFieldName: lifecycle.fieldName,
      lifecycleObject: lifecycle.object,
      dealStages,
      pipeline: { count: totalPipeline, amount: totalPipelineAmount },
      closedWon: { count: closedWon.count, amount: closedWon.amount },
    },
  };
}

// Campaign performance aggregated over a time period
// period: "year" | "quarter" | "month" — all campaigns grouped by CreatedDate bucket
async function handleCampaigns(token, instanceUrl, params) {
  const { period, value, filters } = params;
  // Build date range from period value
  let dateClause = "";
  if (period === "year" && value) {
    dateClause = `CreatedDate >= ${value}-01-01T00:00:00Z AND CreatedDate < ${parseInt(value) + 1}-01-01T00:00:00Z`;
  } else if (period === "quarter" && value) {
    const { start, end } = quarterDates(value);
    dateClause = `CreatedDate >= ${start}T00:00:00Z AND CreatedDate < ${end}T00:00:00Z`;
  } else if (period === "month" && value) {
    // value format: "2026-03"
    const [y, m] = value.split("-");
    const mNum = parseInt(m);
    const nextM = mNum === 12 ? 1 : mNum + 1;
    const nextY = mNum === 12 ? parseInt(y) + 1 : parseInt(y);
    const pad = n => String(n).padStart(2, "0");
    dateClause = `CreatedDate >= ${y}-${pad(mNum)}-01T00:00:00Z AND CreatedDate < ${nextY}-${pad(nextM)}-01T00:00:00Z`;
  }

  const clauses = ["CampaignId != null"];
  if (dateClause) clauses.push(dateClause);
  if (filters.rep) clauses.push(`OwnerId = '${filters.rep}'`);
  if (filters.pipelineSource) clauses.push(`LeadSource = '${escapeSoql(filters.pipelineSource)}'`);
  if (filters.motion === "inbound" || filters.motion === "outbound") {
    const outList = OUTBOUND_SOURCES.map(s => `'${escapeSoql(s)}'`).join(",");
    const op = filters.motion === "inbound" ? "NOT IN" : "IN";
    clauses.push(`LeadSource ${op} (${outList})`);
  }
  const where = " WHERE " + clauses.join(" AND ");

  // Step 1: aggregate opps grouped by CampaignId + StageName
  // (GROUP BY with relationship fields like Campaign.Name can return null in aggregates)
  const soql = `SELECT CampaignId, StageName, COUNT(Id) cnt, SUM(Amount) amt FROM Opportunity${where} GROUP BY CampaignId, StageName`;
  const res = await sfQuery(token, instanceUrl, soql);

  // Aggregate per campaign
  const byCampaign = {};
  for (const r of res.records || []) {
    const id = r.CampaignId;
    if (!id) continue;
    if (!byCampaign[id]) byCampaign[id] = { id, name: "(unknown)", totalOpps: 0, pipelineOpps: 0, pipelineAmount: 0, wonCount: 0, wonAmount: 0, lostCount: 0 };
    const c = byCampaign[id];
    c.totalOpps += r.cnt || 0;
    if (r.StageName === "Closed Won") {
      c.wonCount += r.cnt || 0;
      c.wonAmount += r.amt || 0;
    } else if (r.StageName === "Closed Lost") {
      c.lostCount += r.cnt || 0;
    } else {
      c.pipelineOpps += r.cnt || 0;
      c.pipelineAmount += r.amt || 0;
    }
    c.winRate = c.totalOpps > 0 ? ((c.wonCount / c.totalOpps) * 100).toFixed(1) : "0";
  }

  // Step 2: resolve Campaign names in batches (SOQL IN limit is generous but URL length isn't)
  const campaignIds = Object.keys(byCampaign);
  const chunks = [];
  for (let i = 0; i < campaignIds.length; i += 100) chunks.push(campaignIds.slice(i, i + 100));
  for (const chunk of chunks) {
    const idList = chunk.map(id => `'${id}'`).join(",");
    const nameRes = await sfQuery(token, instanceUrl, `SELECT Id, Name FROM Campaign WHERE Id IN (${idList})`);
    for (const r of nameRes.records || []) {
      if (byCampaign[r.Id]) byCampaign[r.Id].name = r.Name || "(unnamed)";
    }
  }

  const campaigns = Object.values(byCampaign).sort((a, b) => b.wonAmount - a.wonAmount);
  return { ok: true, campaigns };
}

// Records: drill-down list for a specific bar in the funnel
async function handleRecords(token, instanceUrl, params) {
  const { type, stage } = params;
  const filters = params.filters;
  const resolvedIds = await prefetchFilterIds(token, instanceUrl, filters);

  if (type === "account") {
    const where = buildWhere(filters, "Account", resolvedIds);
    const soql = `SELECT Id, Name, Industry, Owner.Name, CreatedDate FROM Account${where} ORDER BY CreatedDate DESC LIMIT 200`;
    const res = await sfQuery(token, instanceUrl, soql);
    return { ok: true, records: (res.records || []).map(r => ({
      id: r.Id, name: r.Name, industry: r.Industry || "—",
      owner: r.Owner?.Name || "—", created: r.CreatedDate,
    })) };
  }

  // Helper: extract comma-separated campaign names from CampaignMembers subquery
  const extractCampaigns = (r) => {
    const members = r.CampaignMembers?.records || [];
    const names = [...new Set(members.map(m => m.Campaign?.Name).filter(Boolean))];
    return names.length > 0 ? names.join(", ") : "—";
  };

  if (type === "lead") {
    let where = buildWhere(filters, "Lead", resolvedIds);
    if (stage) {
      const statusClause = `Status = '${escapeSoql(stage)}'`;
      where = where ? where + ` AND ${statusClause}` : ` WHERE ${statusClause}`;
    }
    const soql = `SELECT Id, FirstName, LastName, Email, Company, Title, Status, LeadSource, Owner.Name, CreatedDate, (SELECT Campaign.Name FROM CampaignMembers LIMIT 5) FROM Lead${where} ORDER BY CreatedDate DESC LIMIT 200`;
    const res = await sfQuery(token, instanceUrl, soql);
    return { ok: true, records: (res.records || []).map(r => ({
      id: r.Id,
      name: [r.FirstName, r.LastName].filter(Boolean).join(" ") || "—",
      email: r.Email || "—",
      company: r.Company || "—",
      title: r.Title || "—",
      status: r.Status || "—",
      source: r.LeadSource || "—",
      owner: r.Owner?.Name || "—",
      campaign: extractCampaigns(r),
      created: r.CreatedDate,
    })) };
  }

  if (type === "contact" || type === "lifecycle") {
    let where = buildWhere(filters, "Contact", resolvedIds);
    if (type === "lifecycle" && stage && params.lifecycleFieldName) {
      const lcClause = `${params.lifecycleFieldName} = '${escapeSoql(stage)}'`;
      where = where ? where + ` AND ${lcClause}` : ` WHERE ${lcClause}`;
    }
    const lcSelect = params.lifecycleFieldName ? `, ${params.lifecycleFieldName}` : "";
    const soql = `SELECT Id, FirstName, LastName, Email, Title, LeadSource, Account.Name, Owner.Name${lcSelect}, CreatedDate, (SELECT Campaign.Name FROM CampaignMembers LIMIT 5) FROM Contact${where} ORDER BY CreatedDate DESC LIMIT 200`;
    const res = await sfQuery(token, instanceUrl, soql);
    return { ok: true, records: (res.records || []).map(r => ({
      id: r.Id,
      name: [r.FirstName, r.LastName].filter(Boolean).join(" ") || "—",
      email: r.Email || "—",
      title: r.Title || "—",
      company: r.Account?.Name || "—",
      source: r.LeadSource || "—",
      stage: params.lifecycleFieldName ? (r[params.lifecycleFieldName] || "—") : "—",
      owner: r.Owner?.Name || "—",
      campaign: extractCampaigns(r),
      created: r.CreatedDate,
    })) };
  }

  if (type === "opportunity") {
    let where = buildWhere(filters, "Opportunity", resolvedIds);
    if (stage) {
      const stgClause = `StageName = '${escapeSoql(stage)}'`;
      where = where ? where + ` AND ${stgClause}` : ` WHERE ${stgClause}`;
    }
    const soql = `SELECT Id, Name, Amount, CloseDate, StageName, LeadSource, Account.Name, Campaign.Name, Owner.Name FROM Opportunity${where} ORDER BY Amount DESC NULLS LAST LIMIT 200`;
    const res = await sfQuery(token, instanceUrl, soql);
    return { ok: true, records: (res.records || []).map(r => ({
      id: r.Id,
      name: r.Name,
      amount: r.Amount || 0,
      closeDate: r.CloseDate,
      stage: r.StageName,
      source: r.LeadSource || "—",
      company: r.Account?.Name || "—",
      campaign: r.Campaign?.Name || "—",
      owner: r.Owner?.Name || "—",
    })) };
  }

  return { ok: false, error: `Unknown type: ${type}` };
}

// ── Main handler ───────────────────────────────────────────────────────────────
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method !== "GET") return res.status(405).json({ error: "GET only" });

  try {
    const action = req.query.action || "funnel";

    if (action === "debug") {
      const diag = await debugAuth();
      return res.json(diag);
    }

    const { token, instanceUrl } = await getAccessToken();

    if (action === "discover") {
      const data = await handleDiscover(token, instanceUrl);
      return res.json(data);
    }

    if (action === "filters") {
      const data = await handleFilters(token, instanceUrl);
      return res.json(data);
    }

    const filters = {
      quarter: req.query.quarter || "",
      rep: req.query.rep || "",
      campaign: req.query.campaign || "",
      leadSource: req.query.leadSource || "",
      pipelineSource: req.query.pipelineSource || "",
      motion: req.query.motion || "",
    };

    if (action === "records") {
      const lifecycle = await discoverLifecycleField(token, instanceUrl);
      const data = await handleRecords(token, instanceUrl, {
        type: req.query.type || "contact",
        stage: req.query.stage || "",
        filters,
        lifecycleFieldName: lifecycle.fieldName,
      });
      return res.json(data);
    }

    if (action === "campaigns") {
      const data = await handleCampaigns(token, instanceUrl, {
        period: req.query.period || "year",
        value: req.query.value || String(new Date().getFullYear()),
        filters,
      });
      return res.json(data);
    }

    const data = await handleFunnel(token, instanceUrl, filters);
    return res.json(data);
  } catch (e) {
    console.error("SF API error:", e);
    return res.status(500).json({ ok: false, error: e.message });
  }
}
