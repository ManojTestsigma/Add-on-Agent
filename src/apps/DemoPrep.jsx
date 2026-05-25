import { useState, useRef } from "react";
import AppNav from "../AppNav";
import { getUserName } from "../auth";
import { useHistory } from "../useHistory";

function logAnalytics(app, user, input) {
  fetch("/api/analytics", { method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ tab: app, row: { Timestamp: new Date().toISOString(), User: user||"Unknown", Input: input } }),
  }).catch(()=>{});
}

/* ─── CSS ──────────────────────────────────────────────────────────────────── */
const CSS = `
  @keyframes dp-spin { to { transform: rotate(360deg) } }
  @keyframes dp-fadeup { from { opacity:0; transform:translateY(8px) } to { opacity:1; transform:translateY(0) } }
  @keyframes dp-shimmer { 0%{background-position:-400px 0} 100%{background-position:400px 0} }

  .dp-wrap {
    min-height: 100vh;
    background: var(--bg);
    color: var(--text);
    padding-top: 56px;
    font-family: var(--font);
  }

  /* ── search bar ── */
  .dp-hero {
    padding: 32px 24px 0;
    max-width: 720px;
    margin: 0 auto;
  }
  .dp-eyebrow {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: .08em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 10px;
  }
  .dp-search-row {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  .dp-input {
    flex: 1;
    background: var(--card);
    border: 1.5px solid var(--border);
    border-radius: 10px;
    padding: 13px 16px;
    font-size: 15px;
    color: var(--text);
    outline: none;
    transition: border-color .15s;
  }
  .dp-input:focus { border-color: var(--orange); }
  .dp-input::placeholder { color: var(--muted); }
  .dp-btn {
    background: var(--orange);
    color: #fff;
    border: none;
    border-radius: 10px;
    padding: 13px 22px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: opacity .15s;
  }
  .dp-btn:disabled { opacity: .5; cursor: not-allowed; }
  .dp-btn:not(:disabled):hover { opacity: .88; }

  /* ── loading ── */
  .dp-loading {
    max-width: 720px;
    margin: 28px auto 0;
    padding: 0 24px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .dp-loading-label {
    font-size: 13px;
    color: var(--muted);
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .dp-spin {
    width: 13px; height: 13px;
    border: 2px solid var(--border);
    border-top-color: var(--orange);
    border-radius: 50%;
    animation: dp-spin .7s linear infinite;
    flex-shrink: 0;
  }
  .dp-shimmer-block {
    height: 110px;
    border-radius: 10px;
    background: linear-gradient(90deg, var(--card) 25%, var(--border) 50%, var(--card) 75%);
    background-size: 400px 100%;
    animation: dp-shimmer 1.4s infinite linear;
    margin-top: 8px;
  }

  /* ── source badges ── */
  .dp-sources {
    max-width: 720px;
    margin: 20px auto 0;
    padding: 0 24px;
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .dp-badge {
    font-size: 11px;
    font-weight: 600;
    padding: 4px 10px;
    border-radius: 20px;
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .dp-badge-ok   { background: #14532d22; color: #4ade80; border: 1px solid #4ade8033; }
  .dp-badge-miss { background: #71717a22; color: var(--muted); border: 1px solid var(--border); }
  .dp-badge-sync { background: #ea580c22; color: var(--orange); border: 1px solid #ea580c33; }

  /* ── results ── */
  .dp-results {
    max-width: 720px;
    margin: 20px auto 48px;
    padding: 0 24px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    animation: dp-fadeup .25s ease both;
  }

  /* ── card ── */
  .dp-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
  }
  .dp-card-header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 18px;
    border-bottom: 1px solid var(--border);
  }
  .dp-card-emoji { font-size: 17px; line-height: 1; }
  .dp-card-title {
    font-size: 13px;
    font-weight: 700;
    letter-spacing: .04em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .dp-card-body { padding: 16px 18px; }

  /* ── snapshot grid ── */
  .dp-snapshot-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  @media (max-width: 480px) { .dp-snapshot-grid { grid-template-columns: 1fr; } }
  .dp-snap-item {}
  .dp-snap-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .07em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 4px;
  }
  .dp-snap-val {
    font-size: 14px;
    color: var(--text);
    line-height: 1.5;
  }
  .dp-snap-val.deal {
    display: inline-block;
    background: #ea580c22;
    color: var(--orange);
    border: 1px solid #ea580c33;
    border-radius: 6px;
    padding: 2px 10px;
    font-size: 12px;
    font-weight: 700;
  }
  .dp-snap-full {
    grid-column: 1 / -1;
  }
  .dp-snap-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .dp-tag {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 3px 9px;
    font-size: 12px;
    color: var(--text);
  }

  /* ── discovery ── */
  .dp-disc-grid {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .dp-disc-row {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .dp-disc-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .07em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .dp-disc-val {
    font-size: 14px;
    color: var(--text);
    line-height: 1.55;
  }
  .dp-disc-badge {
    display: inline-block;
    background: #2563eb22;
    color: #60a5fa;
    border: 1px solid #2563eb33;
    border-radius: 6px;
    padding: 2px 10px;
    font-size: 12px;
    font-weight: 700;
  }
  .dp-gaps-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .dp-gaps-list li {
    font-size: 13px;
    color: var(--text);
    padding: 8px 12px;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    line-height: 1.4;
  }
  .dp-gaps-list li::before { content: "❓ "; }

  /* ── strategy ── */
  .dp-strategy-section {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .dp-strat-block {
    padding: 12px 14px;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 10px;
  }
  .dp-strat-block-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .07em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 6px;
  }
  .dp-strat-block-val {
    font-size: 14px;
    color: var(--text);
    line-height: 1.6;
  }
  .dp-features-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .dp-feature-item {
    display: flex;
    gap: 10px;
    padding: 10px 12px;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 8px;
  }
  .dp-feature-name {
    font-size: 13px;
    font-weight: 700;
    color: var(--orange);
    min-width: 130px;
    flex-shrink: 0;
  }
  .dp-feature-reason {
    font-size: 13px;
    color: var(--text);
    line-height: 1.5;
  }

  /* ── narrative ── */
  .dp-narrative-section {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .dp-narr-block {
    border-left: 3px solid var(--orange);
    padding: 10px 14px;
    background: var(--bg);
    border-radius: 0 8px 8px 0;
  }
  .dp-narr-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .07em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 5px;
  }
  .dp-narr-val {
    font-size: 14px;
    color: var(--text);
    line-height: 1.65;
  }
  .dp-competitive-block {
    border-left-color: #f43f5e;
    background: #f43f5e08;
  }
  .dp-competitive-block .dp-narr-label { color: #f43f5e99; }

  /* ── objections ── */
  .dp-objections-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .dp-obj-item {
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
  }
  .dp-obj-q {
    padding: 12px 14px;
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
    cursor: pointer;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
    user-select: none;
  }
  .dp-obj-q:hover { background: var(--bg); }
  .dp-obj-chevron { font-size: 11px; color: var(--muted); flex-shrink: 0; margin-top: 2px; }
  .dp-obj-a {
    padding: 0 14px 13px;
    font-size: 13px;
    color: var(--text);
    line-height: 1.65;
    border-top: 1px solid var(--border);
    padding-top: 12px;
    background: var(--bg);
  }

  /* ── slack message ── */
  .dp-slack-wrap {
    position: relative;
  }
  .dp-slack-text {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 14px 16px;
    font-size: 13px;
    color: var(--text);
    line-height: 1.7;
    white-space: pre-wrap;
    font-family: var(--font);
  }
  .dp-copy-btn {
    position: absolute;
    top: 10px;
    right: 10px;
    background: var(--orange);
    color: #fff;
    border: none;
    border-radius: 7px;
    padding: 5px 12px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: opacity .15s;
  }
  .dp-copy-btn:hover { opacity: .85; }

  /* ── demo flow ── */
  .dp-flow-text {
    font-size: 14px;
    color: var(--text);
    line-height: 1.75;
    padding: 12px 14px;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 10px;
  }

  /* ── error ── */
  .dp-error {
    max-width: 720px;
    margin: 20px auto 0;
    padding: 0 24px;
  }
  .dp-error-box {
    background: #f43f5e12;
    border: 1px solid #f43f5e33;
    border-radius: 10px;
    padding: 14px 18px;
    color: #f43f5e;
    font-size: 14px;
  }
`;

