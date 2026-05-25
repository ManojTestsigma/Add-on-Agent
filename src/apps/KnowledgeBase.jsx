import { useState, useEffect, useCallback } from 'react';

const INTERNAL_TOKEN = process.env.REACT_APP_INTERNAL_API_TOKEN || '';

const CHANNELS_MONITORED = ['#attive-pmm', '#ai-generated-analysis', '#pmm-and-product'];

function tokenEstimate(str) {
  return Math.round((str || '').length / 4);
}

function timeAgo(iso) {
  if (!iso) return null;
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const S = {
  page: {
    minHeight: '100vh',
    background: '#F9F7F4',
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    color: '#1A1916',
    padding: '32px 40px 80px',
  },
  header: {
    marginBottom: 28,
  },
  title: {
    fontSize: 22,
    fontWeight: 800,
    color: '#1A1916',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: '#9C978D',
  },
  tabs: {
    display: 'flex',
    gap: 4,
    borderBottom: '2px solid #E5E1D8',
    marginBottom: 28,
  },
  tab: (active) => ({
    padding: '10px 20px',
    fontSize: 13,
    fontWeight: active ? 700 : 500,
    color: active ? '#D94F0A' : '#6B6760',
    background: 'transparent',
    border: 'none',
    borderBottom: active ? '2px solid #D94F0A' : '2px solid transparent',
    marginBottom: -2,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all .12s',
  }),
  card: {
    background: '#fff',
    border: '1px solid #E5E1D8',
    borderRadius: 14,
    padding: '24px 28px',
    maxWidth: 900,
  },
  label: {
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: '1px',
    textTransform: 'uppercase',
    color: '#9C978D',
    marginBottom: 10,
  },
  textarea: {
    width: '100%',
    minHeight: 480,
    fontFamily: "'Courier New', monospace",
    fontSize: 12.5,
    lineHeight: 1.65,
    color: '#1A1916',
    background: '#FAFAF8',
    border: '1px solid #E5E1D8',
    borderRadius: 10,
    padding: '16px 18px',
    resize: 'vertical',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color .12s',
  },
  btnPrimary: {
    padding: '10px 22px',
    borderRadius: 9,
    border: 'none',
    background: '#D94F0A',
    color: '#fff',
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'opacity .12s',
  },
  btnSecondary: {
    padding: '10px 20px',
    borderRadius: 9,
    border: '1px solid #E5E1D8',
    background: '#fff',
    color: '#1A1916',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all .12s',
  },
  meta: {
    fontSize: 12,
    color: '#9C978D',
  },
  notice: {
    fontSize: 12,
    color: '#6B6760',
    background: '#F5F2EE',
    border: '1px solid #E5E1D8',
    borderRadius: 8,
    padding: '10px 14px',
    marginBottom: 16,
  },
  channelPill: {
    display: 'inline-block',
    padding: '3px 10px',
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 600,
    background: 'rgba(217,79,10,0.08)',
    color: '#D94F0A',
    border: '1px solid rgba(217,79,10,0.2)',
    marginRight: 6,
    marginBottom: 4,
  },
  statusMsg: (ok) => ({
    fontSize: 12,
    fontWeight: 600,
    color: ok ? '#059669' : '#DC2626',
    marginTop: 10,
  }),
};

// ── Core KB Tab ────────────────────────────────────────────────────────────────
function CoreKBTab() {
  const [content, setContent]       = useState('');
  const [original, setOriginal]     = useState('');
  const [updatedAt, setUpdatedAt]   = useState(null);
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [initing, setIniting]       = useState(false);
  const [status, setStatus]         = useState(null); // { ok, msg }

  const load = useCallback(async () => {
    setLoading(true);
    setStatus(null);
    try {
      const r = await fetch('/api/kb-admin', {
        headers: { 'x-internal-token': INTERNAL_TOKEN },
      });
      const d = await r.json();
      setContent(d.content || '');
      setOriginal(d.content || '');
      setUpdatedAt(d.updatedAt || null);
    } catch (e) {
      setStatus({ ok: false, msg: `Load failed: ${e.message}` });
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSave() {
    setSaving(true);
    setStatus(null);
    try {
      const r = await fetch('/api/kb-admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-token': INTERNAL_TOKEN,
        },
        body: JSON.stringify({ action: 'save', content }),
      });
      const d = await r.json();
      if (d.ok) {
        setOriginal(content);
        setUpdatedAt(new Date().toISOString());
        setStatus({ ok: true, msg: 'Saved successfully.' });
      } else {
        setStatus({ ok: false, msg: d.error || 'Save failed.' });
      }
    } catch (e) {
      setStatus({ ok: false, msg: e.message });
    }
    setSaving(false);
  }

  async function handleInit() {
    setIniting(true);
    setStatus(null);
    try {
      const r = await fetch('/api/kb-admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-token': INTERNAL_TOKEN,
        },
        body: JSON.stringify({ action: 'init' }),
      });
      const d = await r.json();
      if (d.ok) {
        await load();
        setStatus({ ok: true, msg: 'Initialized with default content.' });
      } else {
        setStatus({ ok: false, msg: d.error || 'Init failed.' });
      }
    } catch (e) {
      setStatus({ ok: false, msg: e.message });
    }
    setIniting(false);
  }

  const isDirty = content !== original;
  const chars = content.length;
  const tokens = tokenEstimate(content);

  if (loading) {
    return <div style={S.meta}>Loading...</div>;
  }

  return (
    <div style={S.card}>
      <div style={{ ...S.label, marginBottom: 6 }}>Core Knowledge Base</div>
      <div style={{ fontSize: 13, color: '#6B6760', marginBottom: 16, lineHeight: 1.6 }}>
        Curated product, customer, and competitive knowledge. Prepended to every Claude system prompt.
        Keep this sharp and under ~1500 tokens.
      </div>

      {updatedAt && (
        <div style={{ ...S.meta, marginBottom: 12 }}>
          Last updated {timeAgo(updatedAt)} ({new Date(updatedAt).toLocaleString()})
        </div>
      )}

      <textarea
        value={content}
        onChange={e => setContent(e.target.value)}
        style={S.textarea}
        onFocus={e => { e.target.style.borderColor = '#D94F0A'; }}
        onBlur={e => { e.target.style.borderColor = '#E5E1D8'; }}
        spellCheck={false}
      />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, flexWrap: 'wrap', gap: 10 }}>
        <div style={S.meta}>
          {chars.toLocaleString()} chars · ~{tokens.toLocaleString()} tokens
          {isDirty && <span style={{ color: '#D94F0A', marginLeft: 8, fontWeight: 600 }}>Unsaved changes</span>}
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {!original && (
            <button
              style={S.btnSecondary}
              onClick={handleInit}
              disabled={initing}
            >
              {initing ? 'Initializing...' : 'Initialize with defaults'}
            </button>
          )}
          <button
            style={{ ...S.btnPrimary, opacity: (saving || !isDirty) ? 0.55 : 1, cursor: (saving || !isDirty) ? 'default' : 'pointer' }}
            onClick={handleSave}
            disabled={saving || !isDirty}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {status && <div style={S.statusMsg(status.ok)}>{status.msg}</div>}
    </div>
  );
}

