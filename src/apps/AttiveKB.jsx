import { useState, useEffect } from 'react';
import AppNav from '../AppNav';

const CSS = `
  @keyframes spin { to { transform: rotate(360deg) } }
  .kb-spin { width: 14px; height: 14px; border: 2px solid var(--border); border-top-color: var(--orange); border-radius: 50%; animation: spin .7s linear infinite; flex-shrink: 0; display: inline-block; }
  @keyframes fadeup { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: translateY(0) } }
  .kb-fadeup { animation: fadeup .2s ease both; }
`;

const SECTIONS = {
  presale: [
    { key: 'overview', label: 'Account Overview' },
    { key: 'painPoints', label: 'Pain Points + Discovery' },
    { key: 'techStack', label: 'Tech Stack' },
    { key: 'competitive', label: 'Competitive Context' },
    { key: 'conversations', label: 'Conversation History' },
  ],
  postsale: [
    { key: 'adoptionHealth', label: 'Adoption + Health' },
    { key: 'supportRisks', label: 'Support + Risk Signals' },
    { key: 'expansionSignals', label: 'Expansion Signals' },
    { key: 'csmNotes', label: 'CSM Notes' },
    { key: 'recentActivity', label: 'Recent Activity' },
  ],
};

function timeAgo(iso) {
  if (!iso) return 'never';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function AttiveKB() {
  const [accounts, setAccounts] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [syncName, setSyncName] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detail, setDetail] = useState(null);
  const [activeTab, setActiveTab] = useState('presale');

  useEffect(() => { loadList(); }, []);

  async function loadList() {
    setLoadingList(true);
    try {
      const r = await fetch('/api/attive-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list' }),
      });
      const d = await r.json();
      setAccounts(d.accounts || []);
    } catch (e) {
      console.error('loadList error:', e);
    }
    setLoadingList(false);
  }

  async function syncAccount(name) {
    if (!name?.trim()) return;
    setSyncing(true);
    setSyncResult(null);
    try {
      const r = await fetch('/api/attive-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountName: name.trim() }),
      });
      const d = await r.json();
      setSyncResult(d);
      if (d.success) {
        setSyncName('');
        await loadList();
        // Reload detail if re-syncing the selected account
        if (selected && toSlug(name) === selected.slug) {
          viewAccount({ ...selected, accountName: d.accountName });
        }
      }
    } catch (e) {
      setSyncResult({ error: e.message });
    }
    setSyncing(false);
  }

  function toSlug(name) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  async function viewAccount(acc) {
    setSelected(acc);
    setDetail(null);
    setActiveTab('presale');
    setLoadingDetail(true);
    try {
      const r = await fetch('/api/attive-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountName: acc.accountName || acc.slug }),
      });
      const d = await r.json();
      setDetail(d.data || null);
    } catch (e) {
      console.error('viewAccount error:', e);
    }
    setLoadingDetail(false);
  }

  const selectedName = detail?.accountName || selected?.accountName || selected?.slug || '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: 'var(--bg)', fontFamily: 'var(--sans)' }}>
      <style>{CSS}</style>
      <AppNav appId="attive-kb" />
      <div style={{ flex: 1, minHeight: 0, display: 'flex', paddingTop: 48 }}>

        {/* Sidebar */}
        <div style={{ width: 280, borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>

          {/* Sync input */}
          <div style={{ padding: '14px 14px 12px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: .7, marginBottom: 8 }}>
              Sync Account
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                value={syncName}
                onChange={e => setSyncName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !syncing && syncAccount(syncName)}
                placeholder="Account name..."
                disabled={syncing}
                style={{
                  flex: 1, padding: '7px 10px', borderRadius: 7,
                  border: '1.5px solid var(--border)', background: 'var(--surface)',
                  color: 'var(--text)', fontFamily: 'var(--sans)', fontSize: 13, outline: 'none',
                }}
              />
              <button
                onClick={() => syncAccount(syncName)}
                disabled={syncing || !syncName.trim()}
                style={{
                  padding: '7px 12px', borderRadius: 7, border: 'none', fontFamily: 'var(--sans)',
                  fontSize: 13, fontWeight: 600, cursor: syncing || !syncName.trim() ? 'not-allowed' : 'pointer',
                  background: syncing || !syncName.trim() ? 'var(--border)' : 'var(--orange)',
                  color: 'white', display: 'flex', alignItems: 'center', gap: 6,
                }}
              >
                {syncing ? <span className="kb-spin" /> : 'Sync'}
              </button>
            </div>
            {syncing && (
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="kb-spin" /> Running 10 Attive queries, takes 20-40s...
              </div>
            )}
            {!syncing && syncResult && (
              <div style={{
                marginTop: 8, fontSize: 12, padding: '6px 10px', borderRadius: 6,
                color: syncResult.success ? '#22863a' : '#d73a49',
                background: syncResult.success ? '#f0fff4' : '#fff5f5',
              }}>
                {syncResult.success
                  ? `Synced "${syncResult.accountName}"${syncResult.errors?.length ? ` (${syncResult.errors.length} partial errors)` : ' successfully'}`
                  : (syncResult.error || 'Sync failed')}
              </div>
            )}
          </div>

          {/* Account list */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px 6px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: .6, padding: '6px 8px 8px' }}>
              {loadingList ? 'Loading...' : `${accounts.length} account${accounts.length !== 1 ? 's' : ''} in store`}
            </div>
            {accounts.map(acc => {
              const isSelected = selected?.slug === acc.slug;
              return (
                <button
                  key={acc.slug}
                  onClick={() => viewAccount(acc)}
                  style={{
                    width: '100%', textAlign: 'left', padding: '9px 11px', borderRadius: 8,
                    background: isSelected ? 'var(--orange)' : 'transparent',
                    border: 'none', cursor: 'pointer', marginBottom: 1, transition: 'background .1s',
                  }}
                  onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = 'var(--surface)'; }}
                  onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, color: isSelected ? 'white' : 'var(--text)', marginBottom: 2 }}>
                    {acc.accountName || acc.slug}
                  </div>
                  <div style={{ fontSize: 11, color: isSelected ? 'rgba(255,255,255,.7)' : 'var(--muted)' }}>
                    {timeAgo(acc.syncedAt)}{acc.errorCount ? ` (${acc.errorCount} errors)` : ''}
                  </div>
                </button>
              );
            })}
            {!loadingList && accounts.length === 0 && (
              <div style={{ padding: '24px 8px', fontSize: 13, color: 'var(--muted)', textAlign: 'center', lineHeight: 1.6 }}>
                No accounts synced yet. Type a name above and hit Sync.
              </div>
            )}
          </div>
        </div>

        {/* Main panel */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

          {/* Empty state */}
          {!selected && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 40 }}>
              <div style={{ fontSize: 40 }}>🧠</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>Attive Intelligence Layer</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', maxWidth: 380, textAlign: 'center', lineHeight: 1.7 }}>
                Sync an account once. Demo Prep, Cold Call, Narrative, and Customer Health all read from this store automatically. No repeated Attive calls, no cold queries.
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                {['Demo Prep', 'Cold Call', 'Narrative', 'Customer Health'].map(app => (
                  <span key={app} style={{ padding: '4px 12px', borderRadius: 100, background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>{app}</span>
                ))}
              </div>
            </div>
          )}

          {/* Detail view */}
          {selected && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

              {/* Detail header */}
              <div style={{ padding: '16px 24px 0', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>{selectedName}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                      Last synced {timeAgo(detail?.syncedAt || selected?.syncedAt)}
                      {detail?.errors?.length > 0 && (
                        <span style={{ marginLeft: 8, color: '#d73a49' }}>{detail.errors.length} partial errors</span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => syncAccount(selectedName)}
                    disabled={syncing}
                    style={{
                      padding: '6px 14px', borderRadius: 7, border: '1.5px solid var(--border)',
                      background: 'var(--surface)', fontFamily: 'var(--sans)', fontSize: 12,
                      fontWeight: 600, color: 'var(--text)', cursor: syncing ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {syncing ? 'Syncing...' : 'Re-sync'}
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 0 }}>
                  {[['presale', 'Pre-Sale (5 sections)'], ['postsale', 'Post-Sale (5 sections)']].map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setActiveTab(key)}
                      style={{
                        padding: '7px 18px', border: 'none', background: 'transparent',
                        cursor: 'pointer', fontFamily: 'var(--sans)', fontSize: 13, fontWeight: 600,
                        color: activeTab === key ? 'var(--orange)' : 'var(--muted)',
                        borderBottom: activeTab === key ? '2px solid var(--orange)' : '2px solid transparent',
                        marginBottom: -1,
                      }}
                    >{label}</button>
                  ))}
                </div>
              </div>

              {/* Section cards */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
                {loadingDetail && (
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', color: 'var(--muted)', fontSize: 14, padding: 8 }}>
                    <span className="kb-spin" /> Loading stored data...
                  </div>
                )}
                {!loadingDetail && !detail && (
                  <div style={{ color: 'var(--muted)', fontSize: 13, padding: 8 }}>Could not load data for this account.</div>
                )}
                {!loadingDetail && detail && SECTIONS[activeTab].map(({ key, label }, i) => (
                  <div key={key} className="kb-fadeup" style={{ marginBottom: 20, animationDelay: `${i * 0.04}s` }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: .7, color: 'var(--orange)', marginBottom: 7 }}>
                      {label}
                    </div>
                    <div style={{
                      background: 'var(--surface)', borderRadius: 10, padding: '14px 18px',
                      border: '1px solid var(--border)', fontSize: 13, color: 'var(--text)',
                      lineHeight: 1.75, whiteSpace: 'pre-wrap',
                    }}>
                      {detail[activeTab]?.[key] || (
                        <span style={{ color: 'var(--muted)', fontStyle: 'italic' }}>No data returned for this section.</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
