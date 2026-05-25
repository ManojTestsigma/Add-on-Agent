/**
 * Event Prep — Conference prep kit generator with calendar view.
 * Sub-app inside Marketing OS. Also exports EventPrepShare for public share route.
 */

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  C, SHARED_CSS, PERSONAS, PRODUCT_AREAS,
  logAnalytics, parseSections,
  FieldLabel, SectionCard, CopyButton, SimpleMarkdown,
} from './shared';

const getUserName = () => {
  try { return localStorage.getItem('ts_user') || ''; } catch { return ''; }
};

// ── Extra CSS ────────────────────────────────────────────────────────────────

const EXTRA_CSS = `
.ep-timeline-dot { width: 10px; height: 10px; border-radius: 50%; cursor: pointer; transition: all .15s; position: absolute; top: 50%; transform: translateY(-50%); }
.ep-timeline-dot:hover { transform: translateY(-50%) scale(1.4); }
.ep-card { background: ${C.white}; border: 1.5px solid ${C.border}; border-radius: 12px; padding: 16px 18px; cursor: pointer; transition: all .15s; }
.ep-card:hover { border-color: ${C.purpleBdr}; box-shadow: 0 2px 8px rgba(124,58,237,0.08); }
.ep-badge { display: inline-flex; align-items: center; gap: 4px; padding: 3px 10px; border-radius: 100px; font-size: 11px; font-weight: 600; }
.ep-persona-chip { padding: 4px 10px; border-radius: 100px; font-size: 11px; font-weight: 600; border: 1.5px solid ${C.border}; cursor: pointer; transition: all .15s; background: ${C.white}; color: ${C.text2}; font-family: ${C.sans}; }
.ep-persona-chip.active { border-color: ${C.purple}; color: ${C.purple}; background: ${C.purpleBg}; }
`;

// ── API helpers ──────────────────────────────────────────────────────────────

async function apiList() {
  const r = await fetch('/api/event-prep?action=list', { cache: "no-store" });
  const d = await r.json();
  return d.events || [];
}

async function apiGet(id) {
  const r = await fetch(`/api/event-prep?action=get&id=${id}`, { cache: "no-store" });
  if (!r.ok) return null;
  return r.json();
}

async function apiCreate(data) {
  const r = await fetch('/api/event-prep', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'create', ...data }),
  });
  if (!r.ok) {
    let msg = `API error ${r.status}`;
    try { const err = await r.json(); if (err.error) msg = err.error; } catch { /* non-JSON */ }
    throw new Error(msg);
  }
  return r.json();
}

async function apiDelete(id) {
  await fetch('/api/event-prep', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'delete', id }),
  });
}

// ── Date helpers ─────────────────────────────────────────────────────────────

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateRange(start, end) {
  if (!start) return '';
  const s = formatDate(start);
  if (!end || end === start) return s;
  const e = formatDate(end);
  return `${s} – ${e}`;
}

function getMonthKey(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function groupByMonth(events) {
  const groups = {};
  for (const ev of events) {
    const key = getMonthKey(ev.startDate);
    if (!groups[key]) groups[key] = [];
    groups[key].push(ev);
  }
  return groups;
}

// ── Timeline strip ───────────────────────────────────────────────────────────

function TimelineStrip({ events, onSelect }) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 3, 0);
  const totalDays = Math.ceil((end - start) / 86400000);
  const months = [];
  for (let m = 0; m < 3; m++) {
    const d = new Date(now.getFullYear(), now.getMonth() + m, 1);
    months.push(d.toLocaleDateString('en-US', { month: 'short' }));
  }

  return (
    <div style={{ background: C.white, border: `1.5px solid ${C.border}`, borderRadius: 12, padding: '14px 20px', marginBottom: 16 }}>
      <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: C.text3, marginBottom: 10 }}>
        Upcoming 3 months
      </div>
      <div style={{ position: 'relative', height: 24 }}>
        {/* Track */}
        <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 3, background: C.border, borderRadius: 2, transform: 'translateY(-50%)' }} />
        {/* Month markers */}
        {months.map((label, i) => {
          const pct = (i / 3) * 100;
          return (
            <div key={label} style={{ position: 'absolute', left: `${pct}%`, top: -2, fontSize: 10, fontWeight: 600, color: C.text3 }}>
              {label}
            </div>
          );
        })}
        {/* Event dots */}
        {events.map(ev => {
          const evDate = new Date(ev.startDate + 'T00:00:00');
          if (evDate < start || evDate > end) return null;
          const dayOffset = Math.ceil((evDate - start) / 86400000);
          const pct = (dayOffset / totalDays) * 100;
          return (
            <div
              key={ev.id}
              className="ep-timeline-dot"
              title={`${ev.name} (${formatDate(ev.startDate)})`}
              onClick={() => onSelect(ev.id)}
              style={{ left: `${Math.min(pct, 97)}%`, background: ev.status === 'ready' ? '#059669' : C.purple }}
            />
          );
        })}
      </div>
    </div>
  );
}