// ── Field Intel Tab ────────────────────────────────────────────────────────────
function FieldIntelTab() {
  const [content, setContent]     = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus]       = useState(null);
  const [lastResult, setLastResult] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/kb-admin?key=intel', {
        headers: { 'x-internal-token': INTERNAL_TOKEN },
      });
      const d = await r.json();
      setContent(d.content || '');
      setUpdatedAt(d.updatedAt || null);
    } catch (e) {
      console.error('Intel load error:', e);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleRefresh() {
    setRefreshing(true);
    setStatus(null);
    setLastResult(null);
    try {
      const r = await fetch('/api/kb-intel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-token': INTERNAL_TOKEN,
        },
      });
      const d = await r.json();
      if (d.ok) {
        setLastResult({ messageCount: d.messageCount });
        setStatus({ ok: true, msg: `Done. Processed ${d.messageCount} messages.` });
        await load();
      } else {
        setStatus({ ok: false, msg: d.error || 'Refresh failed.' });
      }
    } catch (e) {
      setStatus({ ok: false, msg: e.message });
    }
    setRefreshing(false);
  }

  const tokens = tokenEstimate(content);

  return (
    <div style={S.card}>
      <div style={{ ...S.label, marginBottom: 6 }}>Field Intelligence</div>
      <div style={{ fontSize: 13, color: '#6B6760', marginBottom: 16, lineHeight: 1.6 }}>
        Auto-summarized weekly from Slack. Rolling 90-day window, capped at ~2000 tokens.
        Read-only — click "Refresh Now" to regenerate.
      </div>

      <div style={{ marginBottom: 14 }}>
        <div style={{ ...S.meta, marginBottom: 8 }}>Channels monitored:</div>
        <div>
          {CHANNELS_MONITORED.map(ch => (
            <span key={ch} style={S.channelPill}>{ch}</span>
          ))}
        </div>
      </div>

      {updatedAt && (
        <div style={{ ...S.meta, marginBottom: 12 }}>
          Last updated {timeAgo(updatedAt)} ({new Date(updatedAt).toLocaleString()})
        </div>
      )}

      {loading ? (
        <div style={S.meta}>Loading...</div>
      ) : (
        <>
          {!content && (
            <div style={S.notice}>
              No field intel yet. Click "Refresh Now" to capture the last 7 days from Slack.
            </div>
          )}
          {content && (
            <textarea
              value={content}
              readOnly
              style={{ ...S.textarea, background: '#F9F7F4', color: '#4A4741', cursor: 'default' }}
              spellCheck={false}
            />
          )}
        </>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, flexWrap: 'wrap', gap: 10 }}>
        <div style={S.meta}>
          {content ? `${content.length.toLocaleString()} chars · ~${tokens.toLocaleString()} tokens` : ''}
          {lastResult && (
            <span style={{ marginLeft: 8, color: '#059669', fontWeight: 600 }}>
              {lastResult.messageCount} messages processed
            </span>
          )}
        </div>
        <button
          style={{ ...S.btnPrimary, opacity: refreshing ? 0.55 : 1, cursor: refreshing ? 'default' : 'pointer' }}
          onClick={handleRefresh}
          disabled={refreshing}
        >
          {refreshing ? 'Refreshing...' : 'Refresh Now'}
        </button>
      </div>

      {status && <div style={S.statusMsg(status.ok)}>{status.msg}</div>}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function KnowledgeBase() {
  const [tab, setTab] = useState('core');

  return (
    <div style={S.page}>
      <div style={S.header}>
        <div style={S.title}>📖 Knowledge Base</div>
        <div style={S.subtitle}>
          Edit the shared AI knowledge base powering all apps. Changes take effect within 5 minutes.
        </div>
      </div>

      <div style={S.tabs}>
        <button style={S.tab(tab === 'core')} onClick={() => setTab('core')}>
          Core KB
        </button>
        <button style={S.tab(tab === 'intel')} onClick={() => setTab('intel')}>
          Field Intel
        </button>
      </div>

      {tab === 'core' && <CoreKBTab />}
      {tab === 'intel' && <FieldIntelTab />}
    </div>
  );
}
