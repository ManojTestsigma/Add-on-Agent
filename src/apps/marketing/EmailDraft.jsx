/**
 * Email Draft — Nurture, announcement, newsletter, and sequence emails.
 */

import { useState } from 'react';
import {
  C, SHARED_CSS, FUNNEL_STAGES,
  BRAND_SYSTEM_PROMPT, PERSONA_PROMPTS,
  logAnalytics, streamGenerate, parseSections,
  FieldLabel, CopyButton, SectionCard, SimpleMarkdown,
} from './shared';

const SUB_TYPES = [
  { id: 'nurture',      label: 'Nurture Email' },
  { id: 'announcement', label: 'Product Announcement' },
  { id: 'newsletter',   label: 'Newsletter' },
  { id: 'sequence',     label: 'Email Sequence (3-5)' },
];

const TYPE_PROMPTS = {
  nurture: `Format: Single nurture email. Direct, helpful, outcome-focused.
Subject line under 50 chars, no clickbait. Preview text under 90 chars. 3-4 sentence body. One CTA.

Return using these headers:
## SUBJECT LINE OPTIONS
[3 options: Curiosity / Benefit / Urgency]

## PREVIEW TEXT
[Under 90 characters]

## EMAIL BODY
[Full email copy]

## CTA
[Button text: action verb + specific outcome]`,

  announcement: `Format: Product announcement email. Clear, action-oriented, specific.
Lead with the problem this solves, not the feature name. Show before/after. Keep practical.

Return using these headers:
## SUBJECT LINE OPTIONS
[3 options]

## PREVIEW TEXT

## EMAIL BODY
[Opening: the problem. What's new. What it means for the reader. CTA.]

## CTA`,

  newsletter: `Format: Newsletter email. Mix of insights, product updates, and content links.
Start with the reader's situation or a sharp insight. No "We are excited to share."

Return using these headers:
## SUBJECT LINE OPTIONS
[3 options]

## PREVIEW TEXT

## EMAIL BODY
[Opening insight, 2-3 content sections, CTA]

## CTA`,

  sequence: `Format: Email sequence (3-5 emails). Include timing, branching logic, and exit conditions.

Return using these headers:
## SEQUENCE OVERVIEW
[Goal, audience, trigger, exit conditions, total duration]

## EMAIL 1: [SUBJECT]
Timing: [e.g. Day 0, immediately after trigger]
Subject:
Preview text:
Body:
CTA:

## EMAIL 2: [SUBJECT]
Timing:
Subject:
Preview text:
Body:
CTA:

## EMAIL 3: [SUBJECT]
Timing:
Subject:
Preview text:
Body:
CTA:

[Continue for 4-5 if appropriate]

## BRANCHING LOGIC
[If opened email 1 but not clicked, send X. If clicked, skip to Y.]`,
};

export default function EmailDraft({ userName }) {
  const [subType, setSubType] = useState(null);
  const [persona, setPersona] = useState('all');
  const [funnel, setFunnel] = useState('consideration');
  const [tone] = useState('default');
  const [topic, setTopic] = useState('');
  const [ctaGoal, setCtaGoal] = useState('');
  const [sourceContent, setSourceContent] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  async function generate() {
    if (!subType || !topic.trim() || loading) return;
    setLoading(true); setOutput(''); setError('');

    const system = `${BRAND_SYSTEM_PROMPT}\n\n## Content type: Email\n${TYPE_PROMPTS[subType] || ''}\n\n${PERSONA_PROMPTS[persona] || ''}${tone !== 'default' ? `\nTone: ${tone}.` : ''}`;

    let userMessage = `Topic / purpose: ${topic}`;
    if (ctaGoal.trim()) userMessage += `\nCTA goal: ${ctaGoal}`;
    if (sourceContent.trim()) userMessage += `\n\nSource content:\n${sourceContent}`;
    if (additionalInstructions.trim()) userMessage += `\n\nAdditional instructions: ${additionalInstructions}`;

    await streamGenerate({
      system, userMessage,
      onDelta: acc => setOutput(acc),
      onDone: () => { setLoading(false); logAnalytics('MarketingOS-Email', userName, topic.slice(0, 80)); },
      onError: msg => { setError(msg); setLoading(false); },
    });
  }

  const sections = parseSections(output);
  const canGenerate = !!(subType && topic.trim() && !loading);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 53px)', overflow: 'hidden' }}>
      <style>{SHARED_CSS}</style>
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0, fontFamily: C.sans }}>
        <div style={{ width: 380, borderRight: `1.5px solid ${C.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: C.white }}>
          <div style={{ flex: 1, overflow: 'auto', padding: '18px 20px' }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 2 }}>Email Draft</div>
            <div style={{ fontSize: 12, color: C.text3, marginBottom: 18 }}>Nurture, announce, newsletter, and sequences</div>

            <FieldLabel>Email type</FieldLabel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {SUB_TYPES.map(t => (
                <button key={t.id} className={`mos-chip${subType === t.id ? ' mos-active' : ''}`}
                  onClick={() => { setSubType(t.id); setOutput(''); setError(''); }}>{t.label}</button>
              ))}
            </div>

            {subType && (
              <>
                <FieldLabel>Topic / purpose</FieldLabel>
                <input className="mos-input" placeholder="e.g. Invite to upcoming webinar on release confidence"
                  value={topic} onChange={e => setTopic(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Target persona</FieldLabel>
                <select className="mos-select" value={persona} onChange={e => setPersona(e.target.value)} style={{ marginBottom: 14 }}>
                  {['all','cto','vp-eng','dir-eng','head-qa','eng-mgr','sdet'].map(id => <option key={id} value={id}>{id === 'all' ? 'All Personas' : id}</option>)}
                </select>

                <FieldLabel>Funnel stage</FieldLabel>
                <select className="mos-select" value={funnel} onChange={e => setFunnel(e.target.value)} style={{ marginBottom: 14 }}>
                  {FUNNEL_STAGES.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>

                <FieldLabel>CTA goal</FieldLabel>
                <input className="mos-input" placeholder="e.g. Book a demo, Register for webinar, Start free trial"
                  value={ctaGoal} onChange={e => setCtaGoal(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Source content (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={3} placeholder="Paste content to reference: blog post, release notes, webinar details..."
                  value={sourceContent} onChange={e => setSourceContent(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Additional instructions (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={2} value={additionalInstructions}
                  onChange={e => setAdditionalInstructions(e.target.value)} style={{ marginBottom: 14 }} />
              </>
            )}
          </div>
          <div style={{ padding: '12px 20px', borderTop: `1.5px solid ${C.border}`, background: C.white }}>
            <button className={`mos-gen-btn ${canGenerate ? 'mos-ready' : 'mos-disabled'}`} onClick={generate} disabled={!canGenerate}>
              {loading ? <><div className="mos-spin" /> Generating...</> : 'Generate email'}
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '24px 28px', background: C.bg }}>
          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#DC2626' }}>{error}</div>}
          {loading && !output && <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.text2, fontSize: 13, padding: '40px 0' }}><div className="mos-spin" />Generating...</div>}
          {output && Object.entries(sections).map(([title, content]) => (
            <SectionCard key={title} title={title} accent={title.includes('SUBJECT') || title.includes('EMAIL')} action={<CopyButton text={content} />}>
              <SimpleMarkdown text={content} />
            </SectionCard>
          ))}
          {!output && !loading && !error && <div style={{ textAlign: 'center', color: C.text3, padding: 80, fontSize: 14 }}>Select an email type and enter a topic.</div>}
        </div>
      </div>
    </div>
  );
}
