/**
 * Marketing OS — Shared design tokens, UI components, brand prompts, and field configs.
 * Every sub-app imports from here for consistency.
 */

import { useState } from 'react';

// ─── DESIGN TOKENS ──────────────────────────────────────────────────────────
export const C = {
  bg:       "#F5F2EE",
  white:    "#FFFFFF",
  border:   "#E5E1D8",
  border2:  "#D4CFC4",
  text:     "#1A1916",
  text2:    "#5A5650",
  text3:    "#9C978D",
  orange:   "#D94F0A",
  orangeBg: "#FEF3EE",
  orangeBdr:"#F5C9B3",
  purple:   "#7C3AED",
  purpleBg: "rgba(124,58,237,0.08)",
  purpleBdr:"rgba(124,58,237,0.25)",
  sans:     "'Plus Jakarta Sans', sans-serif",
  mono:     "'JetBrains Mono', monospace",
};

// ─── CSS (injected by each sub-app) ─────────────────────────────────────────
export const SHARED_CSS = `
@keyframes mos-spin { to { transform: rotate(360deg) } }
@keyframes mos-fadeup { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
.mos-spin { width:13px; height:13px; border:2px solid ${C.border}; border-top-color:${C.purple}; border-radius:50%; animation: mos-spin .7s linear infinite; flex-shrink:0; }
.mos-fadeup { animation: mos-fadeup .2s ease both; }
.mos-chip { padding:6px 14px; border-radius:100px; font-size:12px; font-weight:600; cursor:pointer; transition:all .15s; border:1.5px solid ${C.border}; background:${C.white}; color:${C.text2}; font-family:${C.sans}; white-space:nowrap; }
.mos-chip:hover { border-color:${C.purpleBdr}; color:${C.purple}; background:${C.purpleBg}; }
.mos-chip.mos-active { border-color:${C.purple}; color:${C.purple}; background:${C.purpleBg}; }
.mos-input { width:100%; padding:8px 12px; border:1.5px solid ${C.border}; border-radius:8px; font-family:${C.sans}; font-size:13px; color:${C.text}; background:${C.white}; box-sizing:border-box; outline:none; transition:border-color .15s; }
.mos-input:focus { border-color:${C.purple}; }
.mos-textarea { width:100%; padding:8px 12px; border:1.5px solid ${C.border}; border-radius:8px; font-family:${C.sans}; font-size:13px; color:${C.text}; background:${C.white}; box-sizing:border-box; outline:none; resize:vertical; transition:border-color .15s; line-height:1.5; }
.mos-textarea:focus { border-color:${C.purple}; }
.mos-select { width:100%; padding:8px 12px; border:1.5px solid ${C.border}; border-radius:8px; font-family:${C.sans}; font-size:13px; color:${C.text}; background:${C.white}; box-sizing:border-box; outline:none; appearance:none; cursor:pointer; transition:border-color .15s; background-image:url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L5 5L9 1' stroke='%239C978D' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"); background-repeat:no-repeat; background-position:right 12px center; padding-right:32px; }
.mos-select:focus { border-color:${C.purple}; }
.mos-section-card { background:${C.white}; border:1.5px solid ${C.border}; border-radius:12px; padding:20px; margin-bottom:14px; }
.mos-copy-btn { padding:4px 10px; border-radius:6px; border:1.5px solid ${C.border}; background:${C.white}; color:${C.text2}; font-size:11px; font-weight:600; cursor:pointer; font-family:${C.sans}; transition:all .15s; }
.mos-copy-btn:hover { border-color:${C.purpleBdr}; color:${C.purple}; background:${C.purpleBg}; }
.mos-gen-btn { width:100%; padding:11px; border:none; border-radius:8px; font-family:${C.sans}; font-size:13px; font-weight:700; cursor:pointer; transition:background .15s; display:flex; align-items:center; justify-content:center; gap:8px; }
.mos-gen-btn.mos-ready { background:${C.purple}; color:white; }
.mos-gen-btn.mos-ready:hover { background:#6D28D9; }
.mos-gen-btn.mos-disabled { background:${C.border}; color:${C.text3}; cursor:not-allowed; }
`;

// ─── PERSONAS ───────────────────────────────────────────────────────────────
export const PERSONAS = [
  { id: 'all',        label: 'All Personas' },
  { id: 'cto',        label: 'CTO' },
  { id: 'vp-eng',     label: 'VP of Engineering' },
  { id: 'dir-eng',    label: 'Director of Engineering' },
  { id: 'head-qa',    label: 'Head of QA' },
  { id: 'eng-mgr',    label: 'Engineering Manager' },
  { id: 'sdet',       label: 'SDET / QA Engineer' },
];

