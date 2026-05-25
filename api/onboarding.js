// api/onboarding.js — serves and updates the onboarding playbook from Vercel Blob
// GET  → returns markdown content (fallback to DEFAULT_CONTENT if blob empty)
// POST → updates content (admin writes only)

import { list, put } from "@vercel/blob";

export const config = { maxDuration: 30 };

const BLOB_KEY = "onboarding/playbook.md";

const DEFAULT_CONTENT = `# Testsigma Onboarding Playbook

_Your complete guide to selling, positioning, and understanding Testsigma. Keep this open during your first 90 days._

---

## 1. Positioning & Product

### What Testsigma is
Testsigma is an **AI-powered, cloud-based test automation platform**. We enable teams to create, run, and maintain automated tests across web, mobile, API, desktop, Salesforce, and SAP — with or without code.

### Core value props
- **5–10x faster test creation** using natural language (no-code) or full code (Java/Python/JS)
- **AI self-healing** — tests auto-fix when the UI changes. 90% less maintenance.
- **Unified platform** — one tool for web, mobile iOS/Android, API, database, Salesforce, SAP
- **Manual tester enablement** — converts manual testers to automation engineers, no coding required
- **Parallel execution** on 3,000+ browser/OS/device combinations
- **First automated test in under 30 minutes**

### What makes us different
We are not a framework (like Selenium or Playwright). We are a full platform — built for both technical and non-technical users, deployable in hours, and designed to scale without growing the QA headcount.

### Key integrations
CI/CD: Jenkins, GitHub Actions, Azure DevOps, CircleCI
Project tools: Jira, Slack
Test management: Built-in + integrates with existing tools

---

## 2. ICP & Personas

### Ideal company profile
- **Size:** 50–5,000 employees (sweet spot: 100–1,000)
- **Team:** Active QA team, releasing weekly or faster
- **Pain:** Test maintenance eating >30% of QA time, or manual testers blocked from automation
- **Industries:** Technology (65% of TAM), Finance & Banking (20%), Healthcare (15%)

### Geography
| Region | Share of TAM |
|--------|-------------|
| NAMER  | 50% |
| APAC   | 30% |
| EMEA   | 20% |

### Business size segments
| Segment     | Employee range |
|-------------|---------------|
| SMB         | 11–99 |
| Commercial  | 100–499 |
| Mid Market  | 500–999 |
| Enterprise  | 1,000+ |

### Primary decision makers
| Persona | Share of contacts | Role in deal |
|---------|------------------|--------------|
| QA Engineers / Leads | 40% | Technical evaluators — they trial the product |
| QA Managers | 25% | Budget influencers — they justify the business case |
| CTOs / Technical Leaders | 20% | Final approvers |
| Software Engineers | 15% | End users — care about developer experience |

### Secondary influencers
Product Managers, Project Managers, DevOps Engineers, Engineering Directors

### Buying triggers
- Team is spending weeks on manual regression before every release
- Selenium scripts are breaking constantly and no one has time to fix them
- Company is scaling and QA can't keep up without hiring more engineers
- Digital transformation push — moving to cloud, mobile, or microservices
- A specific compliance or quality mandate from leadership

---

## 3. Pain Points & Motivations

### What they're dealing with today

**Operational pain**
- Manual testing burden — teams spending weeks on manual regression before every release
- Slow deployment velocity — testing is the bottleneck holding back engineering
- Maintenance nightmare — Selenium scripts require week-long fixes after every UI change
- Skill gap — month-long ramp to get new QA engineers productive on automation tools
- Flaky tests — false positives from dynamic elements causing reruns and lost trust in automation

**Technical pain**
- Tool fragmentation — one tool for web, another for mobile, another for API
- Stuck at 20–30% automation coverage — can't scale with existing approach
- CI/CD integration complexity — hard to fit into the deployment pipeline
- Test data management — complex Excel-based or manual data handling slowing teams down

**Business pain**
- Small QA teams with growing testing demands and no budget to hire
- Quality vs. speed trade-offs — leadership wants faster releases, QA is saying no
- ROI pressure — need to show clear value from any new tooling investment
- Scalability — current tools don't grow with the company

### What they want to achieve
- 75–100% automation coverage (from a 20–30% baseline)
- 50–70% reduction in testing time
- Faster release cycles — weekly or daily instead of monthly
- Enable non-technical team members to own testing
- 3–6 month payback period on the investment

---

## 4. Why Customers Choose Us

### Key outcomes (across customer base)
- **10x** faster test development
- **90%** reduction in test maintenance time
- **70%** faster test creation for non-coders
- **ROI positive within 90 days** (typical)
- First automated test running in **under 30 minutes**

### Customer stories by vertical

**Fintech / Banking**
- **Razorpay** (India): 4x faster test authoring vs coded frameworks. _"We saw 4x improvement in test authoring velocity compared to our previous coded framework."_ — Varun Achar, Sr Director of Engineering
- **IndusInd Bank**: 50% faster test design cycles, 30% more test coverage, regression cycles cut 2–3 hours per release
- **Credit Saison**: Automation coverage 30% → 85%, 6,000+ critical test cases daily, release frequency 2–3/week → 4/week. _"For the first time, leadership sees QA as a strategic asset."_
- **Hansard Global** (UK): 5,000+ test cases automated, regression cycle 2 weeks → 2 days
- **NTUC First Campus**: Replaced Selenium, 20% → 85% test coverage in 3 months

**Enterprise Software / SaaS**
- **AFAS Software** (Netherlands, ERP): 5–7x faster test creation, 50%+ QA effort reduction. _"If the dashboard is green, I know the quality is good enough to deploy."_
- **Ceipal** (HR Tech): 65% faster automation (10–12 hrs → 4–5 hrs), 8+ hours saved per regression cycle
- **PerfectMind** (SaaS): Non-technical team owns testing, time-to-release cut 40%, 90% of manual regression automated

**Pharma / Healthcare**
- **Sanofi** (global pharma): 7x fewer bugs, 98% regression time reduction (3 days → 80 min), 17,000+ automated test executions/year. _"Testsigma has turned us into a centre of excellence for QA."_ — Luis Mendez, Scrum Master

**Telecom / Tech**
- **Infinera/Nokia**: 90% less test maintenance, 85% faster test creation, $100K+ annual savings, ramp-up time 45+ days → 2 days. _"Every time someone says 'AI,' they look at me — because of what we've done with Testsigma."_ — Deepak, Principal Staff QA Engineer
- **Cisco**: 3x productivity increase, 100% automation coverage, 400 test cases migrated in 2 months, team trained in 1 week

**Government / Public Sector**
- **Crown Commercial Service** (UK Government): Revolutionising UK government procurement testing
- **Stantec** (global engineering): Test authoring time months → days

---

## 5. Competitive Landscape

### How we win against each competitor

**Selenium** (open-source framework)
- Their problem: Requires engineers to write and maintain every script. 40–60% of engineer time goes to maintaining flaky tests.
- Our angle: AI self-healing eliminates maintenance. Business users create tests in plain English. Total Selenium cost (infra + engineer time) is often 3–5x Testsigma.
- Key message: No rip-and-replace — we integrate alongside Selenium while reducing its cost.

**Cypress / Playwright** (modern frameworks)
- Their problem: Code-only, developer-exclusive. No mobile support, no Salesforce/SAP, no AI self-healing.
- Our angle: 10x faster execution, no-code for non-technical users, web + mobile + API on one platform.
- Key message: Frameworks are for developers. Testsigma is for the whole team.

**Tricentis (Tosca)**
- Their problem: 3–5x the cost of Testsigma, takes months to deploy and years to master.
- Our angle: Testsigma deploys in hours/days, not months. Full coverage at a fraction of the cost.
- Key message: Same enterprise coverage, without the enterprise implementation tax.

**Katalon**
- Their problem: Desktop install required, limited cloud, weaker mobile and enterprise support.
- Our angle: Fully cloud-native, stronger mobile (real device lab), better enterprise integrations.

**Appium** (mobile automation)
- Their problem: Complex setup, high maintenance, unreliable simulators.
- Our angle: No-code mobile, real device lab (3,000+ devices), AI self-healing, cross-platform.

**Postman** (API testing)
- Their problem: Manual workflows, time-consuming test creation, complex chaining.
- Our angle: Direct import, automated chaining, unified testing across API + web + mobile.

---

## 6. Objection Handling

**"We already use Selenium"**
→ That's exactly why we should talk. 40–60% of your engineers' time is going to maintaining flaky tests. Testsigma's AI self-healing eliminates that. This isn't a rip-and-replace — we integrate alongside your existing Selenium tests while gradually reducing the maintenance cost.

**"Our developers prefer writing code"**
→ Testsigma supports full code (Java/Python/JS) for engineers AND no-code for QA and business users — on the same platform. Developers keep their workflow. Non-technical team members can now contribute without waiting.

**"We're a small team"**
→ Small QA teams benefit most. With AI self-healing, one person can manage 10,000 test cases. Our customers with 2–3 person QA teams are running 35,000+ tests daily.

**"We have budget constraints"**
→ Calculate what you're spending on Selenium maintenance in engineer-hours. Typically, Testsigma pays for itself in under 90 days. We also offer a free 14-day trial with no credit card required.

**"We're evaluating Tricentis / Katalon"**
→ Tricentis is 3–5x the cost and takes months to implement. Katalon is code-heavy with limited mobile parity. Testsigma deploys in hours and covers all testing layers on day one.

**"What about security?"**
→ SOC 2 Type II certified. GDPR compliant. Private cloud deployment available for enterprise. We can share our security documentation.

---

## 7. Sales Process & Qualification

### Lead stages
New → Attempted to Connect → Connected → Nurturing → Converted / Unqualified

### Deal stages
Discovery → Demo Completed → Qualified → Co-Creation / POC → Proposal → Negotiation → Park → Closed (Won/Lost)

### Qualification frameworks

**Inbound — BANT**
- **B**udget: Do they have budget or can they get it?
- **A**uthority: Are we talking to a decision maker or influencer?
- **N**eed: Is there a clear pain we solve?
- **T**imeline: When do they need to solve this?

**Outbound — COIN**
- **C**ontact: Right person, right company?
- **O**pportunity: Clear use case identified?
- **I**nterest: Active engagement, not just curiosity?
- **N**ext Steps: Committed to a follow-up action?

### Key discovery questions
- How is your team currently handling test automation?
- What percentage of your regression is automated today?
- How long does a typical regression cycle take before a release?
- How much time does your team spend maintaining existing automation?
- What tools are you using today, and what's frustrating about them?
- Who owns testing decisions in your org — QA, Engineering, or both?
- What would it mean for the business if you could release twice as fast?

---

## 8. Team Structure & Handoffs

### Lead-to-cash roles
| Role | Responsibility |
|------|---------------|
| LDR | Source prospects, assign to BDRs, ensure data cleanliness |
| BDR | Source and qualify leads, complete discovery, schedule demos |
| AE | Manage opportunities from qualification to close, own stakeholder engagement |
| Pre-Sales | Technical discovery, demos, POC support |
| CSM | Post-sale onboarding, engagement, renewal, expansion |
| Finance/Ops | Deal processing, invoicing, revenue recognition |

### BDR → AE handoff
- BDR adds AE to the demo call when the prospect shows clear interest
- Opportunity must be qualified (COIN criteria met) before passing
- AE takes full ownership from handoff through close

### AE → CSM handoff (at close)
Handoff document must include: agreement status, features promised, upsell opportunities, discounts applied, deal summary, enabled add-ons, key contacts, and any sales commitments made.

### Pre-Sales workflow
1. BDR adds Pre-Sales to demo call
2. Pre-Sales leads technical discovery and product demonstration
3. POC or co-creation project scoped with the customer
4. Stakeholder demo once POC is stable
5. AE takes over for procurement and closure

### Tools stack
Salesforce (CRM) · HubSpot (Marketing CRM) · Gong (Call intelligence) · Aircall (Sales calling) · Sales Navigator · Apollo (Data enrichment) · Custify (CSM) · Jira (Product) · DocuSign · Revenue Hero (Lead routing) · Nektar (Activity capture)

---

## 9. Pricing & Packaging

_Detailed pricing will be added here shortly. In the meantime, speak to your manager or check the internal pricing sheet._

### What we know
- Starts ~$499/month for small teams (up to 5 users)
- Enterprise: custom pricing based on user count + parallel execution runs
- Annual contracts are standard; monthly available
- Free 14-day trial, no credit card required

### Positioning on price
Never lead with price. Lead with the cost of their current situation — engineer time on Selenium maintenance, delayed releases, QA bottlenecks. When price comes up, anchor to ROI: typical payback is 90 days.
`;

