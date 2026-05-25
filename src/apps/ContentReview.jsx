import { useState } from 'react';
import AppNav from '../AppNav';

function logAnalytics(app, user, input) {
  fetch("/api/analytics", { method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ tab: app, row: { Timestamp: new Date().toISOString(), User: user||"Unknown", Input: input } }),
  }).catch(()=>{});
}

const CSS = `
:root {
  --bg:#F4F2EE; --white:#FFFFFF; --border:#E5E1D8; --border2:#D4CFC4;
  --text:#18160F; --text2:#5A5650; --text3:#9C978D;
  --orange:#D94F0A; --orange-bg:#FEF3EE; --orange-bdr:#F5C9B3;
  --blue:#2952CC; --blue-bg:#EEF2FE; --blue-bdr:#BACAF8;
  --sans:'Plus Jakarta Sans',sans-serif; --mono:'JetBrains Mono',monospace;
}
@keyframes cs-spin { to { transform: rotate(360deg) } }
.cs-spin { width:13px; height:13px; border:2px solid var(--border); border-top-color:var(--orange); border-radius:50%; animation: cs-spin .7s linear infinite; flex-shrink:0; }
@keyframes cs-fadeup { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
.cs-fadeup { animation: cs-fadeup .2s ease both; }
.cs-chip { padding:6px 14px; border-radius:100px; font-size:12px; font-weight:600; cursor:pointer; transition:all .15s; border:1.5px solid var(--border); background:var(--white); color:var(--text2); font-family:var(--sans); white-space:nowrap; }
.cs-chip:hover { border-color:var(--orange-bdr); color:var(--orange); background:var(--orange-bg); }
.cs-chip.cs-active { border-color:var(--orange); color:var(--orange); background:var(--orange-bg); }
.cs-input { width:100%; padding:8px 12px; border:1.5px solid var(--border); border-radius:8px; font-family:var(--sans); font-size:13px; color:var(--text); background:var(--white); box-sizing:border-box; outline:none; transition:border-color .15s; }
.cs-input:focus { border-color:var(--orange); }
.cs-textarea { width:100%; padding:8px 12px; border:1.5px solid var(--border); border-radius:8px; font-family:var(--sans); font-size:13px; color:var(--text); background:var(--white); box-sizing:border-box; outline:none; resize:vertical; transition:border-color .15s; line-height:1.5; }
.cs-textarea:focus { border-color:var(--orange); }
.cs-section-card { background:var(--white); border:1.5px solid var(--border); border-radius:12px; padding:20px; margin-bottom:14px; }
.cs-copy-btn { padding:4px 10px; border-radius:6px; border:1.5px solid var(--border); background:var(--white); color:var(--text2); font-size:11px; font-weight:600; cursor:pointer; font-family:var(--sans); transition:all .15s; }
.cs-copy-btn:hover { border-color:var(--orange-bdr); color:var(--orange); background:var(--orange-bg); }
.cs-gen-btn { width:100%; padding:11px; border:none; border-radius:8px; font-family:var(--sans); font-size:13px; font-weight:700; cursor:pointer; transition:background .15s; display:flex; align-items:center; justify-content:center; gap:8px; }
.cs-gen-btn.cs-ready { background:var(--orange); color:white; }
.cs-gen-btn.cs-ready:hover { background:#BE420A; }
.cs-gen-btn.cs-disabled { background:var(--border); color:var(--text3); cursor:not-allowed; }
`;

const CATEGORIES = [
  { id: 'web',     label: 'Web Page',        subs: ['SEO', 'Product', 'Solution'] },
  { id: 'social',  label: 'Social',           subs: ['Original Post', 'From Blog'] },
  { id: 'email',   label: 'Email Newsletter', subs: ['From Webinar', 'From Content'] },
  { id: 'ads',     label: 'Ad Copy',          subs: ['LinkedIn Ad', 'Google Ads'] },
  { id: 'webinar', label: 'Webinar Promo',    subs: ['Promo Pack'] },
];

