/**
 * Blog Writer — SEO-optimized blog posts with outline-first workflow.
 * Sub-app of Marketing OS.
 */

import { useState } from 'react';
import {
  C, SHARED_CSS, PERSONAS, FUNNEL_STAGES, PRODUCT_AREAS, TONES,
  BRAND_SYSTEM_PROMPT, PERSONA_PROMPTS,
  logAnalytics, streamGenerate, parseSections,
  FieldLabel, CopyButton, SectionCard, SimpleMarkdown,
} from './shared';

const SUB_TYPES = [
  { id: 'thought-leadership', label: 'Thought Leadership' },
  { id: 'product-update',     label: 'Product Update' },
  { id: 'how-to',             label: 'How-To / Tutorial' },
  { id: 'data-analysis',      label: 'Data / Industry Analysis' },
  { id: 'comparison',         label: 'Alternative / Comparison' },
];

const TYPE_PROMPTS = {
  'thought-leadership': `Post type: Thought Leadership.
Lead with a contrarian or non-obvious insight. Back it up with data or patterns from customer conversations. Position Testsigma's perspective without being salesy. End with a forward-looking POV.`,
  'product-update': `Post type: Product Update.
Lead with the user problem this solves, not the feature. Show the workflow: before vs. after. Keep it practical. End with CTA to try it.`,
  'how-to': `Post type: How-To / Tutorial.
Lead with the specific outcome. Number the steps. Include expected results at each step. End with next steps or advanced usage.`,
  'data-analysis': `Post type: Data / Industry Analysis.
Lead with the most surprising finding. Provide context for why the data matters. Compare to industry benchmarks. End with implications and what teams should do.`,
  'comparison': `Post type: Alternative / Comparison.
NEVER name competitors directly. Use category language ("traditional test automation tools," "point solutions"). Frame as category comparison, not brand comparison. Lead with buyer criteria, not feature lists.`,
};