// ─── FUNNEL STAGES ──────────────────────────────────────────────────────────
export const FUNNEL_STAGES = [
  { id: 'awareness',     label: 'Awareness' },
  { id: 'consideration', label: 'Consideration' },
  { id: 'decision',      label: 'Decision' },
  { id: 'expansion',     label: 'Expansion' },
];

// ─── PRODUCT FOCUS ──────────────────────────────────────────────────────────
export const PRODUCT_AREAS = [
  { id: 'platform',          label: 'Platform (General)' },
  { id: 'intelligence',      label: 'Intelligence Layer' },
  { id: 'execution',         label: 'Execution Layer' },
  { id: 'atto-agents',       label: 'Atto Agents' },
  { id: 'claude-integration',label: 'Claude Integration' },
  { id: 'coverage',          label: 'Coverage Analysis' },
  { id: 'confidence',        label: 'Confidence Scoring' },
  { id: 'gap-detection',     label: 'Gap Detection' },
];

// ─── TONE OPTIONS ───────────────────────────────────────────────────────────
export const TONES = [
  { id: 'default',       label: 'Channel Default' },
  { id: 'bold',          label: 'Bold / Challenger' },
  { id: 'professional',  label: 'Professional' },
  { id: 'educational',   label: 'Educational' },
  { id: 'conversational',label: 'Conversational' },
];

// ─── BRAND SYSTEM PROMPT (prepended to every generation) ────────────────────
export const BRAND_SYSTEM_PROMPT = `You are the Testsigma Marketing OS, an expert content engine for the marketing team at Testsigma, a Quality Intelligence Platform for the AI-Driven Coding Era.

## Brand positioning
- Hero message: "Release with confidence. Every sprint. Every time."
- Tagline: "AI made coding fast. Testsigma makes it trustworthy."
- Category: Quality Intelligence Platform (NOT test automation, NOT codeless testing)
- Core insight: Test generation is 10% of the problem. Release confidence is the other 90%.

## Narrative sequence (use this flow in content)
1. The world changed: AI made developers 10x faster. More code, more features, more releases.
2. A new problem emerged: Testing got distributed. Nobody has a single view of what is covered.
3. The old approach fails: Test generation tools solved 10% of the problem.
4. Testsigma is the answer: Aggregate everything, identify coverage gaps, provide release confidence scoring.
5. The proof: Real metrics, sprint-level dashboards, confidence scores.

## Product stack
- Intelligence Layer (the moat): Gap detection agents, coverage analysis, release confidence scoring, test aggregation
- Execution Layer (proven core): Atto agents (Generator, Healer, Analyzer, Planner), Copilot authoring, codeless automation, self-healing
- Coverage breadth: Web, mobile (iOS/Android real devices), API (REST/GraphQL/SOAP), Salesforce

## Personas and their pain points
- CTO: Platform consolidation, cost efficiency, team ownership of quality
- VP of Engineering: Release velocity vs. quality, coverage visibility, regression cycle time
- Director of Engineering: Release cycle time, reliable coverage, developer productivity
- Head of QA: Coverage visibility, AI accuracy, governance role shift
- Engineering Manager: Sprint coverage, release readiness before deploy
- SDET / QA Engineer: Test creation speed, maintenance burden, flaky tests

## Non-negotiable rules
- NEVER use em dashes (--). Use commas, periods, colons, or semicolons instead.
- NEVER name-drop competitors externally (no "Katalon," "mabl," "Xray," "Tricentis," "SmartBear"). Use category language.
- NEVER use "codeless" or "low-code" as the primary value prop. Lead with quality intelligence and release confidence.
- NEVER use hedge words: "we believe," "we think," "we hope."
- NEVER use hype words: "revolutionary," "game-changing," "best-in-class," "cutting-edge."
- Use Oxford comma. Use sentence case for headlines. Use active voice.
- Short paragraphs: 2-3 sentences for web/email, 4-5 for blog.
- When referring to AI coworker: "Atto" or "Testsigma's AI coworker Atto," never "Atto AI."
`;

