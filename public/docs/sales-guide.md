# Sales Enablement Owner Guide — Revenue Intelligence Hub

**Your role:** Translate what the GTM team needs into working tools. You are the product manager, requirements writer, and quality reviewer — Claude AI is the builder. Together you can ship a new app in under a day.

You don't need to write code. You need to know what problem to solve and how to describe it clearly.

---

## Your mental model

Every app in the hub follows the same pattern:

```
A rep has a repetitive, manual task
        ↓
You describe what they need clearly (inputs → output)
        ↓
Claude builds it
        ↓
You review it in the browser
        ↓
Rev Ops pushes it live
        ↓
Your team uses it
```

The faster you can describe the problem, the faster the solution appears.

---

## How to request a new app

**Step 1: Define the job**
Answer these three questions:
- Who uses this? (AE, SDR, CSM, all of sales?)
- What do they type in / provide?
- What do they get back?

**Example — good brief:**
> "AEs need to see a quick company overview before jumping on a call. They type in a company name. They should see: the company's industry, what Gong says about past calls with them, and any G2 buying signals. Output should be a one-page brief they can read in 30 seconds."

**Step 2: Open Claude Code** (Narain will set this up for you)
Type your brief in plain English. Claude will ask clarifying questions if needed, then build the app.

**Step 3: Review in the browser**
Claude will tell you when it's ready to preview. Open the URL and test it with real data.

**Step 4: Approve and hand to Rev Ops**
When it looks right, tell Rev Ops to push it. It's live within 2 minutes.

---

## What data sources you can build on

These are already connected — you can ask Claude to use any of them in a new app:

| Source | What you can do with it |
|---|---|
| **Gong** | Pull call summaries, themes, objections, deal context for any account |
| **G2** | Show who's showing buying intent right now, what they're researching, who's comparing competitors |
| **Attive** | Show a prospect's current test coverage and QA maturity via Slack bot |
| **Custify** | Customer health scores, renewal dates, ARR, CSM owners, license and usage data |
| **HubSpot** | Deal stage, contacts, company information from CRM |
| **Claude AI** | Summarise, score, rewrite, generate — anything language-based, including live web search |
| **Slack** | Send automated digests or alerts to any channel |

**What you can ask for:**
- "Build an app that pulls Gong data for an account and gives me a one-paragraph call intro"
- "Build a tool where I paste a job description and it tells me how Testsigma maps to their QA needs"
- "Build a weekly digest that Slack-posts the top 5 accounts showing G2 intent"
- "Build a renewal prep sheet for CSMs — pull Custify health + Gong themes into a single view"

---

## What's already built (so you don't rebuild it)

| App | What it already does |
|---|---|
| 📞 **Cold Call** | Real-time call intel — Gong + live news + objection handles |
| ⚔️ **Competition Intel** | Battlecards for all major competitors (Selenium, Cypress, Tosca, Provar, UFT, etc.) |
| ✍️ **Content Review** | Brand + messaging critique with rewrites |
| 🎯 **Demo Prep** | Full presales narrative from Gong + Attive |
| 💬 **AMA** | Ask anything about any account — Attive CRM intel + Gong context + Claude answers. Supports follow-up questions. Returns formatted tables where relevant. Suggested prompt groups (Account Prep, Competitive, Customer Proof, Product). |
| 📚 **Learn** | Guided prompt library — sample prompts grouped by use case to help reps get the most out of the platform |
| 💚 **Customer Health** | Full CSM command centre — Accounts, Usage, Renewals, Dashboard, Signals tabs. Quarterly renewal timeline with account cards, G2 competitor activity, hiring intelligence, signal filter pills. |
| 🔍 **Account 360** | Unified pre-call view — Gong + G2 + Attive + HubSpot |
| 🔥 **Hot Accounts** | G2 intent ranked, with daily Slack digest |
| 🏆 **Hall of Fame** | Best calls and wins — pulled from Gong |
| 📈 **Analytics** | Usage dashboard — who uses what, when |
| 👥 **User Access** | Add/remove team members and assign access tiers |
| 🧠 **Knowledge Base** | View and edit the shared knowledge base powering AMA and Claude tools |

Before requesting a new app, check whether one of these already covers the need, or whether an existing app just needs a new section added.

---

## App-by-app usage guide

### 💬 AMA (Ask Me Anything)
**Who uses it:** AEs, CSMs, SDRs before and during account conversations.

**How to use it:**
1. Type an account name in the search box — it auto-completes from your CRM
2. Ask your question in plain English (e.g. "What are their main pain points?" or "Who are the key stakeholders?")
3. AMA pings Attive with the account name + question, polls for the reply, and synthesises it with any Gong call context
4. Follow-up questions work — just keep typing in the same session