export default function BlogWriter({ userName }) {
  // Sub-type
  const [subType, setSubType] = useState(null);
  // Universal context fields
  const [persona, setPersona] = useState('all');
  const [funnel, setFunnel] = useState('awareness');
  const [tone, setTone] = useState('default');
  const [productFocus, setProductFocus] = useState('platform');
  const [accountContext, setAccountContext] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  // Blog-specific fields
  const [topic, setTopic] = useState('');
  const [primaryKeyword, setPrimaryKeyword] = useState('');
  const [secondaryKeywords, setSecondaryKeywords] = useState('');
  const [targetWordCount, setTargetWordCount] = useState('1500');
  const [sourceNotes, setSourceNotes] = useState('');
  // State
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  function reset() {
    setOutput(''); setError('');
  }

  async function generate() {
    if (!subType || !topic.trim() || loading) return;
    setLoading(true); reset();

    const personaPrompt = PERSONA_PROMPTS[persona] || '';
    const typePrompt = TYPE_PROMPTS[subType] || '';
    const toneNote = tone !== 'default' ? `\nTone override: ${tone}. Adjust the writing style accordingly.` : '';
    const focusItem = PRODUCT_AREAS.find(p => p.id === productFocus);
    const focusNote = productFocus !== 'platform' ? `\nProduct focus: ${focusItem?.label}. Emphasize this area of the platform.` : '';

    const system = `${BRAND_SYSTEM_PROMPT}

## Content type: Blog Post
${typePrompt}

${personaPrompt}

Funnel stage: ${FUNNEL_STAGES.find(f => f.id === funnel)?.label || 'Awareness'}. Adjust depth, specificity, and CTA accordingly.
${toneNote}${focusNote}

## SEO guidelines
- Title: under 60 characters, primary keyword near the front
- Meta description: under 155 characters, includes primary keyword
- H2s: include secondary keywords naturally
- Suggest 2-3 internal link opportunities
- Suggest a URL slug (lowercase, hyphenated, under 5 words)

## Output format
Return the blog post using these exact section headers:

## META
Title:
Meta description:
Primary keyword:
Secondary keywords:
URL slug:
Target persona:
Estimated read time:

## OUTLINE
[Numbered section headers with 1-line description each]

## FULL POST
[Complete blog post with H2 and H3 headers, 2-4 sentence paragraphs, bold key phrases]

## SEO NOTES
[Internal link suggestions, keyword placement notes]

## CTA
[Specific call to action for the end of the post]`;

    let userMessage = `Topic: ${topic}`;
    if (primaryKeyword.trim()) userMessage += `\nPrimary keyword: ${primaryKeyword}`;
    if (secondaryKeywords.trim()) userMessage += `\nSecondary keywords: ${secondaryKeywords}`;
    userMessage += `\nTarget word count: ${targetWordCount} words`;
    if (sourceNotes.trim()) userMessage += `\n\nSource material / notes:\n${sourceNotes}`;
    if (accountContext.trim()) userMessage += `\n\nAccount context (for real examples): ${accountContext}`;
    if (additionalInstructions.trim()) userMessage += `\n\nAdditional instructions: ${additionalInstructions}`;

    await streamGenerate({
      system,
      userMessage,
      useWebSearch: subType === 'data-analysis' || subType === 'comparison',
      onDelta: (acc) => setOutput(acc),
      onDone: () => {
        setLoading(false);
        logAnalytics('MarketingOS-Blog', userName, topic.slice(0, 80));
      },
      onError: (msg) => { setError(msg); setLoading(false); },
    });
  }

  const sections = parseSections(output);
  const canGenerate = !!(subType && topic.trim() && !loading);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 53px)', overflow: 'hidden' }}>
      <style>{SHARED_CSS}</style>
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0, fontFamily: C.sans }}>

        {/* ── Left panel: inputs ── */}
        <div style={{ width: 380, borderRight: `1.5px solid ${C.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: C.white }}>
          <div style={{ flex: 1, overflow: 'auto', padding: '18px 20px' }}>

            <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 2 }}>Blog Writer</div>
            <div style={{ fontSize: 12, color: C.text3, marginBottom: 18 }}>SEO-optimized posts with full context</div>

            {/* Post type */}
            <FieldLabel>Post type</FieldLabel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {SUB_TYPES.map(t => (
                <button key={t.id} className={`mos-chip${subType === t.id ? ' mos-active' : ''}`}
                  onClick={() => { setSubType(t.id); reset(); }}>{t.label}</button>
              ))}
            </div>

            {subType && (
              <>
                {/* Topic */}
                <FieldLabel>Topic or working title</FieldLabel>
                <input className="mos-input" placeholder="e.g. Why release confidence matters more than test coverage"
                  value={topic} onChange={e => setTopic(e.target.value)} style={{ marginBottom: 14 }} />

                {/* Persona */}
                <FieldLabel>Target persona</FieldLabel>
                <select className="mos-select" value={persona} onChange={e => setPersona(e.target.value)} style={{ marginBottom: 14 }}>
                  {PERSONAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>

                {/* Funnel stage */}
                <FieldLabel>Funnel stage</FieldLabel>
                <select className="mos-select" value={funnel} onChange={e => setFunnel(e.target.value)} style={{ marginBottom: 14 }}>
                  {FUNNEL_STAGES.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>

                {/* Product focus */}
                <FieldLabel>Product focus</FieldLabel>
                <select className="mos-select" value={productFocus} onChange={e => setProductFocus(e.target.value)} style={{ marginBottom: 14 }}>
                  {PRODUCT_AREAS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>

                {/* Tone */}
                <FieldLabel>Tone</FieldLabel>
                <select className="mos-select" value={tone} onChange={e => setTone(e.target.value)} style={{ marginBottom: 14 }}>
                  {TONES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>

                {/* SEO fields */}
                <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 4, paddingTop: 14, marginBottom: 14 }}>
                  <FieldLabel>Primary keyword</FieldLabel>
                  <input className="mos-input" placeholder="e.g. release confidence" value={primaryKeyword}
                    onChange={e => setPrimaryKeyword(e.target.value)} style={{ marginBottom: 10 }} />

                  <FieldLabel>Secondary keywords</FieldLabel>
                  <input className="mos-input" placeholder="e.g. test coverage, quality intelligence, sprint visibility"
                    value={secondaryKeywords} onChange={e => setSecondaryKeywords(e.target.value)} style={{ marginBottom: 10 }} />

                  <FieldLabel>Target word count</FieldLabel>
                  <select className="mos-select" value={targetWordCount} onChange={e => setTargetWordCount(e.target.value)} style={{ marginBottom: 10 }}>
                    <option value="800">Short (800 words)</option>
                    <option value="1200">Medium (1,200 words)</option>
                    <option value="1500">Standard (1,500 words)</option>
                    <option value="2000">Long (2,000 words)</option>
                    <option value="2500">Deep dive (2,500 words)</option>
                  </select>
                </div>

                {/* Account context */}
                <FieldLabel>Account context (optional)</FieldLabel>
                <input className="mos-input" placeholder="Type an account name for Gong/Attive context"
                  value={accountContext} onChange={e => setAccountContext(e.target.value)} style={{ marginBottom: 14 }} />

                {/* Source material */}
                <FieldLabel>Source material / notes (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={4} placeholder="Paste raw notes, data, transcript, or outline..."
                  value={sourceNotes} onChange={e => setSourceNotes(e.target.value)} style={{ marginBottom: 14 }} />

                {/* Additional instructions */}
                <FieldLabel>Additional instructions (optional)</FieldLabel>
                <textarea className="mos-textarea" rows={2} placeholder="e.g. Include the 10-minute demo angle, reference Eurostar 2026..."
                  value={additionalInstructions} onChange={e => setAdditionalInstructions(e.target.value)} style={{ marginBottom: 14 }} />
              </>
            )}
          </div>

          {/* Generate button */}
          <div style={{ padding: '12px 20px', borderTop: `1.5px solid ${C.border}`, background: C.white }}>
            <button
              className={`mos-gen-btn ${canGenerate ? 'mos-ready' : 'mos-disabled'}`}
              onClick={generate}
              disabled={!canGenerate}
            >
              {loading ? <><div className="mos-spin" /> Generating...</> : 'Generate blog post'}
            </button>
          </div>
        </div>

        {/* ── Right panel: output ── */}
        <div style={{ flex: 1, overflow: 'auto', padding: '24px 28px', background: C.bg }}>
          {error && (
            <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#DC2626' }}>
              {error}
            </div>
          )}

          {loading && !output && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: C.text2, fontSize: 13, padding: '40px 0' }}>
              <div className="mos-spin" />Generating with brand context and persona messaging...
            </div>
          )}

          {output && (
            <>
              {sections['META'] && (
                <SectionCard title="Meta" accent action={<CopyButton text={sections['META']} />}>
                  <SimpleMarkdown text={sections['META']} />
                </SectionCard>
              )}
              {sections['OUTLINE'] && (
                <SectionCard title="Outline" action={<CopyButton text={sections['OUTLINE']} />}>
                  <SimpleMarkdown text={sections['OUTLINE']} />
                </SectionCard>
              )}
              {sections['FULL POST'] && (
                <SectionCard title="Full Post" accent action={<CopyButton text={sections['FULL POST']} />}>
                  <div style={{ background: C.white, borderRadius: 8, padding: 14 }}>
                    <SimpleMarkdown text={sections['FULL POST']} />
                  </div>
                </SectionCard>
              )}
              {sections['SEO NOTES'] && (
                <SectionCard title="SEO Notes">
                  <SimpleMarkdown text={sections['SEO NOTES']} />
                </SectionCard>
              )}
              {sections['CTA'] && (
                <SectionCard title="CTA" action={<CopyButton text={sections['CTA']} />}>
                  <SimpleMarkdown text={sections['CTA']} />
                </SectionCard>
              )}
            </>
          )}

          {!output && !loading && !error && (
            <div style={{ textAlign: 'center', color: C.text3, padding: 80, fontSize: 14 }}>
              Select a post type and enter a topic to get started.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