// ─── PERSONA-SPECIFIC PROMPTS ───────────────────────────────────────────────
export const PERSONA_PROMPTS = {
  'all': '',
  'cto': `Target persona: CTO.
Elevator pitch: "You have 15 tools generating tests. None of them talk to each other. Testsigma aggregates all of it and shows you what is actually covered, what is not, and whether this sprint is safe to ship."
Focus on: platform consolidation, cost efficiency, strategic risk, board-level quality metrics.`,
  'vp-eng': `Target persona: VP of Engineering.
Elevator pitch: "Your team ships 50 releases a month. Testsigma shows you the coverage confidence for each one, so you stop choosing between shipping fast and shipping safe."
Focus on: release velocity vs. quality, coverage visibility across teams, regression cycle time.`,
  'dir-eng': `Target persona: Director of Engineering.
Elevator pitch: "Every sprint, you ask 'are we ready to release?' Testsigma answers that question with data: coverage percentage, confidence score, and the exact gaps to close."
Focus on: sprint-level coverage, developer productivity, release readiness.`,
  'head-qa': `Target persona: Head of QA.
Elevator pitch: "QA's role is shifting from test execution to quality governance. Testsigma gives you the intelligence layer to own release confidence, not just test automation."
Focus on: coverage visibility, AI accuracy, governance, role evolution.`,
  'eng-mgr': `Target persona: Engineering Manager.
Elevator pitch: "Before every deploy, know exactly what is covered and what is not. Testsigma gives you sprint-level coverage and release readiness in one dashboard."
Focus on: sprint coverage, pre-deploy confidence, team accountability.`,
  'sdet': `Target persona: SDET / QA Engineer.
Elevator pitch: "Testsigma's Atto agents generate, heal, and analyze your tests. You focus on coverage strategy, not maintenance."
Focus on: test creation speed, self-healing, reducing flaky tests, authoring experience.`,
};

// ─── ANALYTICS HELPER ───────────────────────────────────────────────────────
export function logAnalytics(app, user, input) {
  fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tab: app,
      row: { Timestamp: new Date().toISOString(), User: user || "Unknown", Input: (input || "").slice(0, 100) },
    }),
  }).catch(() => {});
}

// ─── STREAMING CLAUDE CALL ──────────────────────────────────────────────────
export async function streamGenerate({ system, userMessage, onDelta, onDone, onError, useWebSearch = false }) {
  const body = {
    model: 'claude-sonnet-4-6',
    max_tokens: 4000,
    stream: true,
    system,
    messages: [{ role: 'user', content: userMessage }],
  };
  if (useWebSearch) body.tools = [{ type: 'web_search_20250305', name: 'web_search' }];

  try {
    const res = await fetch('/api/claude', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '', acc = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop() || '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        try {
          const p = JSON.parse(data);
          const delta = p.delta?.text || '';
          if (delta) { acc += delta; onDelta(acc); }
        } catch {}
      }
    }
    onDone(acc);
  } catch {
    onError('Generation failed. Please try again.');
  }
}

// ─── SECTION PARSER (## headers → object) ───────────────────────────────────
export function parseSections(text) {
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

// ─── SHARED UI COMPONENTS ───────────────────────────────────────────────────

export function FieldLabel({ children }) {
  return (
    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', color: C.text3, marginBottom: 6 }}>
      {children}
    </div>
  );
}

export function ChipGroup({ items, value, onChange }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {items.map(item => (
        <button
          key={item.id}
          className={`mos-chip${value === item.id ? ' mos-active' : ''}`}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button className="mos-copy-btn" onClick={() => {
      navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); });
    }}>
      {copied ? '✓ Copied' : 'Copy'}
    </button>
  );
}

export function SectionCard({ title, accent, children, action }) {
  return (
    <div className="mos-section-card mos-fadeup" style={{ borderColor: accent ? C.purpleBdr : C.border }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.6px', color: accent ? C.purple : C.text3 }}>{title}</div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function SimpleMarkdown({ text }) {
  if (!text) return null;
  return (
    <div>
      {text.split('\n').map((line, i) => {
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 5 }}>
              <span style={{ color: C.purple, flexShrink: 0 }}>•</span>
              <span style={{ fontSize: 13, color: C.text, lineHeight: 1.65 }}>{line.slice(2)}</span>
            </div>
          );
        }
        const numMatch = line.match(/^(\d+)\.\s*(.*)/);
        if (numMatch) {
          return (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 5 }}>
              <span style={{ color: C.purple, flexShrink: 0, fontSize: 12, fontWeight: 700, minWidth: 20 }}>{numMatch[1]}.</span>
              <span style={{ fontSize: 13, color: C.text, lineHeight: 1.65 }}>{numMatch[2]}</span>
            </div>
          );
        }
        if (line.startsWith('---')) return <hr key={i} style={{ border: 'none', borderTop: `1px solid ${C.border}`, margin: '12px 0' }} />;
        if (line === '') return <div key={i} style={{ height: 7 }} />;
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} style={{ margin: '0 0 4px', fontSize: 13, color: C.text, lineHeight: 1.65 }}>
            {parts.map((p, j) => p.startsWith('**') && p.endsWith('**') ? <strong key={j}>{p.slice(2, -2)}</strong> : p)}
          </p>
        );
      })}
    </div>
  );
}

