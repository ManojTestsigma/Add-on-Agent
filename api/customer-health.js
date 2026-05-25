// api/customer-health.js — Customer Health Intelligence
// Attive KB (postsale view) → Custify → Claude synthesis

const { list, put } = require('@vercel/blob');

const toSlug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ── Attive KB helper (customerhealth view) ───────────────────────────────────
async function fetchAttiveHealth(account, slug, attiveKey, blobToken) {
  let context   = '';
  let attiveOk  = false;
  let needsSync = false;

  if (blobToken) {
    try {
      const { blobs } = await list({ prefix: `accounts/${slug}`, token: blobToken });

      if (blobs.length > 0) {
        const r  = await fetch(blobs[0].downloadUrl, { cache: "no-store" });
        const d  = await r.json();
        const ps = d.postsale || {};
        const pre = d.presale  || {};
        context = [
          pre.overview              ? `Account Overview: ${pre.overview}`           : '',
          ps.adoptionHealth         ? `Adoption Health: ${ps.adoptionHealth}`        : '',
          ps.supportRisks           ? `Support & Risks: ${ps.supportRisks}`          : '',
          ps.expansionSignals       ? `Expansion Signals: ${ps.expansionSignals}`    : '',
          ps.csmNotes               ? `CSM Notes: ${ps.csmNotes}`                   : '',
          ps.recentActivity         ? `Recent Activity: ${ps.recentActivity}`        : '',
        ].filter(Boolean).join('\n\n');
        attiveOk = context.length > 20;

      } else if (attiveKey) {
        // Not cached — call Attive directly + background sync
        const [attiveRes] = await Promise.allSettled([
          fetch('https://app.attive.ai/api/chat', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${attiveKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: `Give me a full post-sale health overview for "${account}": adoption rate, active users, product usage depth, support tickets or escalations, risk signals, renewal likelihood, expansion opportunities, CSM notes, recent activity, NPS or sentiment if known.`
            }),
          }),
          // Background sync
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
          context  = d.response || '';
          attiveOk = context.length > 20;
          needsSync = true;
        }
      }
    } catch (e) {
      console.error('Attive KB error:', e.message);
    }

  } else if (attiveKey) {
    try {
      const r = await fetch('https://app.attive.ai/api/chat', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${attiveKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: `Post-sale health overview for "${account}": adoption, risks, expansion signals, CSM notes, renewal outlook.` }),
      });
      if (r.ok) {
        const d = await r.json();
        context  = d.response || '';
        attiveOk = context.length > 20;
      }
    } catch (e) { console.error('Attive direct error:', e.message); }
  }

  return { context, attiveOk, needsSync };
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

    const { context: attiveContext, attiveOk, needsSync } = await fetchAttiveHealth(account, slug, attiveKey, blobToken);

    // ── Claude synthesis ───────────────────────────────────────────────────
    const system = `You are a senior Customer Success strategist at Testsigma, an AI-powered test automation platform.

Your job: give CSMs a sharp, honest health assessment so they can act fast — protect renewals, spot expansion, and escalate risks before they become problems.

CRITICAL: Return valid JSON only. No markdown, no preamble, no trailing text.`;

    const userPrompt = `Account: ${account}

ATTIVE / CRM DATA:
${attiveContext || "Not available — use your knowledge of this account type and industry"}

Return this exact JSON:

{
  "healthScore": "Green | Amber | Red",
  "healthReason": "string — 1-2 sentences: the single most important factor driving this score",
  "adoptionSummary": "string — what do we know about how deeply they are using the product? 2-3 sentences.",
  "riskFlags": [
    {"risk": "string — specific risk", "severity": "High | Medium | Low", "action": "string — recommended immediate action"},
    {"risk": "string", "severity": "High | Medium | Low", "action": "string"},
    {"risk": "string", "severity": "High | Medium | Low", "action": "string"}
  ],
  "expansionOpportunities": [
    {"opportunity": "string — specific upsell or expansion angle", "signal": "string — what indicator suggests this", "nextStep": "string — what the CSM should do"},
    {"opportunity": "string", "signal": "string", "nextStep": "string"}
  ],
  "renewalOutlook": "string — honest 2-3 sentence assessment of renewal likelihood and what needs to happen",
  "recommendedActions": [
    "string — specific action the CSM should take this week",
    "string",
    "string"
  ],
  "csmBrief": "string — 100-150 word brief for internal CSM use. Cover health status, top risk, top expansion signal, and 2 concrete next steps. Do NOT include any rep or sender name."
}`;

    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-haiku-4-5', max_tokens: 3000, system, messages: [{ role: 'user', content: userPrompt }] }),
    });

    if (!claudeRes.ok) {
      const errText = await claudeRes.text();
      return res.status(502).json({ error: `Claude API error: ${claudeRes.status}`, detail: errText.slice(0, 300) });
    }

    const claudeData = await claudeRes.json();
    const resultText = (claudeData.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
    if (!resultText) return res.status(500).json({ error: 'No response from Claude' });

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
      sources: { attive: attiveOk, attiveSynced: needsSync },
    });

  } catch (err) {
    console.error('customer-health error:', err.message);
    return res.status(500).json({ error: err.message || 'Unknown error' });
  }
};