/* ─── helpers ──────────────────────────────────────────────────────────────── */
function Section({ emoji, title, children }) {
  return (
    <div className="dp-card">
      <div className="dp-card-header">
        <span className="dp-card-emoji">{emoji}</span>
        <span className="dp-card-title">{title}</span>
      </div>
      <div className="dp-card-body">{children}</div>
    </div>
  );
}

function ObjItem({ objection, response }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="dp-obj-item">
      <div className="dp-obj-q" onClick={() => setOpen(o => !o)}>
        <span>"{objection}"</span>
        <span className="dp-obj-chevron">{open ? "▲" : "▼"}</span>
      </div>
      {open && <div className="dp-obj-a">{response}</div>}
    </div>
  );
}

/* ─── main component ────────────────────────────────────────────────────────── */
export default function DemoPrep() {
  const [account, setAccount]   = useState("");
  const [loading, setLoading]   = useState(false);
  const [result, setResult]     = useState(null);
  const [sources, setSources]   = useState(null);
  const [error, setError]       = useState("");
  const [copied, setCopied]     = useState(false);
  const [loadStep, setLoadStep] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const inputRef = useRef(null);
  const { entries: historyEntries, saveEntry, deleteEntry, relativeTime } = useHistory("demo-prep");

  const STEPS = [
    "Checking Attive KB…",
    "Querying Gong for recent calls…",
    "Synthesising presales narrative…",
  ];

  async function handleGenerate(e) {
    e?.preventDefault();
    if (!account.trim() || loading) return;
    setLoading(true);
    setResult(null);
    setSources(null);
    setError("");
    setLoadStep(0);

    // Animate through steps
    const t1 = setTimeout(() => setLoadStep(1), 1400);
    const t2 = setTimeout(() => setLoadStep(2), 3200);

    try {
      const res = await fetch("/api/demo-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountName: account.trim() }),
      });
      clearTimeout(t1); clearTimeout(t2);
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Something went wrong. Try again.");
      } else {
        setResult(json.data);
        setSources(json.sources);
        logAnalytics("DemoPrep", getUserName(), account.trim());
        saveEntry(
          { accountName: account.trim() },
          { data: json.data, sources: json.sources },
          account.trim()
        );
      }
    } catch (err) {
      clearTimeout(t1); clearTimeout(t2);
      setError(err.message || "Network error.");
    } finally {
      setLoading(false);
    }
  }

  function copySlack() {
    if (!result?.slackMessage) return;
    navigator.clipboard.writeText(result.slackMessage).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const d = result || {};
  const snap = d.accountSnapshot || {};
  const disc = d.discoveryNotes || {};
  const strat = d.demoStrategy || {};
  const narr = d.narrative || {};
  const objs = d.objections || [];

  return (
    <div className="dp-wrap">
      <style>{CSS}</style>
      <AppNav appId="demo-prep" />

      {/* ── Search ── */}
      <div className="dp-hero">
        <div className="dp-eyebrow">Demo Prep Intelligence</div>
        <form className="dp-search-row" onSubmit={handleGenerate}>
          <input
            ref={inputRef}
            className="dp-input"
            placeholder="Enter account name…"
            value={account}
            onChange={e => setAccount(e.target.value)}
            disabled={loading}
            autoFocus
          />
          <button className="dp-btn" type="submit" disabled={loading || !account.trim()}>
            {loading ? "Generating…" : "Generate Brief"}
          </button>
          <button
            type="button"
            onClick={() => setShowHistory(h => !h)}
            style={{
              padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600,
              border: showHistory ? "1px solid rgba(217,79,10,0.3)" : "1px solid #E5E1D8",
              background: showHistory ? "rgba(217,79,10,0.08)" : "#fff",
              color: showHistory ? "#D94F0A" : "#9C978D",
              cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
            }}
          >🕐 {historyEntries.length > 0 ? historyEntries.length : ""}</button>
        </form>
      </div>

      {/* ── Loading ── */}
      {loading && (
        <div className="dp-loading">
          <div className="dp-loading-label">
            <div className="dp-spin" />
            {STEPS[loadStep]}
          </div>
          <div className="dp-shimmer-block" />
          <div className="dp-shimmer-block" style={{ height: 80, opacity: .6 }} />
          <div className="dp-shimmer-block" style={{ height: 60, opacity: .4 }} />
        </div>
      )}

      {/* ── Error ── */}
      {error && !loading && (
        <div className="dp-error">
          <div className="dp-error-box">⚠️ {error}</div>
        </div>
      )}

      {/* ── Source badges ── */}
      {sources && !loading && (
        <div className="dp-sources">
          <span className={`dp-badge ${sources.attive ? "dp-badge-ok" : "dp-badge-miss"}`}>
            {sources.attive ? "✓" : "○"} Attive KB
          </span>
          {sources.attiveSynced && (
            <span className="dp-badge dp-badge-sync">⟳ Auto-synced to KB</span>
          )}
          <span className={`dp-badge ${sources.gong ? "dp-badge-ok" : "dp-badge-miss"}`}>
            {sources.gong ? "✓" : "○"} Gong
          </span>
        </div>
      )}

      {/* ── Results ── */}
      {result && !loading && (
        <div className="dp-results">

          {/* Account Snapshot */}
          <Section emoji="🏢" title="Account Snapshot">
            <div className="dp-snapshot-grid">
              {snap.industry && (
                <div className="dp-snap-item">
                  <div className="dp-snap-label">Industry</div>
                  <div className="dp-snap-val">{snap.industry}</div>
                </div>
              )}
              {snap.companySize && (
                <div className="dp-snap-item">
                  <div className="dp-snap-label">Company Size</div>
                  <div className="dp-snap-val">{snap.companySize}</div>
                </div>
              )}
              {snap.hq && (
                <div className="dp-snap-item">
                  <div className="dp-snap-label">HQ</div>
                  <div className="dp-snap-val">{snap.hq}</div>
                </div>
              )}
              {snap.dealStage && (
                <div className="dp-snap-item">
                  <div className="dp-snap-label">Deal Stage</div>
                  <div className="dp-snap-val deal">{snap.dealStage}</div>
                </div>
              )}
              {snap.keyStakeholders?.length > 0 && (
                <div className="dp-snap-item dp-snap-full">
                  <div className="dp-snap-label">Key Stakeholders</div>
                  <div className="dp-snap-tags">
                    {snap.keyStakeholders.map((s, i) => (
                      <span key={i} className="dp-tag">👤 {s}</span>
                    ))}
                  </div>
                </div>
              )}
              {snap.recentActivity && (
                <div className="dp-snap-item dp-snap-full">
                  <div className="dp-snap-label">Recent Activity</div>
                  <div className="dp-snap-val">{snap.recentActivity}</div>
                </div>
              )}
            </div>
          </Section>

          {/* Discovery Notes */}
          <Section emoji="🔍" title="Discovery Notes">
            <div className="dp-disc-grid">
              {disc.corePainPoint && (
                <div className="dp-disc-row">
                  <div className="dp-disc-label">Core Pain Point</div>
                  <div className="dp-disc-val">{disc.corePainPoint}</div>
                </div>
              )}
              {disc.triggerEvent && (
                <div className="dp-disc-row">
                  <div className="dp-disc-label">What Triggered This Eval</div>
                  <div className="dp-disc-val">{disc.triggerEvent}</div>
                </div>
              )}
              {disc.currentStack?.length > 0 && (
                <div className="dp-disc-row">
                  <div className="dp-disc-label">Current Stack</div>
                  <div className="dp-snap-tags" style={{ marginTop: 4 }}>
                    {disc.currentStack.map((t, i) => (
                      <span key={i} className="dp-tag">🔧 {t}</span>
                    ))}
                  </div>
                </div>
              )}
              {disc.useCasePriority && (
                <div className="dp-disc-row">
                  <div className="dp-disc-label">Use Case Priority</div>
                  <span className="dp-disc-badge">{disc.useCasePriority}</span>
                </div>
              )}
              {disc.discoveryGaps?.length > 0 && (
                <div className="dp-disc-row">
                  <div className="dp-disc-label">Open Discovery Gaps</div>
                  <ul className="dp-gaps-list" style={{ marginTop: 6 }}>
                    {disc.discoveryGaps.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Section>

          {/* Demo Strategy */}
          <Section emoji="🎯" title="Demo Strategy">
            <div className="dp-strategy-section">
              {strat.persona && (
                <div className="dp-strat-block">
                  <div className="dp-strat-block-label">Primary Persona</div>
                  <div className="dp-strat-block-val">{strat.persona}</div>
                </div>
              )}
              {strat.challenge && (
                <div className="dp-strat-block">
                  <div className="dp-strat-block-label">Their Challenge</div>
                  <div className="dp-strat-block-val">{strat.challenge}</div>
                </div>
              )}
              {strat.useCase && (
                <div className="dp-strat-block">
                  <div className="dp-strat-block-label">Primary Use Case to Demo</div>
                  <div className="dp-strat-block-val">{strat.useCase}</div>
                </div>
              )}
              {strat.solution && (
                <div className="dp-strat-block">
                  <div className="dp-strat-block-label">How Testsigma Solves It</div>
                  <div className="dp-strat-block-val">{strat.solution}</div>
                </div>
              )}
              {strat.featuresToSpotlight?.length > 0 && (
                <div>
                  <div className="dp-strat-block-label" style={{ marginBottom: 8 }}>Features to Spotlight</div>
                  <div className="dp-features-list">
                    {strat.featuresToSpotlight.map((f, i) => (
                      <div key={i} className="dp-feature-item">
                        <div className="dp-feature-name">⚡ {f.feature}</div>
                        <div className="dp-feature-reason">{f.reason}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {strat.demoFlow && (
                <div>
                  <div className="dp-strat-block-label" style={{ marginBottom: 8 }}>Demo Flow</div>
                  <div className="dp-flow-text">{strat.demoFlow}</div>
                </div>
              )}
            </div>
          </Section>

          {/* Narrative */}
          <Section emoji="📖" title="Narrative">
            <div className="dp-narrative-section">
              {narr.openingHook && (
                <div className="dp-narr-block">
                  <div className="dp-narr-label">Opening Hook</div>
                  <div className="dp-narr-val">"{narr.openingHook}"</div>
                </div>
              )}
              {narr.coreNarrative && (
                <div className="dp-narr-block">
                  <div className="dp-narr-label">Core Narrative (3-Act)</div>
                  <div className="dp-narr-val">{narr.coreNarrative}</div>
                </div>
              )}
              {narr.closingMove && (
                <div className="dp-narr-block">
                  <div className="dp-narr-label">Closing Move</div>
                  <div className="dp-narr-val">{narr.closingMove}</div>
                </div>
              )}
              {narr.competitiveAlert && (
                <div className="dp-narr-block dp-competitive-block">
                  <div className="dp-narr-label">⚔️ Competitive Alert</div>
                  <div className="dp-narr-val">{narr.competitiveAlert}</div>
                </div>
              )}
            </div>
          </Section>

          {/* Objections */}
          {objs.length > 0 && (
            <Section emoji="🛡️" title="Objection Handling">
              <div className="dp-objections-list">
                {objs.map((o, i) => (
                  <ObjItem key={i} objection={o.objection} response={o.response} />
                ))}
              </div>
            </Section>
          )}

          {/* Slack Message */}
          {d.slackMessage && (
            <Section emoji="💬" title="Slack Message — Copy &amp; Paste">
              <div className="dp-slack-wrap">
                <div className="dp-slack-text">{d.slackMessage}</div>
                <button className="dp-copy-btn" onClick={copySlack}>
                  {copied ? "Copied ✓" : "Copy"}
                </button>
              </div>
            </Section>
          )}

        </div>
      )}

      {/* ── History panel ── */}
      {showHistory && (
        <div style={{
          position: "fixed", top: 0, right: 0, bottom: 0, width: 340,
          background: "#fff", borderLeft: "1px solid #E5E1D8",
          boxShadow: "-4px 0 24px rgba(0,0,0,0.08)", zIndex: 100,
          display: "flex", flexDirection: "column",
          fontFamily: "'Inter', sans-serif",
        }}>
          <div style={{
            padding: "16px 20px", borderBottom: "1px solid #E5E1D8",
            display: "flex", alignItems: "center", justifyContent: "space-between",
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#1A1916" }}>
              🕐 History ({historyEntries.length})
            </div>
            <button onClick={() => setShowHistory(false)} style={{
              background: "none", border: "none", fontSize: 18, color: "#9C978D",
              cursor: "pointer", padding: "2px 6px", lineHeight: 1,
            }}>×</button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "8px 0" }}>
            {historyEntries.length === 0 && (
              <div style={{ padding: "32px 20px", textAlign: "center", color: "#9C978D", fontSize: 13 }}>
                No history yet.
              </div>
            )}
            {historyEntries.map(entry => (
              <div key={entry.id} style={{
                padding: "12px 20px", borderBottom: "1px solid #F0EDE8",
                cursor: "pointer", transition: "background .1s",
              }}
                onMouseEnter={e => e.currentTarget.style.background = "#F5F2EE"}
                onMouseLeave={e => e.currentTarget.style.background = "transparent"}
              >
                <div style={{ fontSize: 12.5, fontWeight: 600, color: "#1A1916", marginBottom: 4 }}>
                  {entry.label}
                </div>
                <div style={{ fontSize: 11, color: "#9C978D", marginBottom: 8 }}>
                  {relativeTime(entry.ts)}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={() => {
                    setResult(entry.output.data);
                    setSources(entry.output.sources);
                    setAccount(entry.input.accountName);
                    setError("");
                    setShowHistory(false);
                  }} style={{
                    padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                    border: "1px solid #E5E1D8", background: "#fff", color: "#5A5650",
                    cursor: "pointer", fontFamily: "inherit",
                  }}>Load</button>
                  <button onClick={() => {
                    setAccount(entry.input.accountName);
                    setShowHistory(false);
                    setTimeout(() => { handleGenerate({ preventDefault: () => {} }); }, 100);
                  }} style={{
                    padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                    border: "1px solid rgba(217,79,10,0.3)", background: "rgba(217,79,10,0.08)",
                    color: "#D94F0A", cursor: "pointer", fontFamily: "inherit",
                  }}>Re-run</button>
                  <button onClick={() => deleteEntry(entry.id)} title="Delete" style={{
                    padding: "4px 8px", borderRadius: 6, fontSize: 11,
                    border: "1px solid transparent", background: "none", color: "#C0BAB0",
                    cursor: "pointer", fontFamily: "inherit", marginLeft: "auto",
                  }}>🗑</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