const TITLE_LABELS = {
  web:     'Page title',
  social:  'Topic or post title',
  email:   'Newsletter subject (working title)',
  ads:     'Campaign name',
  webinar: 'Webinar title',
};

const SYSTEM_PROMPTS = {
  web: `You are a senior SEO strategist with 15 years of B2B SaaS experience, paired with a seasoned editor who has spent a career covering software quality, QA, and DevOps. You think simultaneously in search intent, conversion hierarchy, and technical accuracy.

Testsigma brand rules:
- Platform: Testsigma - AI-first test automation. Web, mobile (Android/iOS, 2000+ real devices), API, Salesforce. One platform.
- AI coworker: Atto. Never "Atto AI". Use "Atto" or "Testsigma's AI coworker Atto".
- Core tagline: The only Copilot a tester ever needs.
- No em dashes - use commas, colons, or parentheses instead.
- Never say "AI-native" or "rebuilt" - use "now powered by".
- Never lead headlines with feature counts.
- Self-healing: 530,863 production instances, 83.6% success rate.`,

  social: `You are a B2B content strategist who has grown LinkedIn audiences for enterprise SaaS brands. You know the precise difference between content that earns saves versus content that gets scrolled past.

LinkedIn best practices:
- Hook in the first line - no "Excited to share" or "Thrilled to announce"
- Practitioner voice, not corporate voice
- Short paragraphs, white space, scannable
- End with a question or strong point of view
- Max 3 hashtags at the very end, never mid-post
- 150-300 words is the sweet spot

Twitter/X best practices:
- Under 280 characters, no exceptions
- One sharp idea per tweet
- Lead with the most surprising or contrarian element
- Max 1 hashtag

Testsigma brand rules:
- No em dashes. Never say "AI-native".
- Atto is always "Atto" or "Testsigma's AI coworker Atto" - never "Atto AI".`,

  email: `You are a B2B email marketer who has written for 50,000-plus subscriber lists. You know that subject lines win opens, the first sentence wins reads, and the CTA wins clicks.

Email best practices:
- Subject lines: specific beats vague, curiosity beats cleverness, benefit beats feature
- Preview text: extends the subject line, never repeats it
- Opening: no preamble - start with the reader's situation or a sharp insight
- Body: one idea per paragraph
- Every email has one CTA
- CTA button text: action verb plus specific outcome

Testsigma brand rules:
- No em dashes. Voice: clear, useful, direct.`,

  ads: `You are a paid media veteran with 12 years running Google Ads and LinkedIn Ads for B2B SaaS. You obsess over Quality Score, narrative arc, and the singular job a headline has: earn the click.

Google Ads: Headlines match search intent, RSA headlines work independently AND in combination. Hard character limits (30 headlines, 90 descriptions).
LinkedIn Ads: Introductory text stops the scroll. Pain-first framing outperforms feature-first. B2B buyers click when they feel understood.

Testsigma brand rules:
- No em dashes. Never lead with feature counts. Win on specific pain.`,

  webinar: `You are an event marketer who has promoted 200-plus webinars for B2B SaaS companies. You know that urgency, speaker credibility, and the specific promise of what attendees will leave with are the only three levers that move registrations.

Best practices:
- Lead with the attendee outcome, not the speaker bio
- The specific promise beats a topic list every time
- Speaker credibility earns trust - one sharp credential beats three vague ones
- Urgency must be real: time, capacity, or exclusivity

Testsigma brand rules:
- No em dashes. Lead with attendee benefit, not the agenda.`,
};

