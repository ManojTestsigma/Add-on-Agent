const { list } = require('@vercel/blob');

function toSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const VIEWS = {
  demoprep: (d) => ({
    accountName: d.accountName, syncedAt: d.syncedAt,
    overview: d.presale?.overview || '', painPoints: d.presale?.painPoints || '',
    techStack: d.presale?.techStack || '', competitive: d.presale?.competitive || '',
    conversations: d.presale?.conversations || '',
  }),
  coldcall: (d) => ({
    accountName: d.accountName, syncedAt: d.syncedAt,
    overview: d.presale?.overview || '', painPoints: d.presale?.painPoints || '',
    conversations: d.presale?.conversations || '', recentActivity: d.postsale?.recentActivity || '',
  }),
  narrative: (d) => ({
    accountName: d.accountName, syncedAt: d.syncedAt,
    overview: d.presale?.overview || '', painPoints: d.presale?.painPoints || '',
    competitive: d.presale?.competitive || '', conversations: d.presale?.conversations || '',
  }),
  customerhealth: (d) => ({
    accountName: d.accountName, syncedAt: d.syncedAt,
    overview: d.presale?.overview || '', adoptionHealth: d.postsale?.adoptionHealth || '',
    supportRisks: d.postsale?.supportRisks || '', expansionSignals: d.postsale?.expansionSignals || '',
    csmNotes: d.postsale?.csmNotes || '', recentActivity: d.postsale?.recentActivity || '',
  }),
};

module.exports = async function handler(req, res) {
  const token = process.env.BCBLOB_READ_WRITE_TOKEN;
  if (!token) return res.status(500).json({ error: 'BCBLOB_READ_WRITE_TOKEN not set' });

  const params = req.method === 'GET' ? req.query : (req.body || {});
  const { accountName, view, action } = params;

  // List all synced accounts
  if (action === 'list') {
    try {
      const { blobs } = await list({ prefix: 'accounts/', token });
      const accounts = await Promise.all(
        blobs.map(async (b) => {
          try {
            const r = await fetch(b.url);
            const d = await r.json();
            return {
              accountName: d.accountName,
              slug: d.slug,
              syncedAt: d.syncedAt,
              errorCount: (d.errors || []).length,
            };
          } catch {
            return {
              slug: b.pathname.replace('accounts/', '').replace('.json', ''),
              syncedAt: null,
              errorCount: 0,
            };
          }
        })
      );
      return res.status(200).json({
        accounts: accounts.sort((a, b) =>
          (b.syncedAt || '').localeCompare(a.syncedAt || '')
        ),
      });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
  }

  if (!accountName) return res.status(400).json({ error: 'accountName required' });

  const slug = toSlug(accountName);

  try {
    const { blobs } = await list({ prefix: `accounts/${slug}`, token });
    if (blobs.length > 0) {
      const r = await fetch(blobs[0].downloadUrl, { cache: "no-store" });
      const data = await r.json();
      const viewFn = view && VIEWS[view];
      return res.status(200).json({
        source: 'cache',
        data: viewFn ? viewFn(data) : data,
      });
    }
  } catch (e) {
    console.error('Blob read error:', e.message);
  }

  return res.status(404).json({
    error: 'Account not synced yet',
    accountName,
    needsSync: true,
  });
};
