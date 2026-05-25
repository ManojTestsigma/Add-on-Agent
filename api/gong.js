export const config = { maxDuration: 60 };

// 1-hour module-level cache — prevents re-fetching 200 Gong calls for the same account
const gongCache = new Map(); // key: accountLower → { data, ts }
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

export default async function handler(req, res) {
  // Accept both GET and POST
  const isGet = req.method === "GET";
  const accountName = isGet ? req.query.account : (req.body || {}).accountName;
  const action      = isGet ? null             : (req.body || {}).action;

  // ── WRITE Gong Intel to sheet ────────────────────────────────────────────
  if (action === "write") {
    const { intel } = req.body;
    try {
      const webhookUrl = process.env.SHEET_WEBHOOK_URL;
      const secret     = process.env.SHEET_SECRET;
      if (!webhookUrl) return res.status(500).json({ error: "SHEET_WEBHOOK_URL not configured" });
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tab: "Gong Intel",
          secret,
          row: {
            Date:            new Date().toISOString().split("T")[0],
            Account:         intel.accountName,
            CallCount:       intel.callCount,
            Competitors:     (intel.competitors || []).join(", "),
            PainPoints:      intel.painPoints || "",
            Objections:      intel.objections || "",
            StakeholderRole: intel.stakeholderRole || "",
            UseCaseFocus:    intel.useCaseFocus || "",
            DealContext:     intel.dealContext || "",
            RawSummary:      intel.rawSummary || "",
          }
        })
      });
      return res.status(200).json({ ok: true });
    } catch (e) {
      console.error("Sheet write error:", e);
      return res.status(500).json({ error: e.message });
    }
  }

  // ── FETCH Gong calls for account ─────────────────────────────────────────
  if (!accountName || accountName.trim().length < 3) {
    return res.status(400).json({ error: "accountName required (min 3 chars)" });
  }

  const accessKey = process.env.GONG_ACCESS_KEY;
  const secret    = process.env.GONG_SECRET;
  if (!accessKey || !secret) {
    return res.status(500).json({ error: "Gong credentials not configured" });
  }

  const authHeader = "Basic " + Buffer.from(`${accessKey}:${secret}`).toString("base64");
  const GONG_BASE  = "https://api.gong.io/v2";

  const toDate   = new Date();
  const days = parseInt(isGet ? req.query.days : (req.body || {}).days, 10) || 90;
  const fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - days);

  const accountLower   = accountName.toLowerCase().trim();
  const accountCompact = accountLower.replace(/\s+/g, '');          // "state farm" → "statefarm"
  const accountWords   = accountLower.split(/\s+/).filter(w => w.length >= 4);

  // Cache hit — skip expensive Gong fetch + Claude extraction
  const cacheKey = accountCompact || accountLower;
  const cached = gongCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < CACHE_TTL) {
    console.log(`Gong cache hit for "${accountName}"`);
    return res.status(200).json(cached.data);
  }

  try {
    // Step 1: Try extensive endpoint first (has CRM context + account names).
    // Fall back to basic endpoint if extensive fails (plan limitations, auth, etc.)
    let allCallMeta = [];
    let usedExtensive = false;

    try {
      const extRes = await fetch(`${GONG_BASE}/calls/extensive`, {
        method:  "POST",
        headers: { Authorization: authHeader, "Content-Type": "application/json", "accept": "application/json" },
        body: JSON.stringify({
          filter: { fromDateTime: fromDate.toISOString(), toDateTime: toDate.toISOString() },
          contentSelector: {
            context: "Extended",       // pulls CRM account linkage
            exposedFields: { parties: true },  // includes participant emails (@statefarm.com)
          },
        }),
      });
      if (extRes.ok) {
        const extData = await extRes.json();
        allCallMeta = extData.calls || [];
        usedExtensive = true;
        console.log(`Gong extensive: ${allCallMeta.length} calls. Sample keys: ${allCallMeta[0] ? Object.keys(allCallMeta[0]).join(",") : "none"}`);
        // Log first call snippet to verify account data is present
        if (allCallMeta[0]) console.log(`Gong first call snippet: ${JSON.stringify(allCallMeta[0]).slice(0, 300)}`);
      } else {
        const errText = await extRes.text();
        console.error(`Gong extensive failed (${extRes.status}): ${errText.slice(0, 200)} — falling back to basic`);
      }
    } catch (extErr) {
      console.error(`Gong extensive threw: ${extErr.message} — falling back to basic`);
    }

    // Fallback: basic /calls endpoint (no account names, but better than nothing)
    if (!usedExtensive) {
      let cursor = null;
      let page   = 0;
      while (page < 5) {
        const params = new URLSearchParams({ fromDateTime: fromDate.toISOString(), toDateTime: toDate.toISOString() });
        if (cursor) params.set("cursor", cursor);
        const r = await fetch(`${GONG_BASE}/calls?${params}`, { headers: { Authorization: authHeader } });
        if (!r.ok) break;
        const d = await r.json();
        allCallMeta = allCallMeta.concat(d.calls || []);
        const hasMatch = (d.calls || []).some(c => {
          const b = JSON.stringify(c).toLowerCase();
          return b.includes(accountLower) || b.includes(accountCompact);
        });
        if (hasMatch) break;
        cursor = d.records?.cursor || null;
        if (!cursor || !d.calls?.length) break;
        page++;
      }
      console.log(`Gong basic fallback: ${allCallMeta.length} calls`);
    }

    console.log(`Gong: total ${allCallMeta.length} calls (extensive=${usedExtensive})`);

    // Step 2: Match on any field — CRM context, title, email domain, account name
    // accountCompact handles spelling variants: "State Farm" → "statefarm" matches "Statefarm"
    let matchedCalls = allCallMeta.filter(call => {
      const blob = JSON.stringify(call).toLowerCase();
      return blob.includes(accountLower) || blob.includes(accountCompact);
    });

    // Fuzzy: match on any significant word (e.g. "caris" from "caris life sciences")
    if (matchedCalls.length === 0 && accountWords.length > 0) {
      matchedCalls = allCallMeta.filter(call => {
        const blob = JSON.stringify(call).toLowerCase();
        return accountWords.some(w => blob.includes(w));
      });
      if (matchedCalls.length > 0) {
        console.log(`Gong fuzzy matched ${matchedCalls.length} calls on [${accountWords.join(", ")}]`);
      }
    }

    console.log(`Gong match result: ${matchedCalls.length} of ${allCallMeta.length} for "${accountName}"`);

    if (matchedCalls.length === 0) {
      return res.status(200).json({
        found:    false,
        callCount: 0,
        debug:    `Searched ${allCallMeta.length} calls. No match for "${accountName}".`
      });
    }

    // Sort by date desc, take 10 most recent
    const recentCalls = matchedCalls
      .sort((a, b) => {
        const ad = new Date(a.started || a.scheduled || 0);
        const bd = new Date(b.started || b.scheduled || 0);
        return bd - ad;
      })
      .slice(0, 10);

    const callIds = recentCalls.map(c => c.id).filter(Boolean);
    console.log(`Gong: fetching transcripts for call IDs: ${callIds.join(", ")}`);

    // Fetch transcripts — POST with callIds filter (Gong API requirement)
    const transcriptResults = await Promise.allSettled(
      callIds.map(id =>
        fetch(`${GONG_BASE}/calls/transcript`, {
          method: "POST",
          headers: { Authorization: authHeader, "Content-Type": "application/json" },
          body: JSON.stringify({ filter: { callIds: [id] } })
        }).then(r => r.ok ? r.json() : null).catch(() => null)
      )
    );

    let aggregatedText = "";
    transcriptResults.forEach((result, i) => {
      if (result.status === "fulfilled" && result.value) {
        const data      = result.value;
        const meta      = recentCalls[i];
        const callDate  = (meta.started || meta.scheduled || "").split("T")[0];
        const callTitle = meta.title || `Call ${i + 1}`;
        aggregatedText += `\n\n--- CALL: ${callTitle} (${callDate}) ---\n`;
        (data.callTranscripts || []).forEach(ct => {
          (ct.transcript || []).forEach(seg => {
            (seg.sentences || []).forEach(s => { if (s.text) aggregatedText += s.text + " "; });
            aggregatedText += "\n";
          });
        });
      }
    });

    console.log(`Gong: aggregated transcript text length: ${aggregatedText.trim().length} chars`);

    if (!aggregatedText.trim()) {
      console.log(`Gong: transcripts empty for ${matchedCalls.length} matched calls`);
      return res.status(200).json({
        found:     true,
        callCount: matchedCalls.length,
        preFilled: {},
        rawSummary: `Found ${matchedCalls.length} call(s) for ${accountName} but transcripts were unavailable.`,
      });
    }

    // Claude extraction
    const anthropicKey = process.env.ANTHROPIC_KEY;
    let preFilled = {};
    if (anthropicKey) {
      try {
        const claudeRes = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type":      "application/json",
            "x-api-key":         anthropicKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-6", max_tokens: 1000,
            system: "You are a sales intelligence assistant. Extract structured pre-fill data from Gong call transcripts. Return ONLY valid JSON, no markdown.",
            messages: [{
              role: "user",
              content: `Extract detailed sales intelligence for account "${accountName}" from these Gong call transcripts. Return ONLY valid JSON.\n\n{\n  "painPoints": "detailed bullet points of every pain point mentioned across all calls",\n  "competitors": ["every competitor or tool mentioned"],\n  "objections": "all objections raised and how they were handled",\n  "contactName": "all contact names mentioned",\n  "contactRole": "their roles/titles",\n  "useCaseFocus": "specific use cases discussed (Regression / Mobile / API / Salesforce / etc)",\n  "dealContext": "detailed deal status, stage, timeline, budget signals, decision makers",\n  "keyMoments": "standout quotes, commitments made, action items discussed",\n  "nextSteps": "agreed next steps or open items",\n  "rawSummary": "rich 6-8 sentence summary covering the full relationship history, what they want, blockers, and where the deal stands"\n}\n\nTRANSCRIPTS (${matchedCalls.length} total calls found, showing ${recentCalls.length} most recent):\n${aggregatedText.slice(0, 5000)}`
            }]
          })
        });
        if (claudeRes.ok) {
          const d    = await claudeRes.json();
          const text = (d.content || []).map(b => b.text || "").join("");
          console.log(`Gong: Claude extraction response length: ${text.length}, stop_reason: ${d.stop_reason}`);
          try {
            preFilled = JSON.parse(text.replace(/```json\n?|```\n?/g, "").trim());
            console.log(`Gong: extraction OK — rawSummary length: ${(preFilled.rawSummary || "").length}`);
          } catch (e) {
            console.error(`Gong: JSON parse failed — raw text: ${text.slice(0, 200)}`);
          }
        } else {
          const errText = await claudeRes.text();
          console.error(`Gong: Claude extraction failed (${claudeRes.status}): ${errText.slice(0, 200)}`);
        }
      } catch (e) { console.error("Gong: Claude extraction threw:", e.message); }
    } else {
      console.log("Gong: ANTHROPIC_KEY not set — skipping extraction");
    }

    const result = {
      found:      true,
      callCount:  matchedCalls.length,
      preFilled,
      rawSummary: preFilled.rawSummary || "",
    };
    gongCache.set(cacheKey, { data: result, ts: Date.now() });
    return res.status(200).json(result);

  } catch (e) {
    console.error("Gong handler error:", e);
    return res.status(200).json({ found: false, reason: e.message });
  }
}