const FIELD_CONFIGS = {
  'web-SEO':              { mainLabel: 'Page content', mainPlaceholder: 'Paste the full page copy...', auxLabel: 'Page URL (optional)', auxPlaceholder: 'https://', showMain: true, showAux: true },
  'web-Product':          { mainLabel: 'Page content', mainPlaceholder: 'Paste the product page copy...', auxLabel: 'Page URL (optional)', auxPlaceholder: 'https://', showMain: true, showAux: true },
  'web-Solution':         { mainLabel: 'Page content', mainPlaceholder: 'Paste the solution page copy...', auxLabel: 'Page URL (optional)', auxPlaceholder: 'https://', showMain: true, showAux: true },
  'social-Original Post': { mainLabel: 'Topic and context', mainPlaceholder: 'Describe the topic, any data points or angles you want included...', auxLabel: 'Desired angle (optional)', auxPlaceholder: 'e.g. Most QA teams are measuring the wrong thing...', showMain: true, showAux: true },
  'social-From Blog':     { mainLabel: 'Blog content (paste here)', mainPlaceholder: 'Paste the full blog post, or leave blank if providing a URL below.', auxLabel: 'Blog URL', auxPlaceholder: 'https://', showMain: true, showAux: true },
  'email-From Webinar':   { mainLabel: 'Speaker(s)', mainPlaceholder: 'Name, Title, Company', auxLabel: 'Webinar URL or link', auxPlaceholder: 'https://', extraLabel: 'Key topics covered', extraPlaceholder: 'List the main topics and takeaways...', showMain: true, showAux: true, showExtra: true },
  'email-From Content':   { mainLabel: 'Paste content', mainPlaceholder: 'Release notes, blog post, article, announcement...', showMain: true },
  'ads-LinkedIn Ad':      { mainLabel: 'Campaign brief', mainPlaceholder: 'What are you promoting? What is the conversion goal?', auxLabel: 'Target persona', auxPlaceholder: 'e.g. QA Lead at a mid-market SaaS company evaluating automation tools', showMain: true, showAux: true },
  'ads-Google Ads':       { mainLabel: 'Campaign brief', mainPlaceholder: 'What are you promoting? What does the landing page offer?', auxLabel: 'Target persona', auxPlaceholder: 'e.g. Engineering Manager searching for a Selenium alternative', extraLabel: 'Target keywords (optional)', extraPlaceholder: 'e.g. test automation platform, selenium alternative', showMain: true, showAux: true, showExtra: true },
  'webinar-Promo Pack':   { mainLabel: 'Speaker(s)', mainPlaceholder: 'Name, Title (e.g. Jane Smith, VP Engineering at Acme Corp)', auxLabel: 'Date and time', auxPlaceholder: 'e.g. April 24, 2026 at 11am IST', extraLabel: 'What the webinar covers', extraPlaceholder: 'Key topics, takeaways, and who should attend...', showMain: true, showAux: true, showExtra: true },
};

