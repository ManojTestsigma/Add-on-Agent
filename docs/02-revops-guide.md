# Rev Ops Owner Guide — Revenue Intelligence Hub

**Your role:** Keep the lights on. You own the infrastructure — GitHub, Vercel, API connections, and user access. You don't need to write code to do this job effectively.

---

## The three tools you'll work with

### 1. GitHub (code storage)
Think of GitHub as a **Google Drive for code**. Every change to the platform is saved here before it goes live. You'll mostly use **GitHub Desktop** — a simple visual app — to push changes that have been prepared by Claude or the Sales Enablement team.

**Your main action:** Click **"Push origin"** in GitHub Desktop after changes are ready.

You won't write code. You just approve and push what's been built.

---

### 2. Vercel (deployment + hosting)
Vercel is where the app lives. Every time code is pushed to GitHub, Vercel automatically picks it up and deploys the new version — usually within 2 minutes.

**Login:** vercel.com (ask Narain for access)

**Things you'll do in Vercel:**
- Check if a deployment succeeded or failed
- Add or update API keys (called "Environment Variables")
- View logs if something breaks

**How to check a deployment:**
1. Go to vercel.com → your project → "Deployments"
2. The latest deployment should show a green ✓
3. If it shows red ✗, there's an error — click to see what went wrong

---

### 3. The User Access app (inside the hub itself)
This is the main thing you'll use day-to-day. It lives at:
**https://battlecard-nine.vercel.app** → sign in as admin → User Access

**What you can do:**
- Add a new team member and assign their access tier (Sales, CSM, or Admin)
- Remove someone who has left
- Upgrade someone from Sales to CSM or Admin
- Spoof any user to see exactly what they see (useful for troubleshooting)

**How to add a user:**
1. Go to the User Access page
2. Enter their full @testsigma.com email address
3. Select their tier (Sales / CSM / Admin)
4. Click Add — they can sign in immediately

> **Note:** Everyone with a @testsigma.com Google account can sign in automatically at the Sales tier. You only need to manually add people who need CSM or Admin access.

**Access tiers:**

| Tier | What they can see |
|---|---|
| **Sales** | Cold Call, Competition Intel, Content Review, Demo Prep, AMA, Learn |
| **CSM** | Everything Sales sees + Customer Health (all five tabs) |
| **Admin** | Everything, including Analytics, User Access, Knowledge Base, Hot Accounts, Account 360, Hall of Fame |
| **Spear** | AMA only (Spear Growth agency) |

**Request Access:** If a user signs in but has no tier assigned, they see a "Request Access" button. Clicking it pings `#battlecard-deploy-feedback` in Slack with their name and email. You'll get notified — add them in User Access when you see it.

---

## Environment Variables (API Keys)

These are the passwords that let the platform talk to external services (Gong, G2, Slack, Custify, etc.). They're stored securely in Vercel — never in the code itself.

**How to add or update an API key:**
1. Go to vercel.com → your project → **Settings** → **Environment Variables**
2. Click **Add New**
3. Enter the variable name exactly as shown below
4. Paste the value
5. Make sure **Production** is checked
6. Click **Save**
7. **Re-deploy** for it to take effect (go to Deployments → click the three dots on the latest → Redeploy)

**Current environment variables:**

| Variable Name | What it connects to | Who to contact if it breaks |
|---|---|---|
| `ANTHROPIC_KEY` | Claude AI (the brain of every app + web search) | Narain |
| `GONG_ACCESS_KEY` + `GONG_SECRET` | Gong — call recordings and intel | Gong admin |
| `G2_API_TOKEN` | G2 — buyer intent signals | G2 admin |
| `FACTORS_API_KEY` | Factors — website visitor data | Factors admin |
| `SLACK_BOT_TOKEN` | Slack — sends digests, AMA pings, access alerts | Slack admin |
| `SLACK_SIGNING_SECRET` | Validates Slack event payloads | Slack admin |
| `CUSTIFY_API_KEY` | Custify — customer health and usage data | CSM team |
| `CUSTIFY_API_URL` | Custify endpoint URL | Set to `https://us.api.custify.com` |
| `HUBSPOT_TOKEN` | HubSpot CRM — deal and contact data | RevOps / Narain |
| `ATTIVE_API_KEY` | Attive — test coverage data | Narain |
| `BCBLOB_READ_WRITE_TOKEN` | Internal storage (analytics logs, KB, user groups) | Auto-set by Vercel |
| `INTERNAL_API_TOKEN` | Secures internal API calls | Narain |
| `REACT_APP_INTERNAL_API_TOKEN` | Same — used by the browser frontend | Narain |
| `REACT_APP_FIREBASE_*` | Google sign-in | Narain |
| `SHEET_WEBHOOK_URL` | Google Sheets analytics webhook | Narain |
| `NOTIFY_EMAIL` | Email for feedback notifications | Narain |

> **Rule of thumb:** If an app stops working, check Vercel logs first. 90% of the time it's an expired or missing API key.

---

## The deployment workflow

This is how changes get from Claude's work to your team's screens:

```
Claude writes code → Narain or Sales Enablement reviews it
        ↓
GitHub Desktop shows "X commits ahead of origin"
        ↓
Click "Push origin" in GitHub Desktop
        ↓
Vercel detects the push, starts deploying (2 min)
        ↓
Go to battlecard-nine.vercel.app — changes are live
```

**You don't need to do anything technical.** The only action is "Push origin."

**Build failures:** If Vercel shows a red ✗, the most common cause is an unused variable in the code (Vercel treats ESLint warnings as errors). Share the error log with Narain and it'll be fixed and pushed again.

---

## Monitoring

### Analytics dashboard
**https://battlecard-nine.vercel.app** → Admin → Analytics

Shows you:
- Which apps are being used most
- Which team members are using what
- Usage trends over time

Check this weekly to understand adoption and flag underused tools.

### Vercel logs
If something breaks, go to Vercel → your project → **Logs**. Share a screenshot with Narain if you can't identify the issue.

---

## Common tasks

| Task | Where | How |
|---|---|---|
| Add a new user (CSM/Admin tier) | User Access app | Enter email, select tier, click Add |
| Remove a user | User Access app | Click Remove next to their name |
| Respond to a Request Access ping | Slack `#battlecard-deploy-feedback` → User Access app | See the name/email in Slack, add them in User Access |
| Update an API key | Vercel → Settings → Env Vars | Edit value, save, redeploy |
| Check if latest deploy worked | Vercel → Deployments | Green ✓ = good, Red ✗ = issue |
| Push new changes live | GitHub Desktop | Click "Push origin" |
| See who's using what | Analytics app | Open and review |
| Troubleshoot what a user sees | User Access → Spoof | Click Spoof next to their name |

---

## Who to contact

| Issue | Contact |
|---|---|
| Code errors, new feature requests | Sales Enablement / Narain |
| API key issues for a specific tool | That tool's admin team |
| Firebase / Google sign-in issues | Narain |
| "The whole site is down" | Narain immediately |
