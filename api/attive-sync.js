const { put } = require('@vercel/blob');

function toSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { accountName } = req.body || {};
  if (!accountName?.trim()) return res.status(400).json({ error: 'accountName required' });

  const apiKey = process.env.ATTIVE_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'ATTIVE_API_KEY not set' });

  const token = process.env.BCBLOB_READ_WRITE_TOKEN;
  if (!token) return res.status(500).json({ error: 'BCBLOB_READ_WRITE_TOKEN not set' });

  const slug = toSlug(accountName);

  const prompt = `Summarize everything you know about "${accountName}": who they are, deal stage, pain points, tech stack, competitors evaluated, and latest activity.`;

  try {
    const r = await fetch('https://app.attive.ai/api/chat', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: prompt }),
    });

    if (!r.ok) {
      const errText = await r.text();
      return res.status(500).json({ error: `Attive error ${r.status}: ${errText}` });
    }

    const d = await r.json();
    const raw = d.response || '';

    const record = {
      accountName,
      slug,
      syncedAt: new Date().toISOString(),
      raw,
      presale: {
        overview: raw, painPoints: raw, techStack: raw,
        competitive: raw, conversations: raw,
      },
      postsale: {
        adoptionHealth: raw, supportRisks: raw, expansionSignals: raw,
        csmNotes: raw, recentActivity: raw,
      },
      errors: [],
    };

    const blob = await put(
      `accounts/${slug}.json`,
      JSON.stringify(record, null, 2),
      { access: 'public', addRandomSuffix: false, token }
    );

    return res.status(200).json({
      success: true, accountName, slug,
      url: blob.url, errors: [], syncedAt: record.syncedAt,
    });

  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
