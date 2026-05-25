// api/kb-admin.js — CRUD API for claude-core.md
// GET: returns current content of kb/claude-core.md from Blob
// POST { action: "save", content }: saves new content
// POST { action: "init" }: initializes with default Testsigma KB content
// Requires x-internal-token auth

import { list, put } from '@vercel/blob';

export const config = { maxDuration: 30 };

const BLOB_KEY = 'kb/claude-core.md';

const DEFAULT_CONTENT = `# Testsigma Knowledge Base

## PRODUCT
Testsigma is an AI-powered, cloud-based test automation platform. Key capabilities: natural language test creation (no-code + code-optional), cross-platform (web, mobile iOS/Android, API, desktop, Salesforce, SAP), AI self-healing (tests auto-fix when UI changes), parallel execution on 3,000+ browser/OS/device combos, CI/CD integrations (Jenkins, GitHub Actions, Azure DevOps, Jira), test data management, built-in reporting.

## COMPETITIVE POSITIONING
**vs Selenium/open-source:** Selenium requires engineers to write/maintain scripts. Testsigma: business users create tests in plain English. Total cost of Selenium (infra + engineer time) often 3-5x Testsigma.
**vs Cypress/Playwright:** Code-only, developer-exclusive, no mobile, no Salesforce/SAP, no AI self-healing.
**vs Tricentis (Tosca):** 3-5x the cost, months to deploy. Testsigma deploys in hours/days.
**vs Katalon:** Desktop install required, limited cloud, weaker mobile/enterprise support.
**vs TestComplete:** Heavy legacy desktop tool, not built for modern DevOps.

## KEY OUTCOMES
- 10X faster test development
- 90% less test maintenance time
- 70% faster test creation for non-coders
- First automated test in under 30 minutes
- ROI typically positive within 90 days

## CUSTOMER STORIES

**Fintech / Banking:**
- Razorpay (India): 4x faster test authoring vs coded frameworks. Quote: "We saw 4x improvement in test authoring velocity." — Varun Achar, Sr Director of Engineering
- IndusInd Bank: 50% faster test design cycles, 30% more coverage, regression cut 2-3 hrs/release
- Credit Saison: 30% → 85% automation coverage, 6,000+ tests daily, release frequency up 2x, avoided 5+ QA hires
- Groww: Regression time days → minutes
- Hansard Global (UK): 5,000+ test cases automated, regression 2 weeks → 2 days
- PayGlocal: 3x test coverage increase

**Pharma / Healthcare:**
- Sanofi: 7x fewer bugs, 98% regression time reduction (3 days → 80 min), 17,000+ test executions/year. Quote: "Testsigma has turned us into a centre of excellence for QA." — Luis Mendez, Scrum Master

**Telecom / Tech:**
- Infinera/Nokia: 90% less test maintenance, $100K+ annual savings, ramp-up 45 days → 2 days. Quote: "Every time someone says AI, they look at me." — Deepak, Principal Staff QA Engineer
- Cisco: 3x productivity, 100% automation coverage, 400 tests migrated in 2 months

**Enterprise Software:**
- AFAS Software (Netherlands, ERP): 5-7x faster test creation, 50%+ QA effort reduction
- Ceipal (HR Tech): 65% faster automation, 8+ hrs saved per regression cycle
- PerfectMind: Non-technical team owns testing, 90% of regression automated

**Government / Public Sector:**
- Crown Commercial Service (UK Government): Revolutionizing procurement testing
- NTUC Enterprise (Singapore): QA transformation at group level
- Stantec: Test authoring months → days

**Other:**
- ETP Group: 35,000+ tests daily
- Verndale: 4x faster QA delivery
- Infinera: $100K+ annual savings
- PPM: 300% automation growth, 10x faster execution
- Nagra DTV: 4x faster test automation
- Trace One: 70% regression automated, 50% QA cycle reduction

## PRICING
- Starts ~$499/month (small teams, up to 5 users)
- Enterprise: custom based on user count + parallel runs
- Annual contracts standard; monthly available
- Free 14-day trial, no credit card required

## COMMON OBJECTIONS
**"We use Selenium"** → 40-60% of engineer time goes to maintaining flaky tests. AI self-healing eliminates that. No rip-and-replace needed.
**"Devs prefer code"** → Full code (Java/Python/JS) for engineers AND no-code for QA/business users. Same platform.
**"Small team"** → Small QA teams benefit most. One person manages 10,000 test cases with AI self-healing.
**"Budget constraints"** → Selenium maintenance in engineer-hours typically costs 3-5x Testsigma. Pays for itself in 90 days.
**"Evaluating Tricentis/Katalon"** → Tricentis is 3-5x cost, months to deploy. Testsigma deploys in hours.
**"Security concerns"** → SOC 2 Type II certified. GDPR compliant. Private cloud available.

## ICP
Best fit: 50-5,000 employees, active QA team, releasing weekly+, test maintenance >30% of QA time, non-technical stakeholders blocked. Industries: fintech, healthcare SaaS, e-commerce, insurance, enterprise software.
`;

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-internal-token');

  if (req.method === 'OPTIONS') return res.status(204).end();

  const INTERNAL_TOKEN = process.env.INTERNAL_API_TOKEN;
  const token = req.headers['x-internal-token'];
  if (!INTERNAL_TOKEN || token !== INTERNAL_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const blobToken = process.env.BCBLOB_READ_WRITE_TOKEN;
  if (!blobToken) return res.status(500).json({ error: 'BCBLOB_READ_WRITE_TOKEN not set' });

  // GET: return current content (core by default, or intel if ?key=intel)
  if (req.method === 'GET') {
    const requestedKey = req.query?.key === 'intel' ? 'kb/claude-intel.md' : BLOB_KEY;
    try {
      const { blobs } = await list({ prefix: requestedKey, token: blobToken });
      const blob = blobs.find(b => b.pathname === requestedKey) || null;
      if (!blob) return res.status(200).json({ content: '', updatedAt: null });

      const r = await fetch(blob.url);
      const content = await r.text();
      return res.status(200).json({ content, updatedAt: blob.uploadedAt });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
  }

  if (req.method === 'POST') {
    const { action, content } = req.body || {};

    // init: save default content
    if (action === 'init') {
      try {
        const result = await put(BLOB_KEY, DEFAULT_CONTENT, {
          access: 'public',
          addRandomSuffix: false,
          token: blobToken,
          contentType: 'text/markdown',
        });
        return res.status(200).json({ ok: true, url: result.url });
      } catch (e) {
        return res.status(500).json({ error: e.message });
      }
    }

    // save: write provided content
    if (action === 'save') {
      if (typeof content !== 'string') {
        return res.status(400).json({ error: 'content must be a string' });
      }
      try {
        const result = await put(BLOB_KEY, content, {
          access: 'public',
          addRandomSuffix: false,
          token: blobToken,
          contentType: 'text/markdown',
        });
        return res.status(200).json({ ok: true, url: result.url });
      } catch (e) {
        return res.status(500).json({ error: e.message });
      }
    }

    return res.status(400).json({ error: 'Unknown action. Use "save" or "init".' });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
