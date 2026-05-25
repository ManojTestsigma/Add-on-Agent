// api/kb-intel.js — Slack intel capture + Claude summarization
// Reads last 7 days from #attive-pmm, summarizes with Claude,
// saves to kb/claude-intel.md in Vercel Blob.
// Runs on schedule (weekly) or manual trigger.
// Requires x-internal-token auth.

import { put } from '@vercel/blob';

export const config = { maxDuration: 60 };

const BLOB_KEY = 'kb/claude-intel.md';

const CHANNELS = [
  { id: 'C0AB3QJ2VQW', name: '#attive-pmm' },
];

// Cache user ID → display name lookups within this request
const userCache = {};

async function resolveUser(userId, slackToken) {
  if (userCache[userId]) return userCache[userId];
  try {
    const r = await fetch(`https://slack.com/api/users.info?user=${userId}`, {
      headers: { Authorization: `Bearer ${slackToken}` },
    });
    const d = await r.json();
    const name = d.user?.profile?.display_name || d.user?.real_name || d.user?.name || userId;
    userCache[userId] = name;
    return name;
  } catch {
    userCache[userId] = userId;
    return userId;
  }
}

async function fetchChannelMessages(channelId, slackToken, oldestTs) {
  try {
    const url = `https://slack.com/api/conversations.history?channel=${channelId}&oldest=${oldestTs}&limit=200`;
    const r = await fetch(url, {
      headers: { Authorization: `Bearer ${slackToken}` },
    });
    const d = await r.json();
    if (!d.ok) {
      console.error(`Slack error for ${channelId}:`, d.error);
      return [];
    }
    return d.messages || [];
  } catch (e) {
    console.error(`Fetch error for channel ${channelId}:`, e.message);
    return [];
  }
}

function formatDate(ts) {
  return new Date(parseFloat(ts) * 1000).toISOString().split('T')[0];
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-internal-token');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Auth: Vercel cron sends GET with Authorization: Bearer <CRON_SECRET>.
  // Manual UI trigger uses POST with x-internal-token.
  const INTERNAL_TOKEN = process.env.INTERNAL_API_TOKEN;
  const CRON_SECRET = process.env.CRON_SECRET;
  const internalToken = req.headers['x-internal-token'];
  const authHeader = req.headers['authorization'] || '';
  const isCron = CRON_SECRET && authHeader === `Bearer ${CRON_SECRET}`;
  const isManual = INTERNAL_TOKEN && internalToken === INTERNAL_TOKEN;
  if (!isCron && !isManual) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const slackToken = process.env.SLACK_BOT_TOKEN;
  if (!slackToken) return res.status(500).json({ error: 'SLACK_BOT_TOKEN not set' });

  const anthropicKey = process.env.ANTHROPIC_KEY;
  if (!anthropicKey) return res.status(500).json({ error: 'ANTHROPIC_KEY not set' });

  const blobToken = process.env.BCBLOB_READ_WRITE_TOKEN;
  if (!blobToken) return res.status(500).json({ error: 'BCBLOB_READ_WRITE_TOKEN not set' });

  // Last 7 days
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const oldestTs = (sevenDaysAgo / 1000).toFixed(0);

  const startDate = new Date(sevenDaysAgo).toISOString().split('T')[0];
  const endDate = new Date(now).toISOString().split('T')[0];

  // Fetch all channels in parallel
  const channelResults = await Promise.all(
    CHANNELS.map(ch => fetchChannelMessages(ch.id, slackToken, oldestTs).then(msgs => ({ ch, msgs })))
  );

  // Filter + format messages
  const allLines = [];
  let messageCount = 0;

  for (const { ch, msgs } of channelResults) {
    const filtered = msgs.filter(m => {
      if (m.subtype) return false; // skip bot/system messages
      if (m.bot_id) return false;
      if (!m.text || m.text.trim().length < 20) return false;
      return true;
    });

    if (filtered.length === 0) continue;

    allLines.push(`\n### ${ch.name}\n`);

    // Resolve user names in parallel (batched per channel)
    const resolved = await Promise.all(
      filtered.map(async m => {
        const username = m.user ? await resolveUser(m.user, slackToken) : 'unknown';
        const date = formatDate(m.ts);
        const text = m.text.replace(/\n+/g, ' ').trim();
        return `[${date}] @${username}: ${text}`;
      })
    );

    allLines.push(...resolved);
    messageCount += filtered.length;
  }

  if (messageCount === 0) {
    return res.status(200).json({ ok: true, messageCount: 0, summary: 'No messages found in the last 7 days.' });
  }

  const rawText = allLines.join('\n');

  // Summarize with Claude
  const summarizePrompt = `You are summarizing sales intelligence from internal Slack channels.
Extract and distill the most valuable insights: competitive intel,
market signals, positioning angles, customer patterns, product gaps,
win/loss signals.

Format as markdown bullets grouped by theme. Be specific — include
company names, numbers, quotes when present. Discard chit-chat,
scheduling, and internal ops messages.

Cap output at 1800 tokens. Focus on what would help a sales rep
close a deal or a PMM sharpen positioning.

Add a header: ## FIELD INTELLIGENCE (auto-captured, updated weekly)
Add a subheader with the date range covered.

Date range: ${startDate} to ${endDate}

Slack messages to summarize:

${rawText}`;

  let summary = '';

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1800,
        messages: [{ role: 'user', content: summarizePrompt }],
      }),
    });

    const data = await r.json();
    if (!r.ok) {
      return res.status(502).json({ error: `Anthropic error: ${data.error?.message || r.status}` });
    }

    summary = data.content?.[0]?.text || '';
  } catch (e) {
    return res.status(500).json({ error: `Claude call failed: ${e.message}` });
  }

  // Save to Blob
  try {
    await put(BLOB_KEY, summary, {
      access: 'public',
      addRandomSuffix: false,
      token: blobToken,
      contentType: 'text/markdown',
    });
  } catch (e) {
    return res.status(500).json({ error: `Blob save failed: ${e.message}` });
  }

  // Mirror to GTM OS repo so Claude Code skills can use it in pitch prep
  const githubToken = process.env.GITHUB_TOKEN;
  if (githubToken) {
    try {
      const GTM_REPO = 'narain-testsigma/testsigma-gtm';
      const GTM_PATH = 'data/cache/attive/intel.md';
      const apiBase = `https://api.github.com/repos/${GTM_REPO}/contents/${GTM_PATH}`;

      // Get current SHA (required by GitHub API to update an existing file)
      const existing = await fetch(apiBase, {
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github+json',
        },
      });
      const sha = existing.ok ? (await existing.json()).sha : undefined;

      await fetch(apiBase, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: `chore: refresh attive intel cache ${endDate}`,
          content: Buffer.from(summary).toString('base64'),
          ...(sha && { sha }),
        }),
      });
    } catch (e) {
      // Non-fatal — Blob write already succeeded
      console.error('GTM OS mirror failed:', e.message);
    }
  }

  return res.status(200).json({ ok: true, messageCount, summary });
}