async function readPlaybook(blobToken) {
  try {
    const { blobs } = await list({ prefix: "onboarding/", token: blobToken });
    const blob = blobs.find(b => b.pathname === BLOB_KEY);
    if (!blob) return null;
    const res = await fetch(blob.url + `?t=${Date.now()}`);
    return await res.text();
  } catch { return null; }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-internal-token");

  if (req.method === "OPTIONS") return res.status(204).end();

  const INTERNAL_TOKEN = process.env.INTERNAL_API_TOKEN;
  const token = req.headers["x-internal-token"];
  if (!INTERNAL_TOKEN || token !== INTERNAL_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const blobToken = process.env.BCBLOB_READ_WRITE_TOKEN;

  if (req.method === "GET") {
    let content = await readPlaybook(blobToken);
    // Seed blob with default content on first load
    if (!content) {
      content = DEFAULT_CONTENT;
      try {
        if (blobToken) {
          await put(BLOB_KEY, content, { access: "public", addRandomSuffix: false, contentType: "text/markdown", token: blobToken });
        }
      } catch { /* seed failed — still return default content */ }
    }
    return res.status(200).json({ content });
  }

  if (req.method === "POST") {
    const { content } = req.body || {};
    if (!content) return res.status(400).json({ error: "content required" });
    if (!blobToken) return res.status(500).json({ error: "BCBLOB_READ_WRITE_TOKEN not set" });
    await put(BLOB_KEY, content, { access: "public", addRandomSuffix: false, contentType: "text/markdown", token: blobToken });
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