function buildPrompt(category, subType, fields) {
  const { title, main, aux, extra } = fields;
  let userMessage = '';
  let useWebSearch = false;

  if (category === 'web') {
    userMessage = `Review this ${subType} page for Testsigma.

Page title: ${title || '(not provided)'}
${aux ? `Page URL: ${aux}` : ''}
${main ? `Page content:\n${main}` : '(No content provided - give general guidance for a strong Testsigma ' + subType + ' page.)'}

Return your full analysis using exactly these section headers:

## SEO SCORE
Rate each dimension X/10:
- Overall: X/10
- Keyword intent match: X/10
- Title tag and meta description: X/10
- Header structure: X/10
- Content depth and E-E-A-T signals: X/10
- Internal linking potential: X/10
- Readability and scannability: X/10

## SEO FEEDBACK
5-7 specific, actionable SEO recommendations. For each: name the issue, explain why it matters, give the exact fix.

## EDITORIAL FEEDBACK
Assess content quality, brand alignment, messaging clarity, and conversion effectiveness. Name specific sentences or sections that need work.

## REWRITE
Full rewritten page copy applying every recommendation. Do not add a preamble - just deliver the rewrite.`;
  } else if (category === 'social' && subType === 'Original Post') {
    useWebSearch = true;
    userMessage = `Topic: ${title || '(not provided)'}
Context: ${main || '(none provided)'}
Desired angle: ${aux || '(choose the strongest, most insight-rich angle available)'}

Step 1: Use web search to find one compelling stat from a reputable source (Gartner, Forrester, DORA, GitHub Octoverse, Stack Overflow Survey, IDC, McKinsey, or similar) that supports this topic.

Step 2: Write the posts using exactly these section headers:

## LINKEDIN
A thought leadership post. Hook in the first line. No "Excited to share." No em dashes. 150-300 words. Max 3 hashtags at the very end. Practitioner voice. End with a question or strong point of view.

## TWITTER
A Twitter/X post. Under 280 characters, hard limit. One sharp idea. Include the stat if it fits. Max 1 hashtag.

## STAT SOURCE
The exact stat used, the source name, and the full source URL.

## BEST PRACTICES APPLIED
2-3 bullet points on what makes these posts effective.`;
  } else if (category === 'social' && subType === 'From Blog') {
    useWebSearch = (!!aux && !main);
    userMessage = `${aux ? `Blog URL: ${aux}` : ''}
${main ? `Blog content:\n${main}` : ''}
${(aux && !main) ? '\nUse web search to find and read the content at this blog URL.' : ''}

Using this blog as source material, write two posts:

## LINKEDIN
A LinkedIn post capturing the most insightful or contrarian angle from this blog. Not a summary - a perspective with a point of view. Hook in first line. 150-300 words. Max 3 hashtags at the end. No em dashes.

## TWITTER
A Twitter/X post. Under 280 characters. Pull the single sharpest line or most surprising stat from the blog.

## BEST PRACTICES APPLIED
2-3 bullet points on what makes these posts effective.`;
  } else if (category === 'email' && subType === 'From Webinar') {
    useWebSearch = !!aux;
    userMessage = `Webinar title: ${title || '(not provided)'}
Webinar URL: ${aux || '(not provided)'}
Speaker(s): ${main || '(not provided)'}
Key topics: ${extra || '(not provided)'}

${aux ? 'Use web search to find additional details about this webinar if available.' : ''}

Write a complete email newsletter:

## NEWSLETTER

Subject lines - 3 options (Curiosity / Benefit / Urgency):
Curiosity:
Benefit:
Urgency:

Preview text (under 100 characters):

---

[Opening - start with the reader's situation or a sharp insight. No "We are excited to share."]

[Speaker credibility - one or two lines]

What you will learn:
- [Takeaway 1]
- [Takeaway 2]
- [Takeaway 3]

[Closing CTA paragraph]

CTA button text: [Action verb + specific outcome]`;
  } else if (category === 'email' && subType === 'From Content') {
    userMessage = `Newsletter title: ${title || '(not provided)'}

Content:
${main || '(no content provided)'}

## NEWSLETTER

Subject lines - 3 options (Curiosity / Benefit / Urgency):
Curiosity:
Benefit:
Urgency:

Preview text (under 100 characters):

---

[Opening - start with the reader's situation or the single most valuable insight.]

[The key insight - one sharp paragraph]

3 things to take away:
- [Takeaway 1]
- [Takeaway 2]
- [Takeaway 3]

[Closing CTA paragraph]

CTA button text: [Specific, action-oriented]`;
  } else if (category === 'ads' && subType === 'LinkedIn Ad') {
    userMessage = `Campaign: ${title || '(not provided)'}
Brief: ${main || '(not provided)'}
Target persona: ${aux || '(infer from the brief)'}

## LINKEDIN AD

Introductory text (max 600 characters - lead with the pain point, not a feature list):

Headline options - 3 versions (max 70 characters each):
1.
2.
3.

Description (max 100 characters):

CTA button: [Learn More / Get a Demo / Download / Try Free]

## CONVERSION LOGIC
2-3 bullets: the pain point captured, the narrative arc, and why the CTA fits the funnel stage.`;
  } else if (category === 'ads' && subType === 'Google Ads') {
    userMessage = `Campaign: ${title || '(not provided)'}
Brief: ${main || '(not provided)'}
Target persona: ${aux || '(infer from the brief)'}
Target keywords: ${extra || '(infer from the brief)'}

## GOOGLE ADS

Responsive Search Ad Headlines - 10 options (max 30 characters each, label H1 through H10):
H1:
H2:
H3:
H4:
H5:
H6:
H7:
H8:
H9:
H10:

Descriptions - 4 options (max 90 characters each, label D1 through D4):
D1:
D2:
D3:
D4:

## KEYWORD ALIGNMENT
How these headlines map to search intent and which to pin to position 1 or 2.

## CONVERSION LOGIC
2-3 bullets: Quality Score reasoning, narrative arc, and conversion hook.`;
  } else if (category === 'webinar' && subType === 'Promo Pack') {
    userMessage = `Webinar title: ${title || '(not provided)'}
Speaker(s): ${main || '(not provided)'}
Date and time: ${aux || '(not provided)'}
What it covers: ${extra || '(not provided)'}

## EMAIL INVITE

Subject lines - 3 options:
Question:
Bold statement:
Urgency:

Body:
[Full email - open with attendee outcome, speaker credibility in one sharp line, list 3 specific things attendees will leave knowing, close with urgency and CTA]

CTA button text:

## LINKEDIN POST
[100-150 words. Lead with the specific attendee promise. Speaker credibility in one line. Clear registration CTA. Max 3 hashtags at the end.]

## TWITTER THREAD
Tweet 1 (hook):
Tweet 2 (the specific promise):
Tweet 3 (speaker credibility):
Tweet 4 (CTA with [LINK] as placeholder):`;
  }

  return { system: SYSTEM_PROMPTS[category] || '', userMessage, useWebSearch };
}

