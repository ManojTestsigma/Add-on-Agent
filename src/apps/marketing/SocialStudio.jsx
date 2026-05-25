/**
 * Social Studio — Platform-specific social posts, threads, and batch generation.
 */

import { useState } from 'react';
import {
  C, SHARED_CSS, PERSONAS, FUNNEL_STAGES, TONES,
  BRAND_SYSTEM_PROMPT, PERSONA_PROMPTS,
  logAnalytics, streamGenerate, parseSections,
  FieldLabel, CopyButton, SectionCard,
} from './shared';

const SUB_TYPES = [
  { id: 'linkedin-long',  label: 'LinkedIn Long' },
  { id: 'linkedin-short', label: 'LinkedIn Short' },
  { id: 'x-single',       label: 'X Single' },
  { id: 'x-thread',       label: 'X Thread' },
  { id: 'batch',          label: 'Batch (5-post mix)' },
];

const TYPE_PROMPTS = {
  'linkedin-long': `Format: LinkedIn long-form post (150-250 words).
Hook in the first line (question, bold claim, or data point). This line must earn the "see more" click.
2-3 short paragraphs with line breaks between them. End with a question or CTA.
No hashtags unless requested. No "I'm excited to announce" openings. Max 2 emojis.
Write as a person sharing perspective, not a corporate account.

Return using this header:
## LINKEDIN POST
[The full post]`,

  'linkedin-short': `Format: LinkedIn short post (50-80 words).
One sharp insight or observation. 2-3 sentences max. End with a question or provocation.

Return using this header:
## LINKEDIN POST
[The full post]`,

  'x-single': `Format: X (Twitter) single post.
Under 280 characters, hard limit. One punchy insight, data point, or challenge.
Must stand completely alone. Tone: sharp, confident, slightly provocative.

Return using these headers:
## X POST
[The tweet]

## CHARACTER COUNT
[Number]/280`,

  'x-thread': `Format: X (Twitter) thread (3-5 posts).
Post 1: Hook. Bold claim or question. Must work standalone. No "thread" emoji.
Posts 2-4: One insight per post. Data, example, or short argument. Each under 280 chars.
Final post: CTA or link. Restate why this matters.

Return using this header:
## X THREAD
[Numbered posts, each on its own line with a blank line between]`,

  'batch': `Format: 5-post social media mix for one week.
Generate exactly:
1. One thought leadership LinkedIn long-form post (150-250 words)
2. One product/feature highlight (LinkedIn short or X single)
3. One data point or industry insight (X single, under 280 chars)
4. One engagement post: question or poll (LinkedIn)
5. One content promotion post (X or LinkedIn)

Return using these headers, one per post:
## POST 1: LINKEDIN THOUGHT LEADERSHIP
[Full post]

## POST 2: PRODUCT HIGHLIGHT
[Full post with platform label]

## POST 3: X DATA INSIGHT
[Tweet, under 280 chars]

## POST 4: LINKEDIN ENGAGEMENT
[Full post]

## POST 5: CONTENT PROMOTION
[Full post with platform label]

## WEEKLY SCHEDULE
| Day | Platform | Type | Hook Preview |
[Table mapping posts to days]`,
};

