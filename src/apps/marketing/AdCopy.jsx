/**
 * Ad Copy — LinkedIn Ads, Google Ads RSA, Meta Ads with character limits.
 */

import { useState } from 'react';
import {
  C, SHARED_CSS, PERSONAS, FUNNEL_STAGES,
  BRAND_SYSTEM_PROMPT, PERSONA_PROMPTS,
  logAnalytics, streamGenerate, parseSections,
  FieldLabel, CopyButton, SectionCard, SimpleMarkdown,
} from './shared';

const SUB_TYPES = [
  { id: 'linkedin-ad', label: 'LinkedIn Ad' },
  { id: 'google-rsa',  label: 'Google Ads RSA' },
  { id: 'meta-ad',     label: 'Meta Ad' },
];

const TYPE_PROMPTS = {
  'linkedin-ad': `Format: LinkedIn Sponsored Content ad.
Introductory text (max 600 characters): lead with pain point, not feature list.
3 headline options (max 70 characters each).
Description (max 100 characters).
CTA button recommendation.

Return:
## LINKEDIN AD
Introductory text:
[text]

Headline options:
1. [headline]
2. [headline]
3. [headline]

Description:
[text]

CTA button: [Learn More / Get a Demo / Download / Try Free]

## CONVERSION LOGIC
[Pain captured, narrative arc, why CTA fits funnel stage]`,

  'google-rsa': `Format: Google Responsive Search Ad.
10 headlines (max 30 characters each, label H1-H10). Headlines must work independently AND in combination.
4 descriptions (max 90 characters each, label D1-D4).

Return:
## GOOGLE ADS RSA
Headlines:
H1: [text]
H2: [text]
H3: [text]
H4: [text]
H5: [text]
H6: [text]
H7: [text]
H8: [text]
H9: [text]
H10: [text]

Descriptions:
D1: [text]
D2: [text]
D3: [text]
D4: [text]

## PIN RECOMMENDATIONS
[Which headlines to pin to positions 1 and 2, and why]

## KEYWORD ALIGNMENT
[How headlines map to search intent]`,

  'meta-ad': `Format: Meta (Facebook/Instagram) ad.
Primary text (max 125 characters for above-the-fold).
Headline (max 40 characters).
Description (max 30 characters).
Also provide a longer primary text option (max 250 characters) for expanded view.

Return:
## META AD
Primary text (short):
[text]

Primary text (expanded):
[text]

Headline:
[text]

Description:
[text]

CTA button: [Learn More / Sign Up / Get Offer / Download]

## CREATIVE DIRECTION
[Visual hook suggestion, image/video concept that pairs with the copy]`,
};

export default function AdCopy({ userName }) {
  const [subType, setSubType] = useState(null);
  const [persona, setPersona] = useState('all');
  const [funnel, setFunnel] = useState('consideration');
  const [campaignBrief, setCampaignBrief] = useState('');
  const [landingUrl, setLandingUrl] = useState('');
  const [targetKeywords, setTargetKeywords] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  async function generate() {
    if (!subType || !campaignBrief.trim() || loading) return;
    setLoading(true); setOutput(''); setError('');

    const system = `${BRAND_SYSTEM_PROMPT}\n\n## Content type: Ad Copy\n${TYPE_PROMPTS[subType] || ''}\n\n${PERSONA_PROMPTS[persona] || ''}`;

    let userMessage = `Campaign brief: ${campaignBrief}`;
    userMessage += `\nTarget persona: ${persona}`;
    userMessage += `\nFunnel stage: ${funnel}`;
    if (landingUrl.trim()) userMessage += `\nLanding page URL: ${landingUrl}`;
    if (targetKeywords.trim()) userMessage += `\nTarget keywords: ${targetKeywords}`;
    if (additionalInstructions.trim()) userMessage += `\n\nAdditional instructions: ${additionalInstructions}`;

    await streamGenerate({
      system, userMessage,
      onDelta: acc => setOutput(acc),
      onDone: () => { setLoading(false); logAnalytics('MarketingOS-Ads', userName, campaignBrief.slice(0, 80)); },
      onError: msg => { setError(msg); setLoading(false); },
    });
  }

  const sections = parseSections(output);
  const canGenerate = !!(subType && campaignBrief.trim() && !loading);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 53px)', overflow: 'hidden' }}>
      <style>{SHARED_CSS}</style>
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0, fontFamily: C.sans }}>
        <div style={{ width: 380, borderRight: `1.5px solid ${C.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: C.white }}>
          <div style={{ flex: 1, overflow: 'auto', padding: '18px 20px' }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 2 }}>Ad Copy</div>
            <div style={{ fontSize: 12, color: C.text3, marginBottom: 18 }}>LinkedIn, Google, and Meta ads with char limits</div>

            <FieldLabel>Ad platform</FieldLabel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {SUB_TYPES.map(t => (
                <button key={t.id} className={`mos-chip${subType === t.id ? ' mos-active' : ''}`}
                  onClick={() => { setSubType(t.id); setOutput(''); setError(''); }}>{t.label}</button>
              ))}
            </div>

            {subType && (
              <>
                <FieldLabel>Campaign brief</FieldLabel>
                <textarea className="mos-textarea" rows={3} placeholder="What are you promoting? What is the conversion goal?"
                  value={campaignBrief} onChange={e => setCampaignBrief(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Target persona</FieldLabel>
                <select className="mos-select" value={persona} onChange={e => setPersona(e.target.value)} style={{ marginBottom: 14 }}>
                  {PERSONAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>

                <FieldLabel>Funnel stage</FieldLabel>
                <select className="mos-select" value={funnel} onChange={e => setFunnel(e.target.value)} style={{ marginBottom: 14 }}>
                  {FUNNEL_STAGES.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>

                <FieldLabel>Landing page URL (optional)</FieldLabel>
                <input className="mos-input" placeholder="https://" value={landingUrl}
                  onChange={e => setLandingUrl(e.target.value)} style={{ marginBottom: 14 }} />

                {subType === 'google-rsa' && (
                  <>
                    <FieldLabel>Target keywords</FieldLabel>
                    <input className="mos-input" placeholder="e.g. test automation platform, selenium alternative"
                      value={targetKeywords} onChange={e => setTargetKeywords(e.target.value)} style={{ marginBottom: 14 }} />
                  </>
                )}

                <FieldLabel>Additional instructions (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={2} value={additionalInstructions}
                  onChange={e => setAdditionalInstructions(e.target.value)} style={{ marginBottom: 14 }} />
              </>
            )}
          </div>
          <div style={{ padding: '12px 20px', borderTop: `1.5px solid ${C.border}`, background: C.white }}>
            <button className={`mos-gen-btn ${canGenerate ? 'mos-ready' : 'mos-disabled'}`} onClick={generate} disabled={!canGenerate}>
              {loading ? <><div className="mos-spin" /> Generating...</> : 'Generate ad copy'}
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '24px 28px', background: C.bg }}>
          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#DC2626' }}>{error}</div>}
          {loading && !output && <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.text2, fontSize: 13, padding: '40px 0' }}><div className="mos-spin" />Generating...</div>}
          {output && Object.entries(sections).map(([title, content]) => (
            <SectionCard key={title} title={title} accent={title.includes('AD') || title.includes('RSA')} action={<CopyButton text={content} />}>
              <SimpleMarkdown text={content} />
            </SectionCard>
          ))}
          {!output && !loading && !error && <div style={{ textAlign: 'center', color: C.text3, padding: 80, fontSize: 14 }}>Select a platform and describe your campaign.</div>}
        </div>
      </div>
    </div>
  );
}