function parseSections(text) {
  if (!text) return {};
  const sections = {};
  const lines = text.split('\n');
  let current = null;
  let content = [];
  for (const line of lines) {
    if (line.startsWith('## ')) {
      if (current) sections[current] = content.join('\n').trim();
      current = line.slice(3).trim();
      content = [];
    } else if (current) {
      content.push(line);
    }
  }
  if (current) sections[current] = content.join('\n').trim();
  return sections;
}

function SimpleMarkdown({ text }) {
  if (!text) return null;
  return (
    <div>
      {text.split('\n').map((line, i) => {
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 5 }}>
              <span style={{ color: 'var(--orange)', flexShrink: 0 }}>•</span>
              <span style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.65 }}>{line.slice(2)}</span>
            </div>
          );
        }
        const numMatch = line.match(/^(H\d+|D\d+|\d+)\.\s*(.*)/);
        if (numMatch) {
          return (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 5 }}>
              <span style={{ color: 'var(--orange)', flexShrink: 0, fontSize: 12, fontWeight: 700, minWidth: 28 }}>{numMatch[1]}.</span>
              <span style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.65 }}>{numMatch[2]}</span>
            </div>
          );
        }
        if (line.startsWith('---')) return <hr key={i} style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '12px 0' }} />;
        if (line === '') return <div key={i} style={{ height: 7 }} />;
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} style={{ margin: '0 0 4px', fontSize: 13, color: 'var(--text)', lineHeight: 1.65 }}>
            {parts.map((p, j) => p.startsWith('**') && p.endsWith('**') ? <strong key={j}>{p.slice(2, -2)}</strong> : p)}
          </p>
        );
      })}
    </div>
  );
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button className="cs-copy-btn" onClick={() => { navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }); }}>
      {copied ? '✓ Copied' : 'Copy'}
    </button>
  );
}

function SectionCard({ title, accent, children, action }) {
  return (
    <div className="cs-section-card cs-fadeup" style={{ borderColor: accent ? 'var(--orange-bdr)' : 'var(--border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.6px', color: accent ? 'var(--orange)' : 'var(--text3)' }}>{title}</div>
        {action}
      </div>
      {children}
    </div>
  );
}

