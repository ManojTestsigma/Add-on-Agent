/**
 * Content Repurpose — One asset in, 8+ formats out across all channels.
 */

import { useState } from 'react';
import {
  C, SHARED_CSS, PERSONAS,
  BRAND_SYSTEM_PROMPT, PERSONA_PROMPTS,
  logAnalytics, streamGenerate, parseSections,
  FieldLabel, CopyButton, SectionCard,
} from './shared';

const SUB_TYPES = [
  { id: 'from-blog',      label: 'From Blog Post' },
  { id: 'from-webinar',   label: 'From Webinar / Talk' },
  { id: 'from-interview', label: 'From Customer Interview' },
  { id: 'from-report',    label: 'From Report / Data' },
];

const REPURPOSE_PROMPT = `You are a content repurposing engine. Take the source material and generate ALL of these formats. Each must be standalone, on-brand, and tailored to its channel.

Return using these exact section headers:

## KEY TAKEAWAYS
[3-5 one-sentence takeaways extracted from the source. Each must be specific and standalone.]

## LINKEDIN POST (LONG)
[150-250 words. Hook first line. Short paragraphs. End with question or CTA. No hashtags.]

## LINKEDIN POST (SHORT)
[50-80 words. Single sharp insight. End with provocation.]

## X THREAD (3-5 POSTS)
[Numbered posts. Post 1: hook. Posts 2-4: one insight each, under 280 chars. Final: CTA.]

## X SINGLE POST
[Under 280 characters. Most provocative takeaway.]

## EMAIL SNIPPET
Subject line:
Preview text:
Body: [3-4 sentences: insight, why it matters, CTA]

## INTERNAL SLACK UPDATE
[2-3 sentences: what was published, why it matters, share suggestion.]

## PULL QUOTE
[1-2 sentences. Quotable, standalone. For website or presentations.]

## SLIDE COPY
Headline: [Under 10 words]
Bullets:
- [Under 15 words]
- [Under 15 words]
- [Under 15 words]`;

export default function ContentRepurpose({ userName }) {
  const [subType, setSubType] = useState(null);
  const [persona, setPersona] = useState('all');
  const [sourceContent, setSourceContent] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  async function generate() {
    if (!subType || !sourceContent.trim() || loading) return;
    setLoading(true); setOutput(''); setError('');

    const system = `${BRAND_SYSTEM_PROMPT}\n\n## Content type: Content Repurpose\nSource type: ${subType}.\n${REPURPOSE_PROMPT}\n\n${PERSONA_PROMPTS[persona] || ''}`;

    let userMessage = `Source material:\n${sourceContent}`;
    if (sourceUrl.trim()) userMessage += `\n\nSource URL: ${sourceUrl}`;
    if (additionalInstructions.trim()) userMessage += `\n\nAdditional instructions: ${additionalInstructions}`;

    await streamGenerate({
      system, userMessage,
      onDelta: acc => setOutput(acc),
      onDone: () => { setLoading(false); logAnalytics('MarketingOS-Repurpose', userName, subType); },
      onError: msg => { setError(msg); setLoading(false); },
    });
  }

  const sections = parseSections(output);
  const canGenerate = !!(subType && sourceContent.trim() && !loading);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 53px)', overflow: 'hidden' }}>
      <style>{SHARED_CSS}</style>
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0, fontFamily: C.sans }}>
        <div style={{ width: 380, borderRight: `1.5px solid ${C.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: C.white }}>
          <div style={{ flex: 1, overflow: 'auto', padding: '18px 20px' }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 2 }}>Content Repurpose</div>
            <div style={{ fontSize: 12, color: C.text3, marginBottom: 18 }}>One asset in, 8+ formats out</div>

            <FieldLabel>Source type</FieldLabel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {SUB_TYPES.map(t => (
                <button key={t.id} className={`mos-chip${subType === t.id ? ' mos-active' : ''}`}
                  onClick={() => { setSubType(t.id); setOutput(''); setError(''); }}>{t.label}</button>
              ))}
            </div>

            {subType && (
              <>
                <FieldLabel>Source content (paste here)</FieldLabel>
                <textarea className="mos-textarea" rows={8} placeholder="Paste the full blog post, transcript, interview notes, or report..."
                  value={sourceContent} onChange={e => setSourceContent(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Source URL (optional)</FieldLabel>
                <input className="mos-input" placeholder="https://" value={sourceUrl}
                  onChange={e => setSourceUrl(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Target persona</FieldLabel>
                <select className="mos-select" value={persona} onChange={e => setPersona(e.target.value)} style={{ marginBottom: 14 }}>
                  {PERSONAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>

                <FieldLabel>Additional instructions (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={2} placeholder="e.g. Focus on the release confidence angle, skip the Slack update..."
                  value={additionalInstructions} onChange={e => setAdditionalInstructions(e.target.value)} style={{ marginBottom: 14 }} />
              </>
            )}
          </div>
          <div style={{ padding: '12px 20px', borderTop: `1.5px solid ${C.border}`, background: C.white }}>
            <button className={`mos-gen-btn ${canGenerate ? 'mos-ready' : 'mos-disabled'}`} onClick={generate} disabled={!canGenerate}>
              {loading ? <><div className="mos-spin" /> Repurposing...</> : 'Repurpose content'}
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '24px 28px', background: C.bg }}>
          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#DC2626' }}>{error}</div>}
          {loading && !output && <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.text2, fontSize: 13, padding: '40px 0' }}><div className="mos-spin" />Repurposing across 8 formats...</div>}
          {output && Object.entries(sections).map(([title, content]) => (
            <SectionCard key={title} title={title} accent={title.includes('LINKEDIN') || title.includes('EMAIL')} action={<CopyButton text={content} />}>
              <div style={{ fontSize: 13, color: C.text, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{content}</div>
            </SectionCard>
          ))}
          {!output && !loading && !error && <div style={{ textAlign: 'center', color: C.text3, padding: 80, fontSize: 14 }}>Select a source type and paste your content.</div>}
        </div>
      </div>
    </div>
  );
}
