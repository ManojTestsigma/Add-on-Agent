# Testsigma Revenue Intelligence Hub — Claude Code Guide

A React superapp deployed on Vercel. Sales, CSM, and admin tools — each "app" is one `.jsx` file in `src/apps/`.

**Live URL:** https://battlecard-nine.vercel.app
**Stack:** React 18.2, React Router v6, Vercel serverless functions
**AI:** Claude Sonnet 4.6 via `/api/claude`, Claude Haiku 4.5 for fast scoring

---

## Critical build rule

`CI=true` on Vercel — ESLint unused-variable warnings are **hard build errors**. Always run `npm run build` locally before committing. Never leave unused imports, unused state variables, or unused functions.

All API files must use **ESM** (`export default async function handler`), not CJS (`module.exports`). Exception: `api/analytics.js` uses CJS — do not change it.

---

## File structure

```
src/
  App.jsx             ← Router + hackathon auto-registration. Add import + <Route> for every new core app.
  Home.jsx            ← Home screen card grid. Add entry to APP_MAP for every new core app.
  AppNav.jsx          ← Top nav bar. Add entry to NAV_GROUPS for every new core app.
  auth.js             ← getUserName(), tier helpers, spoof mode
  firebase.js         ← Firebase config & Google OAuth init
  hackathon-apps.js   ← Hackathon app registry (auto-registers routes + home cards)
  GlobalStyles.jsx    ← Global CSS reset
  useHistory.js       ← History management hook
  apps/
    AMA.jsx
    Account360.jsx
    Analytics.jsx
    AttiveKB.jsx
    CoachingDashboard.jsx
    ColdCall.jsx
    Competition.jsx
    ContentReview.jsx
    CustomerHealth.jsx
    DemoPrep.jsx
    Docs.jsx
    FunnelAnalysis.jsx
    HallOfFame.jsx
    History.jsx
    HotAccounts.jsx
    KnowledgeBase.jsx
    MarketingOS.jsx
    NarrativeGenerator.jsx
    NewColdCall.jsx
    Onboarding.jsx
    UserGroups.jsx
    hackathon/
      _TEMPLATE.jsx       ← Copy this to create a new hackathon app
      ROICalculator.jsx
      AIVisibilityTracker.jsx
    marketing/
      AdCopy.jsx
      BlogWriter.jsx
      CampaignPlanner.jsx
      CaseStudy.jsx
      ContentRepurpose.jsx
      EmailDraft.jsx
      EventPrep.jsx
      FeedbackLoop.jsx
      LandingPage.jsx
      SocialStudio.jsx

api/
  claude.js           ← Claude AI proxy (streaming + JSON)
  gong.js             ← Gong call intel for a specific account
  gong-calls.js       ← List recent Gong calls
  gong-scorecards.js  ← Gong scorecard data
  coach.js            ← Score a Gong call with Claude Haiku
  custify.js          ← Custify customer/CSM data
  customer-health.js  ← Customer health data (Custify + G2 + Attive)
  analytics.js        ← Usage logging (Vercel Blob + Google Sheet history) — CJS
  g2.js               ← G2 buyer intent (all accounts)
  g2-competitor.js    ← G2 competitor comparison data
  g2-ratings.js       ← G2 ratings data
  gamma.js            ← Gamma presentation generator
  search.js           ← News/review search via Claude
  feedback.js         ← Field feedback submission
  auth.js             ← Password check endpoint (legacy)
  attive-data.js      ← Attive test coverage data
  attive-pdf.js       ← Fetch and parse Attive PDF attachments
  attive-poll.js      ← Polls Slack thread for Attive replies
  attive-sync.js      ← Attive data sync
  slack.js            ← Slack event handler (reactions, slash commands)
  slack-digest.js     ← Hot accounts intent digest (G2 + Factors + HubSpot)
  hall-of-fame.js     ← Hall of Fame Gong auto-pull + reactions
  account-360.js      ← Unified account intelligence (HS + Gong + G2 + Factors)
  content-review.js   ← Content review handler
  ama.js              ← AMA: account context (Attive + Gong) or Claude web search
  demo-prep.js        ← Demo prep brief generation
  event-prep.js       ← Event prep brief generation
  job-signals.js      ← Scan job listings for competing tool signals
  kb.js               ← Fetch shared knowledge base
  kb-admin.js         ← Update claude-core.md knowledge base
  kb-intel.js         ← Slack intel capture + summarise (weekday cron)
  history.js          ← Query usage history
  narrative-pptx.js   ← Generate PowerPoint narrative deck
  onboarding.js       ← Onboarding flow handler
  salesforce.js       ← Salesforce CRM data
  user-groups.js      ← User → tier mappings (CRUD)
```