// ── Calendar View ────────────────────────────────────────────────────────────

function CalendarView({ events, onSelect, onCreate, loading, readOnly }) {
  const grouped = groupByMonth(events);
  const monthKeys = Object.keys(grouped);

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '36px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase', color: C.purple, marginBottom: 4 }}>
            Event Prep
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: C.text, letterSpacing: '-0.3px' }}>
            Conference &amp; Event Calendar
          </h1>
        </div>
        {!readOnly && (
          <button
            onClick={onCreate}
            style={{ padding: '9px 18px', borderRadius: 8, border: 'none', background: C.purple, color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: C.sans, transition: 'background .15s' }}
            onMouseEnter={e => { e.currentTarget.style.background = '#6D28D9'; }}
            onMouseLeave={e => { e.currentTarget.style.background = C.purple; }}
          >
            + Add Event
          </button>
        )}
      </div>

      {loading && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: C.text3, fontSize: 13, padding: '40px 0' }}>
          <div className="mos-spin" /> Loading events...
        </div>
      )}

      {!loading && events.length > 0 && <TimelineStrip events={events} onSelect={onSelect} />}

      {!loading && events.length === 0 && (
        <div style={{ textAlign: 'center', color: C.text3, padding: 80, fontSize: 14 }}>
          {readOnly
            ? 'No events on the calendar yet. The marketing team will add upcoming conferences here.'
            : 'No events yet. Click "Add Event" to create your first event prep kit.'}
        </div>
      )}

      {monthKeys.map(month => (
        <div key={month}>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: C.text3, margin: '20px 0 8px' }}>
            {month}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {grouped[month].map(ev => (
              <div key={ev.id} className="ep-card" onClick={() => onSelect(ev.id)}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>{ev.name}</div>
                  <span className="ep-badge" style={{
                    background: ev.status === 'ready' ? '#F0FDF4' : C.purpleBg,
                    color: ev.status === 'ready' ? '#059669' : C.purple,
                  }}>
                    {ev.status === 'ready' ? '✓ Ready' : 'Draft'}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: C.text2 }}>
                  {formatDateRange(ev.startDate, ev.endDate)}
                  {ev.location ? ` · ${ev.location}` : ''}
                  {ev.boothNumber ? ` · Booth ${ev.boothNumber}` : ''}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Create Event Form ────────────────────────────────────────────────────────

function CreateForm({ onBack, onCreated }) {
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [location, setLocation] = useState('');
  const [boothNumber, setBoothNumber] = useState('');
  const [productFocus, setProductFocus] = useState('platform');
  const [targetPersonas, setTargetPersonas] = useState([]);
  const [additionalContext, setAdditionalContext] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function togglePersona(id) {
    setTargetPersonas(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
  }

  async function handleCreate() {
    if (!name.trim() || !startDate || saving) return;
    setSaving(true); setError('');
    try {
      const result = await apiCreate({
        name: name.trim(), startDate, endDate: endDate || startDate, location: location.trim(),
        boothNumber: boothNumber.trim(), productFocus, targetPersonas,
        additionalContext: additionalContext.trim(), createdBy: getUserName(),
      });
      logAnalytics('EventPrep-Create', getUserName(), name.trim().slice(0, 80));
      onCreated(result.id);
    } catch (e) {
      setError(`Failed to create event: ${e.message || 'Unknown error'}`);
      setSaving(false);
    }
  }

  const canSave = !!(name.trim() && startDate && !saving);

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: '36px 24px' }}>
      <button
        onClick={onBack}
        style={{ padding: '5px 12px', borderRadius: 6, border: `1.5px solid ${C.border}`, background: C.white, color: C.text2, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: C.sans, marginBottom: 20 }}
      >
        ← Back
      </button>

      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase', color: C.purple, marginBottom: 4 }}>
        New Event
      </div>
      <h2 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 24px', color: C.text }}>Add an event to prepare for</h2>

      {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 13, color: '#DC2626' }}>{error}</div>}

      <div className="mos-section-card">
        <FieldLabel>Event name *</FieldLabel>
        <input className="mos-input" placeholder="e.g. SaaStr Annual 2026" value={name} onChange={e => setName(e.target.value)} style={{ marginBottom: 14 }} />

        <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <FieldLabel>Start date *</FieldLabel>
            <input className="mos-input" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
          </div>
          <div style={{ flex: 1 }}>
            <FieldLabel>End date</FieldLabel>
            <input className="mos-input" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 2 }}>
            <FieldLabel>Location</FieldLabel>
            <input className="mos-input" placeholder="e.g. San Francisco, CA" value={location} onChange={e => setLocation(e.target.value)} />
          </div>
          <div style={{ flex: 1 }}>
            <FieldLabel>Booth #</FieldLabel>
            <input className="mos-input" placeholder="e.g. B-42" value={boothNumber} onChange={e => setBoothNumber(e.target.value)} />
          </div>
        </div>

        <FieldLabel>Product focus</FieldLabel>
        <select className="mos-select" value={productFocus} onChange={e => setProductFocus(e.target.value)} style={{ marginBottom: 14 }}>
          {PRODUCT_AREAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>

        <FieldLabel>Target personas at this event</FieldLabel>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {PERSONAS.filter(p => p.id !== 'all').map(p => (
            <button key={p.id} className={`ep-persona-chip${targetPersonas.includes(p.id) ? ' active' : ''}`} onClick={() => togglePersona(p.id)}>
              {p.label}
            </button>
          ))}
        </div>

        <FieldLabel>Additional context (optional)</FieldLabel>
        <textarea className="mos-textarea" rows={3} placeholder="e.g. We're sponsoring a keynote on AI testing. Focus on enterprise messaging." value={additionalContext} onChange={e => setAdditionalContext(e.target.value)} />
      </div>

      <button
        className={`mos-gen-btn ${canSave ? 'mos-ready' : 'mos-disabled'}`}
        onClick={handleCreate}
        disabled={!canSave}
        style={{ marginTop: 12 }}
      >
        {saving ? <><div className="mos-spin" /> Creating...</> : 'Create Event'}
      </button>
    </div>
  );
}

