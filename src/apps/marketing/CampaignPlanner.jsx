/**
 * Campaign Planner — Full campaign brief with calendar, metrics, and asset list.
 */

import { useState } from 'react';
import {
  C, SHARED_CSS, PERSONAS, PRODUCT_AREAS,
  BRAND_SYSTEM_PROMPT, PERSONA_PROMPTS,
  logAnalytics, streamGenerate, parseSections,
  FieldLabel, CopyButton, SectionCard, SimpleMarkdown,
} from './shared';

const SUB_TYPES = [
  { id: 'product-launch', label: 'Product Launch' },
  { id: 'demand-gen',     label: 'Demand Gen' },
  { id: 'event',          label: 'Event / Conference' },
  { id: 'awareness',      label: 'Awareness' },
];

const CAMPAIGN_PROMPT = `You are generating a structured, actionable marketing campaign brief. Include all sections below. Use tables for calendars and asset lists. Convert any relative dates to absolute dates.

Return using these exact section headers:

## CAMPAIGN OVERVIEW
[Campaign name, goal type (Awareness/Pipeline/Signups/Event registration), primary metric with target number, secondary metrics, timeframe]

## TARGET AUDIENCE
[Primary persona with pain point, secondary personas, company size, industry, trigger for action]

## CORE MESSAGE
[One-sentence campaign message, 3 message pillars, 2-3 proof points]

## CHANNEL STRATEGY
| Channel | Role | Content Type | Cadence | Owner |
[Table with recommended channels]

## CONTENT CALENDAR
| Week | Date | Channel | Content | Status |
[Week-by-week table]

## ASSETS NEEDED
| Asset | Format | Owner | Deadline | Status |
[Table of deliverables]

## SUCCESS METRICS
| Metric | Target | Tracking Source |
[Table]

## RISKS AND DEPENDENCIES
[Bullet list of risks, blockers, and dependencies]

## BUDGET ALLOCATION
| Category | Estimated Spend | Notes |
[Table, if budget was provided]`;

export default function CampaignPlanner({ userName }) {
  const [subType, setSubType] = useState(null);
  const [persona, setPersona] = useState('all');
  const [productFocus, setProductFocus] = useState('platform');
  const [campaignGoal, setCampaignGoal] = useState('');
  const [timeline, setTimeline] = useState('');
  const [budget, setBudget] = useState('');
  const [channels, setChannels] = useState('');
  const [existingAssets, setExistingAssets] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  async function generate() {
    if (!subType || !campaignGoal.trim() || loading) return;
    setLoading(true); setOutput(''); setError('');

    const system = `${BRAND_SYSTEM_PROMPT}\n\n## Content type: Campaign Brief\nCampaign type: ${subType}.\n${CAMPAIGN_PROMPT}\n\n${PERSONA_PROMPTS[persona] || ''}`;

    let userMessage = `Campaign goal: ${campaignGoal}`;
    userMessage += `\nCampaign type: ${subType}`;
    if (timeline.trim()) userMessage += `\nTimeline: ${timeline}`;
    if (budget.trim()) userMessage += `\nBudget: ${budget}`;
    if (channels.trim()) userMessage += `\nChannels to include: ${channels}`;
    if (existingAssets.trim()) userMessage += `\nExisting assets to leverage: ${existingAssets}`;
    if (additionalInstructions.trim()) userMessage += `\n\nAdditional instructions: ${additionalInstructions}`;

    await streamGenerate({
      system, userMessage,
      onDelta: acc => setOutput(acc),
      onDone: () => { setLoading(false); logAnalytics('MarketingOS-Campaign', userName, campaignGoal.slice(0, 80)); },
      onError: msg => { setError(msg); setLoading(false); },
    });
  }

  const sections = parseSections(output);
  const canGenerate = !!(subType && campaignGoal.trim() && !loading);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 53px)', overflow: 'hidden' }}>
      <style>{SHARED_CSS}</style>
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0, fontFamily: C.sans }}>
        <div style={{ width: 380, borderRight: `1.5px solid ${C.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: C.white }}>
          <div style={{ flex: 1, overflow: 'auto', padding: '18px 20px' }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 2 }}>Campaign Planner</div>
            <div style={{ fontSize: 12, color: C.text3, marginBottom: 18 }}>Full campaign brief with calendar and metrics</div>

            <FieldLabel>Campaign type</FieldLabel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {SUB_TYPES.map(t => (
                <button key={t.id} className={`mos-chip${subType === t.id ? ' mos-active' : ''}`}
                  onClick={() => { setSubType(t.id); setOutput(''); setError(''); }}>{t.label}</button>
              ))}
            </div>

            {subType && (
              <>
                <FieldLabel>Campaign goal</FieldLabel>
                <textarea className="mos-textarea" rows={2} placeholder="e.g. Drive 500 demo requests for the quality intelligence platform launch"
                  value={campaignGoal} onChange={e => setCampaignGoal(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Target persona</FieldLabel>
                <select className="mos-select" value={persona} onChange={e => setPersona(e.target.value)} style={{ marginBottom: 14 }}>
                  {PERSONAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>

                <FieldLabel>Product focus</FieldLabel>
                <select className="mos-select" value={productFocus} onChange={e => setProductFocus(e.target.value)} style={{ marginBottom: 14 }}>
                  {PRODUCT_AREAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>

                <FieldLabel>Timeline</FieldLabel>
                <input className="mos-input" placeholder="e.g. May 15 to June 15, 2026"
                  value={timeline} onChange={e => setTimeline(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Budget (optional)</FieldLabel>
                <input className="mos-input" placeholder="e.g. $10,000 total, $5K paid social, $3K content"
                  value={budget} onChange={e => setBudget(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Channels to include (optional)</FieldLabel>
                <input className="mos-input" placeholder="e.g. Blog, LinkedIn, Email, Google Ads, Webinar"
                  value={channels} onChange={e => setChannels(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Existing assets to leverage (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={2} placeholder="e.g. Blog post on release confidence, Eurostar deck, customer case study..."
                  value={existingAssets} onChange={e => setExistingAssets(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Additional instructions (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={2} value={additionalInstructions}
                  onChange={e => setAdditionalInstructions(e.target.value)} style={{ marginBottom: 14 }} />
              </>
            )}
          </div>
          <div style={{ padding: '12px 20px', borderTop: `1.5px solid ${C.border}`, background: C.white }}>
            <button className={`mos-gen-btn ${canGenerate ? 'mos-ready' : 'mos-disabled'}`} onClick={generate} disabled={!canGenerate}>
              {loading ? <><div className="mos-spin" /> Generating...</> : 'Generate campaign brief'}
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '24px 28px', background: C.bg }}>
          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#DC2626' }}>{error}</div>}
          {loading && !output && <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.text2, fontSize: 13, padding: '40px 0' }}><div className="mos-spin" />Building campaign brief...</div>}
          {output && Object.entries(sections).map(([title, content]) => (
            <SectionCard key={title} title={title} accent={title.includes('OVERVIEW') || title.includes('MESSAGE') || title.includes('CALENDAR')} action={<CopyButton text={content} />}>
              <SimpleMarkdown text={content} />
            </SectionCard>
          ))}
          {!output && !loading && !error && <div style={{ textAlign: 'center', color: C.text3, padding: 80, fontSize: 14 }}>Select a campaign type and describe your goal.</div>}
        </div>
      </div>
    </div>
  );
}