---

## Adding a hackathon app (2 steps)

### 1. Create `src/apps/hackathon/YourApp.jsx`
Copy `src/apps/hackathon/_TEMPLATE.jsx` and rename. Export a default React component.
Use inline styles only — no CSS files, no Tailwind. Import auth from `../../auth`.

### 2. Register in `src/hackathon-apps.js`
Add ONE line to the bottom of the array (above the comment marker):
```js
  { id: "your-app-id", emoji: "🚀", label: "Your App Name", description: "One sentence.", component: () => import("./apps/hackathon/YourApp") },
```

That's it. Routes and home screen registration happen automatically.
The app appears under the Hackathon section when visiting `?hackathon=true`.

**Do NOT edit** `Home.jsx`, `App.jsx`, or `AppNav.jsx` for hackathon apps.

---

## Adding a core app (4 steps — not for hackathon)

### 1. Create `src/apps/YourApp.jsx`
Export a default React component. Use inline styles only — no CSS files, no Tailwind.

### 2. Register in `src/Home.jsx`
Add to the `APP_MAP` object:
```js
{
  id: "your-app-id",        // kebab-case, matches the route path
  emoji: "🚀",
  label: "Your App Name",
  description: "One sentence.",
  tier: "sales",            // "sales" | "csm" | "admin" | "marketing" | "spear" | "manager" | "ceo_office"
  path: "/your-app-id",
}
```

### 3. Add route in `src/App.jsx`
```jsx
import YourApp from "./apps/YourApp";
// inside <Route element={<AppLayout />}>:
<Route path="/your-app-id" element={<Guard tier="sales"><YourApp /></Guard>} />
```

### 4. Add nav item in `src/AppNav.jsx`
```js
{ id: "your-app-id", label: "🚀 Your App", tier: "sales" }
```
Admin-only items are hidden from non-admins automatically — just set `tier: "admin"`.

---

## Auth

```js
import { getUserName } from "../auth";
const name = getUserName(); // from localStorage — always call this, never hardcode

// Check tier in sessionStorage:
const tiers   = JSON.parse(sessionStorage.getItem("ts_tiers") || "[]");
const isAdmin  = tiers.includes("admin");
const hasSales = tiers.includes("sales");
```

Tiers are fetched from `/api/user-groups` and cached in `sessionStorage`. Managed via the Admin → User Access UI — no passwords needed.

---

## Analytics logging

Fire-and-forget on every meaningful user action:
```js
import { getUserName } from "../auth";

fetch("/api/analytics", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    tab: "YourAppName",
    row: { Timestamp: new Date().toISOString(), User: getUserName() || "Unknown", Input: "the query" },
  }),
}).catch(() => {});
```

---

## Design system

All new apps use a **light cream theme** (matching the existing apps). Use these values:

```js
// Background / surfaces
"#F5F2EE"   // page background
"#FAFAF8"   // input background, secondary surface
"#fff"      // card background

// Text
"#1A1916"   // primary text
"#5A5650"   // secondary text
"#9C978D"   // muted / labels
"#B0A89E"   // very muted / placeholders

// Borders
"#E5E1D8"   // standard border
"#F0EDE8"   // subtle border

// Accent (orange — primary action)
"#D94F0A"   // buttons, active states
"#B45309"   // secondary accent (amber)
"#FEF3EE"   // orange tint background
"#F5C9B3"   // orange border

// Status
"#059669" / "#F0FDF4" / "#BBF7D0"   // green / success
"#DC2626" / "#FEF2F2" / "#FECACA"   // red / error
"#D97706" / "#FFFBEB" / "#FDE68A"   // amber / warning
"#0284C7" / "#F0F9FF" / "#BAE6FD"   // blue / info
"#7C3AED" / "#F5F3FF" / "#DDD6FE"   // purple
```

