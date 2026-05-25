# Meeting Talking Points + Demo Flow
## Handoff to Sales Enablement & Rev Ops

**Attendees:** Sales Enablement Manager, Rev Ops Manager
**Goal:** Hand off ownership. Both leave knowing what they own, how it works, and what to do next.

---

## Opening (5 min)

**What to say:**

> "I've been building something I want to hand off to you both — and I want to do it properly, not just send a Notion doc. So today we're going to walk through it together, and by the end each of you will know exactly what you own."

> "The platform is live. Real people on our team are already using it. This isn't a prototype — it's in production."

> "Here's the big idea: instead of our reps switching between 6 different tabs before a call — Gong, G2, HubSpot, LinkedIn, our internal playbooks — everything they need is in one place, and Claude AI synthesises it for them in real time."

---

## The platform tour (15–20 min)

Open **https://battlecard-nine.vercel.app** and sign in.

Walk them through in this order:

### 1. Home screen (2 min)
- Show the card grid — "These are all our apps, grouped by team"
- Point to the tier badges — "Access is automatic. Sign in with Google, you get the right level. If someone's not been added yet, they see a Request Access button that pings us in Slack."
- There are currently **12 apps live** across Sales, CSM, and Admin tiers

### 2. AMA — your hero demo (5 min)
- Click into AMA
- Type a **real account name** your audience will recognise
- Ask a question: "What are their main pain points?" or "Are they looking at any competitors?"
- While it streams: "This is pinging our Attive bot, which has CRM intelligence on every account. It also pulls from Gong if we've had calls with them. Claude synthesises everything into an answer."
- Show the suggested prompt groups — Account Prep, Competitive, Customer Proof, Product
- Ask a follow-up question to show the conversation flow

> **Pause here:** "Before this, getting a comprehensive account brief meant digging through multiple systems. Now it's a 30-second conversation."

### 3. Cold Call (2 min)
- Click into Cold Call
- Type the same account name
- "This is optimised for the moment before you dial — faster, more tactical, focused on objection handles."

### 4. Competition Intel (2 min)
- Click into Competition Intel
- Pick a competitor — Selenium or Tosca work well
- Show the battlecard output — "This always reflects our latest positioning."

### 5. Customer Health — CSM demo (4 min)
- Click into Customer Health (requires CSM or Admin tier)
- Show the **Accounts** tab — health badges, ARR, renewals, G2 signals inline
- Click into a renewal-heavy quarter in the **Renewals** tab
  - "This timeline shows every renewal this quarter. Dots glow when there's a concern — competitor activity on G2, unpaid invoices, low usage."
  - "These cards show exactly what the CSM needs to act on before the renewal call."
- Show the **Signals** tab with filter pills — "Unpaid, Overdue, Low Usage, No CSM Touch — everything that needs attention, prioritised."
- Show the **Usage** tab — "This is what CSMs actually care about — who's using the product, adoption rates, ARR at risk."

> "This replaced a weekly manual spreadsheet process."

### 6. Analytics (2 min)
- Click into Analytics (admin required)
- "This shows us who's using what. I can see which apps are getting traction and which reps are actually using the tools."
- "This is what you'll use to track adoption." (directed at Sales Enablement)

### 7. User Access (1 min)
- Click into User Groups
- "This is how we control who sees what. No IT ticket, no spreadsheet." (directed at Rev Ops)
- "If someone joins the CSM team, you add them here. Takes 10 seconds."
- "If you get a Slack ping in #battlecard-deploy-feedback saying someone requested access — that's this page."

---

## Ownership handoff (5 min)

**Say this clearly:**

> "Here's how ownership splits. [Rev Ops name], you own the infrastructure — GitHub, Vercel, the API connections, user access. You don't write code, but you're the one who pushes changes live, keeps the API keys current, and responds to access requests."

> "[Sales Enablement name], you own everything that faces the team — the app roadmap, working with Claude to build new tools, training reps, tracking adoption, and writing the usage guides."

> "Neither of you needs to be technical. The system is designed so that Claude does the technical work. You describe what you need, Claude builds it, you review it, [Rev Ops name] pushes it live."

Hand them their respective guides at this point.

---

## Live build demo (optional but powerful, 10 min)

If you want to show them what the build process looks like:

1. Open Claude Code in your terminal
2. Say something like: *"Add a section to the AMA that shows the account's renewal date and health score from Custify alongside the Attive answer"*
3. Let Claude work — narrate what it's doing
4. Show the result in the browser (if preview server is running)