export default function SocialStudio({ userName }) {
  const [subType, setSubType] = useState(null);
  const [persona, setPersona] = useState('all');
  const [funnel, setFunnel] = useState('awareness');
  const [tone, setTone] = useState('default');
  const [topic, setTopic] = useState('');
  const [dataPoint, setDataPoint] = useState('');
  const [sourceContent, setSourceContent] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [numVariants, setNumVariants] = useState('1');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  async function generate() {
    if (!subType || !topic.trim() || loading) return;
    setLoading(true); setOutput(''); setError('');

    const personaPrompt = PERSONA_PROMPTS[persona] || '';
    const typePrompt = TYPE_PROMPTS[subType] || '';
    const toneNote = tone !== 'default' ? `\nTone override: ${tone}.` : '';

    const system = `${BRAND_SYSTEM_PROMPT}\n\n## Content type: Social Post\n${typePrompt}\n\n${personaPrompt}${toneNote}`;

    let userMessage = `Topic or angle: ${topic}`;
    if (dataPoint.trim()) userMessage += `\nKey data point to feature: ${dataPoint}`;
    if (sourceContent.trim()) userMessage += `\n\nSource content to draw from:\n${sourceContent}`;
    if (parseInt(numVariants) > 1 && subType !== 'batch') userMessage += `\n\nGenerate ${numVariants} variants.`;
    if (additionalInstructions.trim()) userMessage += `\n\nAdditional instructions: ${additionalInstructions}`;

    await streamGenerate({
      system, userMessage,
      useWebSearch: true,
      onDelta: acc => setOutput(acc),
      onDone: () => { setLoading(false); logAnalytics('MarketingOS-Social', userName, topic.slice(0, 80)); },
      onError: msg => { setError(msg); setLoading(false); },
    });
  }

  const sections = parseSections(output);
  const canGenerate = !!(subType && topic.trim() && !loading);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 53px)', overflow: 'hidden' }}>
      <style>{SHARED_CSS}</style>
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0, fontFamily: C.sans }}>

        {/* Left panel */}
        <div style={{ width: 380, borderRight: `1.5px solid ${C.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: C.white }}>
          <div style={{ flex: 1, overflow: 'auto', padding: '18px 20px' }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 2 }}>Social Studio</div>
            <div style={{ fontSize: 12, color: C.text3, marginBottom: 18 }}>LinkedIn, X, and batch generation</div>

            <FieldLabel>Format</FieldLabel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {SUB_TYPES.map(t => (
                <button key={t.id} className={`mos-chip${subType === t.id ? ' mos-active' : ''}`}
                  onClick={() => { setSubType(t.id); setOutput(''); setError(''); }}>{t.label}</button>
              ))}
            </div>

            {subType && (
              <>
                <FieldLabel>Topic or angle</FieldLabel>
                <input className="mos-input" placeholder="e.g. Why coverage visibility is the real bottleneck"
                  value={topic} onChange={e => setTopic(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Target persona</FieldLabel>
                <select className="mos-select" value={persona} onChange={e => setPersona(e.target.value)} style={{ marginBottom: 14 }}>
                  {PERSONAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>

                <FieldLabel>Funnel stage</FieldLabel>
                <select className="mos-select" value={funnel} onChange={e => setFunnel(e.target.value)} style={{ marginBottom: 14 }}>
                  {FUNNEL_STAGES.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>

                <FieldLabel>Tone</FieldLabel>
                <select className="mos-select" value={tone} onChange={e => setTone(e.target.value)} style={{ marginBottom: 14 }}>
                  {TONES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>

                <FieldLabel>Data point to feature (optional)</FieldLabel>
                <input className="mos-input" placeholder="e.g. 73% of eng leaders can't answer 'are we ready to release' with data"
                  value={dataPoint} onChange={e => setDataPoint(e.target.value)} style={{ marginBottom: 14 }} />

                {subType !== 'batch' && (
                  <>
                    <FieldLabel>Number of variants</FieldLabel>
                    <select className="mos-select" value={numVariants} onChange={e => setNumVariants(e.target.value)} style={{ marginBottom: 14 }}>
                      <option value="1">1</option>
                      <option value="2">2</option>
                      <option value="3">3</option>
                    </select>
                  </>
                )}

                <FieldLabel>Source content (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={3} placeholder="Paste a blog post, transcript, or notes to draw from..."
                  value={sourceContent} onChange={e => setSourceContent(e.target.value)} style={{ marginBottom: 14 }} />

                <FieldLabel>Additional instructions (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={2} placeholder="e.g. Include a question at the end, mention Eurostar..."
                  value={additionalInstructions} onChange={e => setAdditionalInstructions(e.target.value)} style={{ marginBottom: 14 }} />
              </>
            )}
          </div>
          <div style={{ padding: '12px 20px', borderTop: `1.5px solid ${C.border}`, background: C.white }}>
            <button className={`mos-gen-btn ${canGenerate ? 'mos-ready' : 'mos-disabled'}`} onClick={generate} disabled={!canGenerate}>
              {loading ? <><div className="mos-spin" /> Generating...</> : 'Generate social posts'}
            </button>
          </div>
        </div>

        {/* Right panel */}
        <div style={{ flex: 1, overflow: 'auto', padding: '24px 28px', background: C.bg }}>
          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#DC2626' }}>{error}</div>}
          {loading && !output && <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.text2, fontSize: 13, padding: '40px 0' }}><div className="mos-spin" />Generating with brand voice...</div>}

          {output && Object.entries(sections).map(([title, content]) => (
            <SectionCard key={title} title={title} accent={title.includes('LINKEDIN') || title.includes('X ')} action={<CopyButton text={content} />}>
              <div style={{ fontSize: 13, color: C.text, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{content}</div>
            </SectionCard>
          ))}

          {!output && !loading && !error && (
            <div style={{ textAlign: 'center', color: C.text3, padding: 80, fontSize: 14 }}>Select a format and enter a topic to get started.</div>
          )}
        </div>
      </div>
    </div>
  );
}