Font: `Inter, sans-serif`. Use inline styles only.

Loading spinner pattern:
```css
@keyframes spin { to { transform: rotate(360deg) } }
.spinner { width:18px; height:18px; border:2.5px solid #E5E1D8; border-top-color:#D94F0A; border-radius:50%; animation:spin .75s linear infinite; }
```

---

## Available APIs

### Claude AI
```js
// JSON response
const r = await fetch("/api/claude", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ system: "...", user: "...", max_tokens: 800 }),
}).then(r => r.json());

// Streaming (text appears word by word)
const res = await fetch("/api/claude", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ system: "...", user: "...", stream: true }),
});
const reader = res.body.getReader();
const dec    = new TextDecoder();
let buf = "";
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buf += dec.decode(value, { stream: true });
  const lines = buf.split("\n"); buf = lines.pop() || "";
  for (const line of lines) {
    if (!line.startsWith("data:")) continue;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") continue;
    try { const p = JSON.parse(data); if (p.delta?.text) setText(t => t + p.delta.text); } catch {}
  }
}
```

### Gong — account call intel
```js
const d = await fetch(`/api/gong?account=Acme+Corp&days=90`).then(r => r.json());
// d.found, d.callCount, d.preFilled: { painPoints, competitors[], objections, contactName, contactRole, useCaseFocus, dealContext, rawSummary }
```

### Gong — recent calls list
```js
const d = await fetch("/api/gong-calls?days=90&limit=50").then(r => r.json());
// d.calls: [{ id, title, started, duration, repName }]
```

### Account 360 — unified pre-call intel
```js
const d = await fetch(`/api/account-360?q=stripe.com`).then(r => r.json());
// d: { companyName, domain, brief (Claude summary), hs, gong, g2, factors }
// hs: { found, name, domain, industry, size, owner, deals[], contacts[] }
// gong: { found, callCount, calls[], recentThemes }
// g2: { found, buyingStage, activityLevel, pricingViews, competitors[], lastSeen }
// factors: { found, totalEvents, pages[], campaigns[], lastSeen }
```

### Hot Accounts / Slack Digest
```js
// Preview (all ranked accounts, no Slack post)
const d = await fetch("/api/slack-digest?preview=true").then(r => r.json());
// d.accounts: [{ name, domain, score, buyingStage, repName, hasDeal, signals[], pageDetail, factorsPages[], campaigns[] }]

// Send top 10 to Slack
await fetch("/api/slack-digest", { method: "POST" });
```

### Custify — customer data
```js
const d = await fetch("/api/custify").then(r => r.json());
// d.companies: [{ name, domain, plan, arr, arrLabel, renewalDate, csm, healthScore, lifecycleStage, churned }]
```

### G2 — buyer intent (all accounts)
```js
const d = await fetch("/api/g2").then(r => r.json());
// d.byDomain: { "acme.com": { accountName, activityLevel, buyingStage, totalPageviews, lastSeen, signals[] } }
```

### Search — news and reviews
```js
const d = await fetch("/api/search", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ company: "Acme Corp", city: "Austin", country: "US" }),
}).then(r => r.json());
// d.news: [{ title, url, age, description }]
```

### AMA — account context
```js
const d = await fetch("/api/ama", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ accountName: "Acme Corp", question: "What are their pain points?", messages: [] }),
}).then(r => r.json());
// d.answer (string), d.sources: { gong, attive }
```

### Demo Prep — brief generation
```js
const d = await fetch("/api/demo-prep", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ accountName: "Acme Corp", domain: "acme.com" }),
}).then(r => r.json());
// d.brief (Claude summary), d.hs, d.gong, d.g2
```

### Job Signals — hiring intelligence
```js
const d = await fetch("/api/job-signals", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ companies: ["Acme Corp", "Beta Inc"] }),
}).then(r => r.json());
// d.results: [{ company, signals[], jobCount, tools[] }]
// Uses Claude web search — max 45s per company
```