**Suggested prompt groups shown in the UI:**
- **Account Prep** — stakeholders, pain points, strategic context
- **Competitive** — what tools they use, switching cost, objection handles
- **Customer Proof** — relevant case studies and win stories
- **Product** — how Testsigma maps to their QA environment

**Tips:**
- If AMA returns "No CRM Record Found", Attive may store the account without spaces (e.g. "State Farm" → try "Statefarm")
- Results stream in real time — you don't need to wait for the full response

---

### 📚 Learn
**Who uses it:** New reps getting onboarded, existing reps who want to get more out of the platform.

**How to use it:** Browse prompt examples grouped by category. Click any prompt to copy it or jump directly into AMA with it pre-filled.

**Use in onboarding:** Walk new hires through Learn first — it teaches them what the platform can do by showing real prompts with real output examples.

---

### 💚 Customer Health (for CSMs)
**Who uses it:** CSMs managing a portfolio of accounts.

**Five tabs:**

**Accounts** — your main list. Filter by health score, sort by ARR/renewal/last touch, search by name. Click any account to open a detail drawer with all metrics, G2 signals, and Gong call history on demand.

**Usage** — who's actually using the product. Sortable table with active users (30d and 7d), licenses, adoption rate (users ÷ licenses), and days since last activity. Filter to Zero Usage / Low Adoption / Healthy. Summary cards at top show ARR at risk from zero-usage paying accounts.

**Renewals** — quarterly planning. Select a quarter (or "Overdue"). See:
- Summary stats (ARR at stake, accounts at risk, accounts with signals)
- Timeline strip with a dot per account at their exact renewal date — coloured by health, glowing if they have concerns
- Account cards with renewal countdown + "Areas of concern" chips

**Dashboard** — portfolio overview. Health breakdown, renewal pipeline by bucket, top usage accounts, zero-usage alert, G2 competitor activity card (customers comparing you to rivals right now), and Hiring Intelligence (scans top accounts for job postings seeking expertise in Provar, Tosca, Selenium, Playwright, etc. — a leading indicator of tool switching).

**Signals** — everything that needs attention. Filter pills: Unpaid / Overdue / Renewal / G2 Activity / Low Usage / No CSM Touch. Each pill shows a live count. Click a signal to open that account.

**CSM filter** — top right of every tab. Filter to your own accounts in one click.

---

## How to think about good app requests

**Good apps have:**
- One clear job (not five things in one)
- A defined user (not "everyone")
- A specific input and a specific output
- Data that already exists in our connected sources

**Watch out for:**
- Vague asks ("make something that helps sales") — spend 10 minutes narrowing it first
- Apps that duplicate work already done — check the list above
- Requests for data we don't have connected yet — these need Rev Ops to first get the API key

---

## Managing the app roadmap

Keep a simple list with three columns:

| Idea | Status | Notes |
|---|---|---|
| AI usage data in Customer Health | Backlog | Need product API or data export |
| Test case / execution counts per account | Backlog | Need data source confirmation |
| Competitive alert when rep mentions competitor on Gong | Backlog | Needs Gong webhook |

Share this list with your team and Narain weekly.

---

## Driving adoption

Once an app is live, your job is to make sure people actually use it.

**Playbook:**
1. **Demo it in team call** — live walkthrough, real data, real account
2. **Tie it to a workflow** — "Before every cold call, run this"
3. **Check the analytics** — go to the Analytics app weekly, see who's using it
4. **Follow up with non-users** — personal message, offer to walk them through it
5. **Collect feedback** — what's missing? What's confusing? Feed it back into the next version

**The Analytics dashboard shows you:**
- Which apps are used most
- Which reps are using the tools (and which aren't)
- Usage trends week over week

Use this data in your QBRs and team meetings.

---

## Training your team on a new app

For each new app, prepare:
1. **A 2-minute demo** — show the input, show the output, explain what to do with it
2. **One workflow instruction** — "Here's exactly when you'd use this and how"
3. **A real example** — use a real account name so it feels immediate

Keep it simple. The tools are designed to be self-explanatory — if you need a long explanation, the app needs to be improved.

---

## Working with Claude Code (your AI builder)

When you open Claude Code, you're talking to an AI that already knows everything about how this platform is built. You can have a conversation with it, just like Slack — but the output is a working app.

**Tips for getting good results:**
- Be specific about the user and their workflow
- Describe the output format you want ("a bullet list", "a table", "a paragraph summary")
- If the first version isn't right, just describe what's wrong — Claude will fix it
- You can ask "what data do we have available for X?" and it will tell you

**What you don't need to do:**
- Write any code
- Understand how the code works
- Manage deployments (that's Rev Ops)

**What you do need to do:**
- Test every app with real data before it goes live
- Make sure the output is actually useful for the rep
- Sign off before Rev Ops pushes it