function ScoreCard({ content }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {(content || '').split('\n').filter(l => l.trim()).map((line, i) => {
        const match = line.match(/[:-]\s*(.+?):\s*(\d+)\/10/);
        if (!match) return null;
        const s = parseInt(match[2]);
        const color = s >= 8 ? '#16a34a' : s >= 6 ? '#d97706' : '#dc2626';
        const bg = s >= 8 ? '#f0fdf4' : s >= 6 ? '#fffbeb' : '#fef2f2';
        return (
          <div key={i} style={{ padding: '8px 14px', borderRadius: 10, background: bg, border: `1.5px solid ${color}33`, minWidth: 130 }}>
            <div style={{ fontSize: 11, color: 'var(--text2)', fontWeight: 600, marginBottom: 3 }}>{match[1].trim()}</div>
            <div style={{ fontSize: 22, fontWeight: 800, color, fontFamily: 'var(--mono)', lineHeight: 1 }}>
              {match[2]}<span style={{ fontSize: 12, fontWeight: 400, color: 'var(--text3)' }}>/10</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function WebOutput({ sections }) {
  return (
    <div>
      {sections['SEO SCORE'] && <SectionCard title="SEO Score" accent><ScoreCard content={sections['SEO SCORE']} /></SectionCard>}
      {sections['SEO FEEDBACK'] && <SectionCard title="SEO Feedback"><SimpleMarkdown text={sections['SEO FEEDBACK']} /></SectionCard>}
      {sections['EDITORIAL FEEDBACK'] && <SectionCard title="Editorial Feedback"><SimpleMarkdown text={sections['EDITORIAL FEEDBACK']} /></SectionCard>}
      {sections['REWRITE'] && <SectionCard title="Rewrite" accent action={<CopyButton text={sections['REWRITE']} />}><div style={{ background: 'var(--bg)', borderRadius: 8, padding: 14 }}><SimpleMarkdown text={sections['REWRITE']} /></div></SectionCard>}
    </div>
  );
}

function SocialOutput({ sections }) {
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
        {sections['LINKEDIN'] && <SectionCard title="LinkedIn" accent action={<CopyButton text={sections['LINKEDIN']} />}><div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{sections['LINKEDIN']}</div></SectionCard>}
        {sections['TWITTER'] && (
          <SectionCard title="Twitter / X" action={<CopyButton text={sections['TWITTER']} />}>
            <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.7, whiteSpace: 'pre-wrap', marginBottom: 10 }}>{sections['TWITTER']}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: sections['TWITTER'].length > 280 ? '#dc2626' : 'var(--text3)', fontFamily: 'var(--mono)' }}>{sections['TWITTER'].length} / 280</div>
          </SectionCard>
        )}
      </div>
      {sections['STAT SOURCE'] && <SectionCard title="Stat Source"><SimpleMarkdown text={sections['STAT SOURCE']} /></SectionCard>}
      {sections['BEST PRACTICES APPLIED'] && <SectionCard title="Best Practices Applied"><SimpleMarkdown text={sections['BEST PRACTICES APPLIED']} /></SectionCard>}
    </div>
  );
}

function AdsOutput({ sections, subType }) {
  const [tab, setTab] = useState(0);
  const adKey = subType === 'LinkedIn Ad' ? 'LINKEDIN AD' : 'GOOGLE ADS';
  const tabs = [{ key: adKey, label: subType }, { key: 'CONVERSION LOGIC', label: 'Conversion Logic' }, ...(subType === 'Google Ads' ? [{ key: 'KEYWORD ALIGNMENT', label: 'Keyword Alignment' }] : [])];
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {tabs.map((t, i) => <button key={t.key} className={`cs-chip${tab === i ? ' cs-active' : ''}`} onClick={() => setTab(i)}>{t.label}</button>)}
      </div>
      {sections[tabs[tab].key] && <SectionCard title={tabs[tab].label} accent={tab === 0} action={tab === 0 ? <CopyButton text={sections[tabs[tab].key]} /> : null}><SimpleMarkdown text={sections[tabs[tab].key]} /></SectionCard>}
    </div>
  );
}

