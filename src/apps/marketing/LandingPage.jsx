/**
 * Landing Page — Product, solution, event, and trial page copy.
 */

import { useState } from 'react';
import {
  C, SHARED_CSS, PERSONAS, PRODUCT_AREAS,
  BRAND_SYSTEM_PROMPT, PERSONA_PROMPTS,
  logAnalytics, streamGenerate, parseSections,
  FieldLabel, CopyButton, SectionCard, SimpleMarkdown,
} from './shared';

const SUB_TYPES = [
  { id: 'product',  label: 'Product Page' },
  { id: 'solution', label: 'Solution Page' },
  { id: 'event',    label: 'Event Registration' },
  { id: 'trial',    label: 'Free Trial / Signup' },
];

const LANDING_PROMPT = `You are writing landing page copy. Every section must be concise, scannable, and conversion-focused. Follow the Testsigma narrative sequence.

Return using these exact section headers:

## HERO SECTION
H1: [Under 10 words, bold, outcome-focused]
Subhead: [1-2 sentences expanding on the H1]
CTA button: [Action verb + specific outcome]
Social proof line: [e.g. "Trusted by 500+ engineering teams" or a specific metric]

## PROBLEM SECTION
Headline: [Name the pain]
Body: [2-3 short paragraphs describing the problem. Use the narrative sequence: world changed, new problem, old approach fails.]

## SOLUTION SECTION
Headline: [How Testsigma solves it]
Body: [2-3 paragraphs or bullet points. Feature-benefit pairs.]

## PROOF SECTION
Headline: [e.g. "See the results"]
[2-3 proof points: metrics, customer quotes, or case study snippets]

## CTA SECTION
Headline: [Final push]
Subhead: [1 sentence removing friction]
CTA button: [Same or variation of hero CTA]

## SEO META
Title: [Under 60 chars]
Meta description: [Under 155 chars]
URL slug suggestion:`;

export default function LandingPage({ userName }) {
  const [subType, setSubType] = useState(null);
  const [persona, setPersona] = useState('all');
  const [productFocus, setProductFocus] = useState('platform');
  const [pageGoal, setPageGoal] = useState('');
  const [ctaGoal, setCtaGoal] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  async function generate() {
    if (!subType || !pageGoal.trim() || loading) return;
    setLoading(true); setOutput(''); setError('');

    const focusItem = PRODUCT_AREAS.find(p => p.id === productFocus);
    const system = `${BRAND_SYSTEM_PROMPT}\n\n## Content type: Landing Page\nPage type: ${subType}.\n${LANDING_PROMPT}\n\n${PERSONA_PROMPTS[persona] || ''}${productFocus !== 'platform' ? `\nProduct focus: ${focusItem?.label}.` : ''}`;

    let userMessage = `Page goal: ${pageGoal}`;
    if (ctaGoal.trim()) userMessage += `\nCTA goal: ${ctaGoal}`;
    if (additionalInstructions.trim()) userMessage += `\n\nAdditional instructions: ${additionalInstructions}`;

    await streamGenerate({
      system, userMessage,
      onDelta: acc => setOutput(acc),
      onDone: () => { setLoading(false); logAnalytics('MarketingOS-Landing', userName, pageGoal.slice(0, 80)); },
      onError: msg => { setError(msg); setLoading(false); },
    });
  }

  const sections = parseSections(output);
  const canGenerate = !!(subType && pageGoal.trim() && !loading);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 53px)', overflow: 'hidden' }}>
      <style>{SHARED_CSS}</style>
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0, fontFamily: C.sans }}>
        <div style={{ width: 380, borderRight: `1.5px solid ${C.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: C.white }}>
          <div style={{ flex: 1, overflow: 'auto', padding: '18px 20px' }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 2 }}>Landing Page</div>
            <div style={{ fontSize: 12, color: C.text3, marginBottom: 18 }}>Conversion-focused page copy</div>

            <FieldLabel>Page type</FieldLabel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {SUB_TYPES.map(t => (
                <button key={t.id} className={`mos-chip${subType === t.id ? ' mos-active' : ''}`}
                  onClick={() => { setSubType(t.id); setOutput(''); setError(''); }}>{t.label}</button>
              ))}
            </div>

            {subType && (
              <>
                <FieldLabel>Page goal / what this page is about</FieldLabel>
                <textarea className="mos-textarea" rows={2} placeholder="e.g. Drive free trial signups for quality intelligence platform"
                  value={pageGoal} onChange={e => setPageGoal(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Target persona</FieldLabel>
                <select className="mos-select" value={persona} onChange={e => setPersona(e.target.value)} style={{ marginBottom: 14 }}>
                  {PERSONAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>

                <FieldLabel>Product focus</FieldLabel>
                <select className="mos-select" value={productFocus} onChange={e => setProductFocus(e.target.value)} style={{ marginBottom: 14 }}>
                  {PRODUCT_AREAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>

                <FieldLabel>CTA goal</FieldLabel>
                <input className="mos-input" placeholder="e.g. Start free trial, Book a demo, Register now"
                  value={ctaGoal} onChange={e => setCtaGoal(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Additional instructions (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={2} value={additionalInstructions}
                  onChange={e => setAdditionalInstructions(e.target.value)} style={{ marginBottom: 14 }} />
              </>
            )}
          </div>
          <div style={{ padding: '12px 20px', borderTop: `1.5px solid ${C.border}`, background: C.white }}>
            <button className={`mos-gen-btn ${canGenerate ? 'mos-ready' : 'mos-disabled'}`} onClick={generate} disabled={!canGenerate}>
              {loading ? <><div className="mos-spin" /> Generating...</> : 'Generate landing page copy'}
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '24px 28px', background: C.bg }}>
          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#DC2626' }}>{error}</div>}
          {loading && !output && <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.text2, fontSize: 13, padding: '40px 0' }}><div className="mos-spin" />Generating page copy...</div>}
          {output && Object.entries(sections).map(([title, content]) => (
            <SectionCard key={title} title={title} accent={title.includes('HERO') || title.includes('CTA')} action={<CopyButton text={content} />}>
              <SimpleMarkdown text={content} />
            </SectionCard>
          ))}
          {!output && !loading && !error && <div style={{ textAlign: 'center', color: C.text3, padding: 80, fontSize: 14 }}>Select a page type and describe your goal.</div>}
        </div>
      </div>
    </div>
  );
}
