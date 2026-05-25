/**
 * Case Study — From interview notes, Gong calls, or HubSpot deals.
 */

import { useState } from 'react';
import {
  C, SHARED_CSS, PRODUCT_AREAS,
  BRAND_SYSTEM_PROMPT,
  logAnalytics, streamGenerate, parseSections,
  FieldLabel, CopyButton, SectionCard, SimpleMarkdown,
} from './shared';

const SUB_TYPES = [
  { id: 'from-notes',    label: 'From Interview Notes' },
  { id: 'from-gong',     label: 'From Gong Calls' },
  { id: 'from-deal',     label: 'From HubSpot Deal' },
];

const CASE_STUDY_PROMPT = `You are writing a customer case study for Testsigma. Follow the challenge-solution-results structure. Use specific metrics wherever possible. If exact metrics are not provided, indicate [METRIC NEEDED] as a placeholder.

NEVER name other vendors the customer used previously unless the user explicitly provides that context. Use category language instead (e.g., "their previous test automation tool").

Return using these exact section headers:

## HEADLINE
[Outcome-focused, under 15 words. Lead with the result, not the company name.]

## SNAPSHOT
Company: [name]
Industry: [industry]
Team size: [if known]
Key metric: [the single most impressive result]

## CHALLENGE
[2-3 paragraphs. What problem did this customer face? What was the business impact? Use the narrative sequence: their world changed, testing became distributed, they lacked visibility.]

## SOLUTION
[2-3 paragraphs. How did they implement Testsigma? Which parts of the platform did they use? What was the experience like?]

## RESULTS
[Bullet list of specific outcomes. Metrics, time saved, coverage improved, confidence gained. Use numbers.]

## CUSTOMER QUOTE
[A pull quote from the customer. If no real quote was provided, write [QUOTE NEEDED] with a suggested prompt for the customer interview.]

## CTA
[Call to action for readers: demo, trial, or contact.]`;

export default function CaseStudy({ userName }) {
  const [subType, setSubType] = useState(null);
  const [productFocus, setProductFocus] = useState('platform');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [sourceContent, setSourceContent] = useState('');
  const [keyMetrics, setKeyMetrics] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  async function generate() {
    if (!subType || !sourceContent.trim() || loading) return;
    setLoading(true); setOutput(''); setError('');

    const focusItem = PRODUCT_AREAS.find(p => p.id === productFocus);
    const system = `${BRAND_SYSTEM_PROMPT}\n\n## Content type: Case Study\nSource type: ${subType}.\n${CASE_STUDY_PROMPT}${productFocus !== 'platform' ? `\nProduct focus: ${focusItem?.label}.` : ''}`;

    let userMessage = `Source type: ${subType}`;
    if (companyName.trim()) userMessage += `\nCompany name: ${companyName}`;
    if (industry.trim()) userMessage += `\nIndustry: ${industry}`;
    userMessage += `\n\nSource material:\n${sourceContent}`;
    if (keyMetrics.trim()) userMessage += `\n\nKey metrics to highlight: ${keyMetrics}`;
    if (additionalInstructions.trim()) userMessage += `\n\nAdditional instructions: ${additionalInstructions}`;

    await streamGenerate({
      system, userMessage,
      onDelta: acc => setOutput(acc),
      onDone: () => { setLoading(false); logAnalytics('MarketingOS-CaseStudy', userName, companyName || subType); },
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
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 2 }}>Case Study</div>
            <div style={{ fontSize: 12, color: C.text3, marginBottom: 18 }}>Customer stories from real data</div>

            <FieldLabel>Source type</FieldLabel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {SUB_TYPES.map(t => (
                <button key={t.id} className={`mos-chip${subType === t.id ? ' mos-active' : ''}`}
                  onClick={() => { setSubType(t.id); setOutput(''); setError(''); }}>{t.label}</button>
              ))}
            </div>

            {subType && (
              <>
                <FieldLabel>Company name</FieldLabel>
                <input className="mos-input" placeholder="e.g. Acme Corp"
                  value={companyName} onChange={e => setCompanyName(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Industry</FieldLabel>
                <input className="mos-input" placeholder="e.g. SaaS, Fintech, Healthcare"
                  value={industry} onChange={e => setIndustry(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Product focus</FieldLabel>
                <select className="mos-select" value={productFocus} onChange={e => setProductFocus(e.target.value)} style={{ marginBottom: 14 }}>
                  {PRODUCT_AREAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>

                <FieldLabel>{subType === 'from-notes' ? 'Interview notes' : subType === 'from-gong' ? 'Gong call summary / transcript' : 'Deal details and context'}</FieldLabel>
                <textarea className="mos-textarea" rows={8} placeholder="Paste the raw material here..."
                  value={sourceContent} onChange={e => setSourceContent(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Key metrics to highlight (optional)</FieldLabel>
                <input className="mos-input" placeholder="e.g. 40% faster releases, 85% coverage, 3x fewer regressions"
                  value={keyMetrics} onChange={e => setKeyMetrics(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Additional instructions (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={2} value={additionalInstructions}
                  onChange={e => setAdditionalInstructions(e.target.value)} style={{ marginBottom: 14 }} />
              </>
            )}
          </div>
          <div style={{ padding: '12px 20px', borderTop: `1.5px solid ${C.border}`, background: C.white }}>
            <button className={`mos-gen-btn ${canGenerate ? 'mos-ready' : 'mos-disabled'}`} onClick={generate} disabled={!canGenerate}>
              {loading ? <><div className="mos-spin" /> Generating...</> : 'Generate case study'}
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '24px 28px', background: C.bg }}>
          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#DC2626' }}>{error}</div>}
          {loading && !output && <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.text2, fontSize: 13, padding: '40px 0' }}><div className="mos-spin" />Building case study...</div>}
          {output && Object.entries(sections).map(([title, content]) => (
            <SectionCard key={title} title={title} accent={title.includes('HEADLINE') || title.includes('RESULTS')} action={<CopyButton text={content} />}>
              <SimpleMarkdown text={content} />
            </SectionCard>
          ))}
          {!output && !loading && !error && <div style={{ textAlign: 'center', color: C.text3, padding: 80, fontSize: 14 }}>Select a source type and paste your material.</div>}
        </div>
      </div>
    </div>
  );
}