// ── Event Detail View ────────────────────────────────────────────────────────

function EventDetail({ eventId, onBack, onDeleted, readOnly }) {
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadEvent = useCallback(async () => {
    setLoading(true);
    const ev = await apiGet(eventId);
    setEvent(ev);
    setLoading(false);
  }, [eventId]);

  useEffect(() => { loadEvent(); }, [loadEvent]);

  async function generate() {
    if (generating) return;
    setGenerating(true); setStreamText(''); setError('');

    try {
      const res = await fetch('/api/event-prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate', id: eventId }),
      });

      if (!res.ok) {
        let msg = `Generation failed (${res.status})`;
        try {
          const err = await res.json();
          if (err.error) msg = err.error;
          if (err.detail) msg += ` — ${err.detail}`;
        } catch { /* non-JSON */ }
        setError(msg);
        setGenerating(false);
        return;
      }

      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '', acc = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (!data || data === '[DONE]') continue;
          try {
            const p = JSON.parse(data);
            if (p.delta?.text) { acc += p.delta.text; setStreamText(acc); }
          } catch { /* skip */ }
        }
      }

      logAnalytics('EventPrep-Generate', getUserName(), event?.name?.slice(0, 80) || eventId);
      setGenerating(false);
      // Reload event to get saved prepKit
      await loadEvent();
    } catch {
      setError('Generation failed. Please try again.');
      setGenerating(false);
    }
  }

  async function handleDelete() {
    await apiDelete(eventId);
    onDeleted();
  }

  function copyShareLink() {
    const url = `${window.location.origin}/event-prep/${eventId}`;
    navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }

  if (loading) {
    return (
      <div style={{ padding: 60, textAlign: 'center' }}>
        <div className="mos-spin" style={{ margin: '0 auto 12px' }} />
        <div style={{ fontSize: 13, color: C.text3 }}>Loading event...</div>
      </div>
    );
  }

  if (!event) {
    return (
      <div style={{ padding: 60, textAlign: 'center' }}>
        <div style={{ fontSize: 14, color: C.text3, marginBottom: 16 }}>Event not found.</div>
        <button onClick={onBack} style={{ padding: '8px 16px', borderRadius: 8, border: `1.5px solid ${C.border}`, background: C.white, color: C.text2, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: C.sans }}>
          ← Back to calendar
        </button>
      </div>
    );
  }

  const displayText = event.prepKit || streamText;
  const sections = parseSections(displayText);
  const hasPrepKit = !!event.prepKit;

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', padding: '28px 24px' }}>
      {/* Top bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <button onClick={onBack} style={{ padding: '5px 12px', borderRadius: 6, border: `1.5px solid ${C.border}`, background: C.white, color: C.text2, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: C.sans }}>
          ← Back
        </button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={copyShareLink} style={{ padding: '5px 12px', borderRadius: 6, border: `1.5px solid ${C.border}`, background: C.white, color: C.text2, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: C.sans }}>
            {copied ? '✓ Copied link' : '🔗 Share link'}
          </button>
          {!readOnly && !confirmDelete && (
            <button onClick={() => setConfirmDelete(true)} style={{ padding: '5px 12px', borderRadius: 6, border: '1.5px solid rgba(239,68,68,0.3)', background: '#FEF2F2', color: '#DC2626', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: C.sans }}>
              Delete
            </button>
          )}
          {!readOnly && confirmDelete && (
            <button onClick={handleDelete} style={{ padding: '5px 12px', borderRadius: 6, border: '1.5px solid #DC2626', background: '#DC2626', color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: C.sans }}>
              Confirm delete
            </button>
          )}
        </div>
      </div>

      {/* Event header card */}
      <div className="mos-section-card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0, color: C.text }}>🎪 {event.name}</h2>
          <span className="ep-badge" style={{
            background: hasPrepKit ? '#F0FDF4' : C.purpleBg,
            color: hasPrepKit ? '#059669' : C.purple,
          }}>
            {hasPrepKit ? '✓ Ready' : 'Draft'}
          </span>
        </div>
        <div style={{ fontSize: 13, color: C.text2, lineHeight: 1.6 }}>
          {formatDateRange(event.startDate, event.endDate)}
          {event.location ? ` · ${event.location}` : ''}
          {event.boothNumber ? ` · Booth ${event.boothNumber}` : ''}
        </div>
        {event.additionalContext && (
          <div style={{ fontSize: 13, color: C.text3, marginTop: 6, fontStyle: 'italic' }}>{event.additionalContext}</div>
        )}
      </div>

      {/* Generate / Regenerate button */}
      {!readOnly && !generating && (
        <button
          className="mos-gen-btn mos-ready"
          onClick={generate}
          style={{ marginBottom: 20 }}
        >
          {hasPrepKit ? '🔄 Regenerate prep kit' : '🎪 Generate prep kit'}
        </button>
      )}

      {/* Error */}
      {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#DC2626' }}>{error}</div>}

      {/* Loading state */}
      {generating && !streamText && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.text2, fontSize: 13, padding: '20px 0' }}>
          <div className="mos-spin" /> Researching event and building prep kit...
        </div>
      )}

      {/* Prep kit sections */}
      {displayText && Object.entries(sections).map(([title, content]) => (
        <SectionCard key={title} title={title} accent={title.includes('TALKING') || title.includes('DEMO')} action={<CopyButton text={content} />}>
          <SimpleMarkdown text={content} />
        </SectionCard>
      ))}

      {!displayText && !generating && !error && (
        <div style={{ textAlign: 'center', color: C.text3, padding: 40, fontSize: 14 }}>
          {readOnly
            ? 'Prep kit has not been generated yet. Check back once marketing publishes it.'
            : 'Click "Generate prep kit" to create your event preparation materials.'}
        </div>
      )}
    </div>
  );
}