function WebinarOutput({ sections }) {
  const [tab, setTab] = useState(0);
  const TABS = [{ key: 'EMAIL INVITE', label: 'Email Invite' }, { key: 'LINKEDIN POST', label: 'LinkedIn Post' }, { key: 'TWITTER THREAD', label: 'Twitter Thread' }];
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {TABS.map((t, i) => <button key={t.key} className={`cs-chip${tab === i ? ' cs-active' : ''}`} onClick={() => setTab(i)}>{t.label}</button>)}
      </div>
      {sections[TABS[tab].key] && <SectionCard title={TABS[tab].label} accent action={<CopyButton text={sections[TABS[tab].key]} />}><SimpleMarkdown text={sections[TABS[tab].key]} /></SectionCard>}
    </div>
  );
}

function renderOutput(category, subType, sections, rawOutput, loading) {
  const hasContent = Object.keys(sections).length > 0;
  if (loading && !hasContent) {
    return <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text2)', fontSize: 13, padding: '20px 0' }}><div className="cs-spin" />Generating with expert persona...</div>;
  }
  if (!rawOutput) return null;
  if (category === 'web') return <WebOutput sections={sections} />;
  if (category === 'social') return <SocialOutput sections={sections} />;
  if (category === 'email') return <SectionCard title="Email Newsletter" accent action={<CopyButton text={sections['NEWSLETTER'] || ''} />}><div style={{ background: 'var(--bg)', borderRadius: 8, padding: 14 }}><SimpleMarkdown text={sections['NEWSLETTER']} /></div></SectionCard>;
  if (category === 'ads') return <AdsOutput sections={sections} subType={subType} />;
  if (category === 'webinar') return <WebinarOutput sections={sections} />;
  return <SectionCard title="Output" action={<CopyButton text={rawOutput} />}><SimpleMarkdown text={rawOutput} /></SectionCard>;
}

