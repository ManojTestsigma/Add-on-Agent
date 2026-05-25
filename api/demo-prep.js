// api/demo-prep.js — Demo Prep Intelligence
// Attive KB + Gong run in PARALLEL → Claude synthesis

const { list, put } = require('@vercel/blob');

const toSlug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ── Gong helper ─────────────────────────────────────────────────────────────
async function fetchGong(account) {
  if (!process.env.GONG_ACCESS_KEY || !process.env.GONG_SECRET) return { context: '', ok: false };
  try {
    const auth = Buffer.from(`${process.env.GONG_ACCESS_KEY}:${process.env.GONG_SECRET}`).toString('base64');
    const from = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const res  = await fetch(`https://api.gong.io/v2/calls?fromDateTime=${from}&limit=100`, {
      headers: { 'Authorization': `Basic ${auth}` },
    });
    if (!res.ok) return { context: '', ok: false };
    const gd    = await res.json();
    const calls = (gd.calls || [])
      .filter(c => c.title?.toLowerCase().includes(account.toLowerCase()))
      .slice(0, 5);
    if (calls.length === 0) return { context: '', ok: false };
    const context = `${calls.length} Gong call(s) found in last 90 days:\n` +
      calls.map(c =>
        `- "${c.title}" | ${c.started ? new Date(c.started).toLocaleDateString() : 'date unknown'} | ${c.duration ? Math.round(c.duration / 60) + ' min' : ''}`
      ).join('\n');
    return { context, ok: true };
  } catch (e) {
    console.error('Gong error:', e.message);
    return { context: '', ok: false };
  }
}

// ── Attive KB helper ─────────────────────────────────────────────────────────
async function fetchAttive(account, slug, attiveKey, blobToken) {
  let attiveContext = '';
  let attiveOk      = false;
  let attiveSynced  = false;

  if (blobToken) {
    try {
      const { blobs } = await list({ prefix: `accounts/${slug}`, token: blobToken });

      if (blobs.length > 0) {
        // Cache hit
        const r   = await fetch(blobs[0].downloadUrl, { cache: "no-store" });
        const d   = await r.json();
        const pre = d.presale || {};
        attiveContext = [
          pre.overview       ? `Overview: ${pre.overview}`           : '',
          pre.painPoints     ? `Pain Points: ${pre.painPoints}`      : '',
          pre.techStack      ? `Tech Stack: ${pre.techStack}`        : '',
          pre.competitive    ? `Competitive: ${pre.competitive}`     : '',
          pre.conversations  ? `Conversations: ${pre.conversations}` : '',
          d.postsale?.adoptionHealth   ? `Adoption: ${d.postsale.adoptionHealth}`     : '',
          d.postsale?.expansionSignals ? `Expansion: ${d.postsale.expansionSignals}` : '',
        ].filter(Boolean).join('\n\n');
        attiveOk = attiveContext.length > 20;

      } else if (attiveKey) {
        // Cache miss — call Attive directly + background sync
        const [attiveRes] = await Promise.allSettled([
          fetch('https://app.attive.ai/api/chat', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${attiveKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: `Give me a full sales account overview for "${account}": industry, company size, HQ, discovery notes, pain points, current testing tools, tech stack, CI/CD, use cases of interest, competitors being evaluated, objections raised, deal stage, relationship sentiment.`
            }),
          }),
          // Background sync — fire and forget
          fetch('https://app.attive.ai/api/chat', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${attiveKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: `Summarize "${account}": who they are, deal stage, pain points, tech stack, competitors evaluated, and latest activity.` }),
          }).then(async r => {
            if (r.ok) {
              const d   = await r.json();
              const raw = d.response || '';
              await put(`accounts/${slug}.json`, JSON.stringify({
                accountName: account, slug, syncedAt: new Date().toISOString(), raw,
                presale:  { overview: raw, painPoints: raw, techStack: raw, competitive: raw, conversations: raw },
                postsale: { adoptionHealth: raw, supportRisks: raw, expansionSignals: raw, csmNotes: raw, recentActivity: raw },
                errors: [],
              }, null, 2), { access: 'public', addRandomSuffix: false, token: blobToken });
            }
          }).catch(() => {}),
        ]);

        if (attiveRes.status === 'fulfilled' && attiveRes.value?.ok) {
          const d = await attiveRes.value.json();
          attiveContext = d.response || '';
          attiveOk      = attiveContext.length > 20;
          attiveSynced  = true;
        }
      }
    } catch (e) {
      console.error('Attive KB error:', e.message);
    }

  } else if (attiveKey) {
    // No blob store — call Attive directly
    try {
      const r = await fetch('https://app.attive.ai/api/chat', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${attiveKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: `Full sales account overview for "${account}": industry, pain points, tech stack, deal stage, stakeholders, discovery notes, competitors being evaluated.` }),
      });
      if (r.ok) {
        const d = await r.json();
        attiveContext = d.response || '';
        attiveOk = attiveContext.length > 20;
      }
    } catch (e) { console.error('Attive direct error:', e.message); }
  }

  return { attiveContext, attiveOk, attiveSynced };
}