// ── Main EventPrep component ─────────────────────────────────────────────────

export default function EventPrep({ readOnly = false } = {}) {
  const [view, setView] = useState('calendar'); // calendar | create | detail
  const [events, setEvents] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loadingList, setLoadingList] = useState(true);

  const loadEvents = useCallback(async () => {
    setLoadingList(true);
    const list = await apiList();
    setEvents(list);
    setLoadingList(false);
  }, []);

  useEffect(() => { loadEvents(); }, [loadEvents]);

  function selectEvent(id) {
    setSelectedId(id);
    setView('detail');
  }

  function handleCreated(id) {
    setSelectedId(id);
    setView('detail');
    loadEvents();
  }

  function handleDeleted() {
    setSelectedId(null);
    setView('calendar');
    loadEvents();
  }

  return (
    <div style={{ minHeight: 'calc(100vh - 53px)', background: C.bg, fontFamily: C.sans }}>
      <style>{SHARED_CSS}{EXTRA_CSS}</style>
      {view === 'calendar' && (
        <CalendarView
          events={events}
          loading={loadingList}
          onSelect={selectEvent}
          onCreate={() => setView('create')}
          readOnly={readOnly}
        />
      )}
      {view === 'create' && !readOnly && (
        <CreateForm
          onBack={() => setView('calendar')}
          onCreated={handleCreated}
        />
      )}
      {view === 'detail' && selectedId && (
        <EventDetail
          eventId={selectedId}
          onBack={() => { setView('calendar'); loadEvents(); }}
          onDeleted={handleDeleted}
          readOnly={readOnly}
        />
      )}
    </div>
  );
}