**What this demonstrates:**
- The build cycle is fast
- You describe in English, Claude writes code
- Sales Enablement can drive this without technical knowledge

> "This is what a workshop with your broader team will look like. They describe the problem, we build the solution, they see it working in the same session."

---

## Q&A prompts (have answers ready)

**"What if Claude builds something wrong?"**
> "You review it before it goes live. Nothing ships without a human saying it's ready. And if something does slip through, it's a 2-minute fix — just describe what's wrong and Claude corrects it."

**"What if an API key expires?"**
> "That's Rev Ops' job — Vercel will show an error in the logs, you update the key in the settings panel, redeploy. Takes 5 minutes."

**"Who's responsible if the whole thing goes down?"**
> "Rev Ops is the first call. Vercel has 99.99% uptime so this is rare. If it's a code issue, Claude can diagnose and fix it. Narain is also available as backup while you get up to speed."

**"How do we decide what to build next?"**
> "Sales Enablement owns the roadmap. Talk to the reps — what's their most manual, repetitive task? That's your next app. Keep a running list and prioritise by impact."

**"Can we connect new data sources?"**
> "Yes. Rev Ops gets the API key, sets it in Vercel, and Sales Enablement describes what to do with the data. We've done this before — it's straightforward."

**"What does the CSM team actually use it for?"**
> "Customer Health is their main tool. The Renewals tab has replaced a manual spreadsheet — CSMs now see a timeline of every renewal this quarter, which accounts have risk signals, and what those signals are, all in one view."

---

## Close (3 min)

> "Here's what I'd like from both of you before end of this week:"

**Rev Ops:**
- Log into Vercel and confirm you have access
- Open GitHub Desktop and confirm you can see the repo
- Add yourself to the User Access panel with admin access

**Sales Enablement:**
- Talk to 3 reps and find out what their most painful manual task is
- Talk to 2 CSMs and find out what they wish Customer Health showed
- Come back with 2–3 app ideas

> "The goal is that by next week, you've both done something independently — Rev Ops has pushed a change live, and Sales Enablement has started scoping the next app."

---

## Participant prework (send this before the session)

Everyone needs to complete these steps **before they arrive**. Budget 30–45 minutes.

### Step 1 — Install Xcode Command Line Tools (Mac only)
1. Open **Terminal** (search for it in Spotlight)
2. Run: `xcode-select --install`
3. A popup dialog will appear on screen — click **Install** (not "Get Xcode")
4. Wait ~5 minutes for it to finish
5. Confirm it worked: run `git --version` — you should see a version number

> This installs git, which is required for everything else to work.

### Step 2 — Create a GitHub account
1. Go to github.com
2. Sign up using your @testsigma.com email
3. Check your email and verify your account
4. Send your GitHub username to Narain — he needs to add you to the repo

### Step 3 — Accept the repo invite
1. You'll get an email from GitHub inviting you to the repo
2. Click **Accept invitation**

### Step 4 — Install GitHub Desktop
1. Go to desktop.github.com
2. Download and install GitHub Desktop
3. Open it → sign in with your GitHub account
4. Go to **File → Clone Repository → URL tab**
5. Paste the repo URL (Narain will send this)
6. Choose where to save it on your laptop → click **Clone**
7. Click the branch dropdown at the top → select `main`

### Step 5 — Install Node.js
1. Go to nodejs.org
2. Click the **LTS** version (the recommended one) → download and install
3. Open Terminal and run: `node --version` — you should see a version number

### Step 6 — Install dependencies
1. Open Terminal
2. Navigate to the repo folder: `cd [path where you cloned the repo]`
3. Run: `npm install`
4. Wait for it to finish (1–2 minutes)

### Step 7 — Test it runs
1. In the same Terminal window run: `npm start`
2. Your browser should open at `http://localhost:3000`
3. You should see the Testsigma Intelligence Hub login screen
4. Sign in with your @testsigma.com Google account

If you get to Step 7 and see the login screen, you're all set.

---

## Appendix: things to have open during the meeting

- [ ] https://battlecard-nine.vercel.app — signed in as admin
- [ ] vercel.com — project dashboard
- [ ] GitHub Desktop — showing the repo
- [ ] Claude Code terminal (if doing the live build demo)
- [ ] The three docs (platform overview, Rev Ops guide, Sales Enablement guide)
- [ ] A real account name ready for the AMA demo