// ── Main handler ─────────────────────────────────────────────────────────────
module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const apiKey    = process.env.ANTHROPIC_KEY;
    const attiveKey = process.env.ATTIVE_API_KEY;
    const blobToken = process.env.BCBLOB_READ_WRITE_TOKEN;

    if (!apiKey) return res.status(500).json({ error: 'ANTHROPIC_KEY not configured' });

    const { accountName } = req.body || {};
    if (!accountName?.trim()) return res.status(400).json({ error: 'Account name is required' });
    const account = accountName.trim();
    const slug    = toSlug(account);

    // ── Run Attive + Gong in PARALLEL ──────────────────────────────────────
    const [attiveResult, gongResult] = await Promise.all([
      fetchAttive(account, slug, attiveKey, blobToken),
      fetchGong(account),
    ]);

    const { attiveContext, attiveOk, attiveSynced } = attiveResult;
    const { context: gongContext, ok: gongOk }      = gongResult;

    // ── Claude synthesis ───────────────────────────────────────────────────
    const system = `You are a senior presales strategist at Testsigma, an AI-powered test automation platform.

Testsigma products:
- Testsigma Platform: enterprise test automation for web, mobile, API, Salesforce. Codeless + coded. Autoheal AI self-healing. Cross-browser/device. Built-in TMS.
- Atto: AI agent that writes, runs, and maintains tests from plain English — zero code required.

Your job: help presales engineers walk into demos completely prepared with a sharp, account-specific narrative.

CRITICAL: Return valid JSON only. No markdown, no preamble, no trailing text.`;

    const userPrompt = `Account: ${account}

ATTIVE / CRM DATA:
${attiveContext || "Not available — use Claude's knowledge of this account"}

GONG CALL SIGNALS:
${gongContext || 'No Gong calls found — infer from account profile'}

Return this exact JSON:

{
  "accountSnapshot": {
    "industry": "string — specific vertical",
    "companySize": "string — headcount estimate",
    "hq": "string — city, country",
    "dealStage": "string — Discovery | POC | Evaluation | Negotiation | Unknown",
    "keyStakeholders": ["string — name/title if known, else inferred role", "string"],
    "recentActivity": "string — latest signal or interaction, 1-2 sentences"
  },
  "discoveryNotes": {
    "corePainPoint": "string — the #1 problem driving this evaluation, specific to this account",
    "triggerEvent": "string — what triggered this evaluation now (release pressure, tool failure, org change, etc)",
    "currentStack": ["string — tool they use today", "string"],
    "useCasePriority": "Web | Mobile | API | Web + Mobile | Web + API | Full Stack",
    "discoveryGaps": ["string — open question that needs answering in the demo", "string", "string"]
  },
  "demoStrategy": {
    "persona": "string — primary buyer persona and their core motivation",
    "challenge": "string — 2-3 sentences: the specific challenge this persona faces at this company",
    "useCase": "string — the primary use case to demo, specific to their stack and pain",
    "solution": "string — how Testsigma solves it, referencing specific features",
    "featuresToSpotlight": [
      {"feature": "string", "reason": "string — why this matters for THIS account"},
      {"feature": "string", "reason": "string"},
      {"feature": "string", "reason": "string"}
    ],
    "demoFlow": "string — 4-5 sentences: opening moment, narrative arc, key wow moment, closing move"
  },
  "narrative": {
    "openingHook": "string — 2 sentences that immediately validate their pain and make them lean in",
    "coreNarrative": "string — the 3-act story: their world today, what breaks, how Testsigma changes it. 4-5 sentences.",
    "closingMove": "string — what to say/show in the last 5 minutes to drive next step",
    "competitiveAlert": "string — most likely competitor in play, their FUD tactic, how to counter it"
  },
  "objections": [
    {"objection": "string — realistic objection from this account type", "response": "string — specific Testsigma counter with feature or proof point"},
    {"objection": "string", "response": "string"},
    {"objection": "string", "response": "string"}
  ],
  "slackMessage": "string — ready-to-paste Slack message for the presales team. Include: account name, demo type, 3 key context points, what to emphasise, discovery gaps to probe, any special setup asks. Do NOT include any rep or sender name. 100-150 words. Sharp and useful."
}`;

    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-haiku-4-5', max_tokens: 4096, system, messages: [{ role: 'user', content: userPrompt }] }),
    });

    if (!claudeRes.ok) {
      const errText = await claudeRes.text();
      return res.status(502).json({ error: `Claude API error: ${claudeRes.status}`, detail: errText.slice(0, 300) });
    }

    const claudeData = await claudeRes.json();
    const resultText = (claudeData.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
    if (!resultText) return res.status(500).json({ error: 'No response from Claude' });

    // Extract JSON — find first { to last } to handle any markdown or preamble
    let parsed;
    try {
      const start = resultText.indexOf('{');
      const end   = resultText.lastIndexOf('}');
      if (start === -1 || end === -1) throw new Error('no JSON object found');
      parsed = JSON.parse(resultText.slice(start, end + 1));
    } catch (e) {
      console.error('JSON parse error:', e.message, '| raw:', resultText.slice(0, 300));
      return res.status(500).json({ error: 'Claude returned invalid JSON', raw: resultText.slice(0, 500) });
    }

    return res.status(200).json({
      success: true, account,
      data: parsed,
      sources: { attive: attiveOk, attiveSynced, gong: gongOk },
    });

  } catch (err) {
    console.error('demo-prep error:', err.message);
    return res.status(500).json({ error: err.message || 'Unknown error' });
  }
};