// ── Events calendar on /events route (role-aware) ────────────────────────────
// Marketing/admin see the full edit UI; sales/CSM/others see read-only.

export function EventsCalendar() {
  let canEdit = false;
  try {
    const raw = sessionStorage.getItem('ts_tier_cache_v1');
    const cached = raw ? JSON.parse(raw) : null;
    const tiers = Array.isArray(cached?.tiers) ? cached.tiers : [];
    canEdit = tiers.includes('marketing') || tiers.includes('admin');
  } catch { /* default read-only */ }
  return <EventPrep readOnly={!canEdit} />;
}

// ── Public share view (no auth required) ─────────────────────────────────────

export function EventPrepShare() {
  const { eventId } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const r = await fetch(`/api/event-prep?action=get&id=${eventId}`);
        if (!r.ok) { setError('Event not found'); setLoading(false); return; }
        setEvent(await r.json());
      } catch { setError('Failed to load event'); }
      setLoading(false);
    }
    load();
  }, [eventId]);

  const sections = event?.prepKit ? parseSections(event.prepKit) : {};

  return (
    <div style={{ minHeight: '100vh', background: C.bg, fontFamily: C.sans }}>
      <style>{SHARED_CSS}{EXTRA_CSS}</style>

      {/* Branded header */}
      <div style={{ padding: '16px 32px', borderBottom: `1.5px solid ${C.border}`, background: C.white, display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 18 }}>🎪</span>
        <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>Testsigma Event Prep Kit</span>
      </div>

      <div style={{ maxWidth: 860, margin: '0 auto', padding: '28px 24px' }}>
        {loading && (
          <div style={{ padding: 60, textAlign: 'center' }}>
            <div className="mos-spin" style={{ margin: '0 auto 12px' }} />
            <div style={{ fontSize: 13, color: C.text3 }}>Loading event...</div>
          </div>
        )}

        {error && <div style={{ textAlign: 'center', color: C.text3, padding: 80, fontSize: 14 }}>{error}</div>}

        {event && (
          <>
            <div className="mos-section-card" style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 4px', color: C.text }}>🎪 {event.name}</h2>
              <div style={{ fontSize: 13, color: C.text2, lineHeight: 1.6 }}>
                {formatDateRange(event.startDate, event.endDate)}
                {event.location ? ` · ${event.location}` : ''}
                {event.boothNumber ? ` · Booth ${event.boothNumber}` : ''}
              </div>
            </div>

            {event.prepKit ? (
              Object.entries(sections).map(([title, content]) => (
                <SectionCard key={title} title={title} accent={title.includes('TALKING') || title.includes('DEMO')} action={<CopyButton text={content} />}>
                  <SimpleMarkdown text={content} />
                </SectionCard>
              ))
            ) : (
              <div style={{ textAlign: 'center', color: C.text3, padding: 40, fontSize: 14 }}>
                Prep kit has not been generated yet.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