### Narrative — generate a PowerPoint deck
```js
const d = await fetch("/api/narrative-pptx", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ accountName: "Acme Corp", context: "..." }),
}).then(r => r.json());
// d.url — download URL for generated .pptx
```

### Gamma — generate a deck
```js
const { generationId } = await fetch("/api/gamma", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ deckTitle: "...", accountName: "...", slides: [{ num:1, title:"...", body:"..." }] }),
}).then(r => r.json());

// Poll until ready
let url = null;
while (!url) {
  await new Promise(r => setTimeout(r, 3000));
  const s = await fetch(`/api/gamma?id=${generationId}`).then(r => r.json());
  if (s.gammaUrl) url = s.gammaUrl;
}
```

---

## Environment variables (set in Vercel)

### Backend (API)

| Variable | Used by |
|---|---|
| `ANTHROPIC_KEY` | All Claude calls |
| `GONG_ACCESS_KEY` + `GONG_SECRET` | Gong APIs |
| `HUBSPOT_TOKEN` | Account 360, Hot Accounts |
| `G2_API_TOKEN` | G2 intent, Hot Accounts |
| `FACTORS_API_KEY` | Factors website journey |
| `SLACK_BOT_TOKEN` | Slack digest, feedback, Attive pings |
| `SLACK_DIGEST_CHANNEL` | Slack digest channel (e.g. `#intent-alerts`) |
| `APP_URL` | Links in Slack messages |
| `CUSTIFY_API_KEY` | Custify customer data |
| `CUSTIFY_API_URL` | Custify endpoint (e.g. `https://us.api.custify.com`) |
| `ATTIVE_*` | Attive test coverage |
| `GAMMA_API_KEY` | Gamma deck generation |
| `BCBLOB_READ_WRITE_TOKEN` | Vercel Blob storage |
| `INTERNAL_API_TOKEN` | Internal auth between frontend ↔ API |
| `RESEND_API_KEY` | Transactional email (feedback) |
| `NOTIFY_EMAIL` | Where feedback emails go |
| `GITHUB_TOKEN` | Posts feedback as GitHub issues |
| `GITHUB_REPO` | Target repo for feedback issues (e.g. `narain-testsigma/sdr-navigator`) |
| `SHEET_WEBHOOK_URL` | Google Sheets webhook for analytics |
| `SHEET_SECRET` | Shared secret for analytics webhook |

### Frontend (React — prefix `REACT_APP_`)

| Variable | Used by |
|---|---|
| `REACT_APP_FIREBASE_API_KEY` | Firebase project API key |
| `REACT_APP_FIREBASE_AUTH_DOMAIN` | e.g. `your-project.firebaseapp.com` |
| `REACT_APP_FIREBASE_PROJECT_ID` | Firebase project ID |
| `REACT_APP_FIREBASE_APP_ID` | Firebase app ID |
| `REACT_APP_INTERNAL_API_TOKEN` | Same value as `INTERNAL_API_TOKEN` above |

> **Note:** `REACT_APP_*` variables are baked into the frontend bundle at build time. Changing them requires a redeploy.

---

## Vercel Blob (storage)

Used for persisting data across requests (analytics logs, Hall of Fame reactions, etc.):
```js
import { list, put } from "@vercel/blob";

// Read
const { blobs } = await list({ prefix: "my-key/" });
const existing  = blobs[0] ? await fetch(blobs[0].url).then(r => r.json()) : [];

// Write (fixed key — overwrites previous)
await put("my-key/data.json", JSON.stringify(data), { access: "public", addRandomSuffix: false });
```

---

## Conventions

- **One file per app.** All logic for an app lives in `src/apps/YourApp.jsx`.
- **Inline styles only.** No external CSS files or libraries.
- **Always import `getUserName`** and log analytics on meaningful actions.
- **Run `npm run build` before every commit.** Unused vars = build failure on Vercel.
- **API files = ESM** (`export default async function handler`). Exception: `analytics.js` (CJS).