export default function ContentStudio() {
  const [category, setCategory] = useState(null);
  const [subType, setSubType] = useState(null);
  const [submitterName, setSubmitterName] = useState('');
  const [contentTitle, setContentTitle] = useState('');
  const [mainInput, setMainInput] = useState('');
  const [auxInput, setAuxInput] = useState('');
  const [extraInput, setExtraInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  function handleCategorySelect(cat) {
    setCategory(cat); setSubType(null); setOutput(''); setError('');
    setMainInput(''); setAuxInput(''); setExtraInput(''); setContentTitle('');
  }

  function handleSubTypeSelect(sub) {
    setSubType(sub); setOutput(''); setError('');
    setMainInput(''); setAuxInput(''); setExtraInput('');
  }

  async function generate() {
    if (!category || !subType || !submitterName.trim() || loading) return;
    setLoading(true); setOutput(''); setError('');
    const { system, userMessage, useWebSearch } = buildPrompt(category, subType, { title: contentTitle, main: mainInput, aux: auxInput, extra: extraInput });
    try {
      const body = { model: 'claude-sonnet-4-6', max_tokens: 4000, stream: true, system, messages: [{ role: 'user', content: userMessage }] };
      if (useWebSearch) body.tools = [{ type: 'web_search_20250305', name: 'web_search' }];
      const res = await fetch('/api/claude', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '', acc = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n'); buf = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (!data || data === '[DONE]') continue;
          try { const p = JSON.parse(data); const delta = p.delta?.text || ''; if (delta) { acc += delta; setOutput(acc); } } catch {}
        }
      }
    } catch { setError('Generation failed. Please try again.'); }
    setLoading(false);
    logAnalytics("ContentReview", submitterName, contentTitle || subType || category || "—");
  }

  const selectedCategory = CATEGORIES.find(c => c.id === category);
  const fieldConfig = (category && subType) ? (FIELD_CONFIGS[`${category}-${subType}`] || {}) : null;
  const sections = parseSections(output);
  const canGenerate = !!(category && subType && submitterName.trim() && !loading);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      <style>{CSS}</style>
      <AppNav appId="content-review" />
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0, fontFamily: 'var(--sans)' }}>

      {/* Left panel */}
      <div style={{ width: 360, borderRight: '1.5px solid var(--border)', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--white)' }}>
        <div style={{ padding: '18px 20px 0', flexShrink: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 2 }}>Content Studio</div>
          <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 18 }}>Expert AI for every content type</div>

          <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.6px', color: 'var(--text3)', marginBottom: 7 }}>Category</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
            {CATEGORIES.map(cat => (
              <button key={cat.id} className={`cs-chip${category === cat.id ? ' cs-active' : ''}`} onClick={() => handleCategorySelect(cat.id)}>{cat.label}</button>
            ))}
          </div>

          {selectedCategory && (
            <>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.6px', color: 'var(--text3)', marginBottom: 7 }}>Type</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                {selectedCategory.subs.map(sub => (
                  <button key={sub} className={`cs-chip${subType === sub ? ' cs-active' : ''}`} onClick={() => handleSubTypeSelect(sub)}>{sub}</button>
                ))}
              </div>
            </>
          )}
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '4px 20px 20px' }}>
          {!category && <div style={{ paddingTop: 12, fontSize: 13, color: 'var(--text3)', lineHeight: 1.6 }}>Select a category above to get started.</div>}

          {fieldConfig && (
            <div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text2)', marginBottom: 4 }}>Your name</div>
                <input className="cs-input" value={submitterName} onChange={e => setSubmitterName(e.target.value)} placeholder="Your name" />
              </div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text2)', marginBottom: 4 }}>{TITLE_LABELS[category] || 'Title'}</div>
                <input className="cs-input" value={contentTitle} onChange={e => setContentTitle(e.target.value)} placeholder="Title or name for this piece" />
              </div>
              {fieldConfig.showAux && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text2)', marginBottom: 4 }}>{fieldConfig.auxLabel || 'URL'}</div>
                  <input className="cs-input" value={auxInput} onChange={e => setAuxInput(e.target.value)} placeholder={fieldConfig.auxPlaceholder || 'https://'} />
                </div>
              )}
              {fieldConfig.showMain && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text2)', marginBottom: 4 }}>{fieldConfig.mainLabel || 'Content'}</div>
                  <textarea className="cs-textarea" value={mainInput} onChange={e => setMainInput(e.target.value)} placeholder={fieldConfig.mainPlaceholder || 'Enter content...'} rows={5} />
                </div>
              )}
              {fieldConfig.showExtra && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text2)', marginBottom: 4 }}>{fieldConfig.extraLabel || 'Additional info'}</div>
                  <textarea className="cs-textarea" value={extraInput} onChange={e => setExtraInput(e.target.value)} placeholder={fieldConfig.extraPlaceholder || ''} rows={3} />
                </div>
              )}
              <button className={`cs-gen-btn ${canGenerate ? 'cs-ready' : 'cs-disabled'}`} onClick={generate} disabled={!canGenerate}>
                {loading ? <><div className="cs-spin" />Generating...</> : 'Generate'}
              </button>
              {!submitterName.trim() && category && subType && <div style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center', marginTop: 6 }}>Add your name to generate</div>}
              {error && <div style={{ marginTop: 10, padding: '8px 12px', background: '#fef2f2', border: '1.5px solid #fca5a5', borderRadius: 8, fontSize: 12, color: '#dc2626' }}>{error}</div>}
            </div>
          )}
        </div>
      </div>

      {/* Right panel */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 24, background: 'var(--bg)' }}>
        {!output && !loading && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 10, color: 'var(--text3)', textAlign: 'center' }}>
            <div style={{ fontSize: 36 }}>✍️</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text2)' }}>Content Studio</div>
            <div style={{ fontSize: 13, maxWidth: 360, lineHeight: 1.65 }}>Five content types. Five expert personas. Select a category on the left to get started.</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 8, maxWidth: 400 }}>
              {['Web + SEO', 'LinkedIn + Twitter', 'Email Newsletter', 'Ad Copy', 'Webinar Promo'].map(label => (
                <span key={label} style={{ padding: '4px 12px', borderRadius: 100, border: '1.5px solid var(--border)', fontSize: 12, color: 'var(--text2)', fontWeight: 500 }}>{label}</span>
              ))}
            </div>
          </div>
        )}
        {(output || loading) && renderOutput(category, subType, sections, output, loading)}
      </div>
      </div>
    </div>
  );
}
