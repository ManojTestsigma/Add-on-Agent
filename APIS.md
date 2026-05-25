# API Cheat Sheet

All APIs are Vercel serverless functions in `/api/`. Call them with `fetch()` from your React component. No API keys needed — they're already configured in Vercel.

---

## 🤖 Claude AI — `/api/claude`
Ask Claude anything. Returns text, JSON, or streams word-by-word.

```js
// Simple — returns { raw: "..." } or parsed JSON
const res = await fetch("/api/claude", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    system: "You are a Testsigma sales assistant. Be concise.",
    user:   "What are 3 objections to Testsigma vs Katalon?",
    max_tokens: 500,
  }),
}).then(r => r.json());

console.log(res.raw); // → "1. Price — Katalon has a free tier..."
```

**Ask Claude to return structured JSON:**
```js
body: JSON.stringify({
  system: "Reply ONLY with valid JSON. No explanation.",
  user: `Score this deal 1-10 and explain why: ${accountInfo}`,
  max_tokens: 300,
})
// Returns the parsed object directly
```

---

## 📞 Gong — call intel for an account — `/api/gong`
Pulls the last 5 call transcripts for an account and extracts structured intel.

```js
const res = await fetch(`/api/gong?account=Acme Corp&days=90`).then(r => r.json());

if (res.found) {
  console.log(res.callCount);              // 4
  console.log(res.preFilled.painPoints);   // "Slow release cycles..."
  console.log(res.preFilled.competitors);  // ["Katalon", "Selenium"]
  console.log(res.preFilled.contactName);  // "John Smith"
  console.log(res.preFilled.dealContext);  // "They're mid-eval..."
} else {
  // No calls found for this account
}
```

---

## 📋 Gong — list recent calls — `/api/gong-calls`
Returns a list of recent calls with rep names. Good for leaderboards and Hall of Fame.

```js
const res = await fetch("/api/gong-calls?days=90&limit=50").then(r => r.json());

res.calls.forEach(call => {
  console.log(call.title);    // "Acme Corp - Discovery"
  console.log(call.repName);  // "Priya S."
  console.log(call.duration); // 2700 (seconds)
  console.log(call.started);  // "2025-03-15T10:30:00Z"
  console.log(call.id);       // use this with /api/coach
});
```

---

## 🏆 Gong — score a call — `/api/coach`
Passes a Gong transcript through Claude and scores it against the Testsigma playbook.

```js
const res = await fetch("/api/coach", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    callId: call.id,      // from /api/gong-calls
    title:  call.title,
    rep:    call.repName,
  }),
}).then(r => r.json());

if (!res.skip) {
  console.log(res.rating);    // "Strong" or "Solid"
  console.log(res.category);  // "Objection Handle" | "Discovery" | "Close" | "Overall"
  console.log(res.keyMoment); // "When the prospect raised pricing..."
  console.log(res.pullQuote); // Direct quote from the transcript
}
```

---

## 💚 Custify — customer data — `/api/custify`
All active Testsigma customers with health scores, ARR, renewal dates, and CSM names.

```js
const res = await fetch("/api/custify").then(r => r.json());

res.companies.forEach(company => {
  console.log(company.name);          // "Acme Corp"
  console.log(company.arr);           // 120000
  console.log(company.arrLabel);      // "$120K"
  console.log(company.renewalDate);   // "2025-09-01T00:00:00Z"
  console.log(company.csm);           // "Ravi Kumar"
  console.log(company.healthScore);   // 72 (0–100, or null)
  console.log(company.lifecycleStage);// "active"
  console.log(company.plan);          // "Enterprise"
});
```

---

## 🔥 G2 — buyer intent — `/api/g2`
Companies that have been on the Testsigma G2 page recently. Great for hot lead alerts.

```js
const res = await fetch("/api/g2").then(r => r.json());

Object.values(res.byDomain).forEach(account => {
  console.log(account.accountName);    // "Acme Corp"
  console.log(account.activityLevel);  // "High" | "Medium" | "Low"
  console.log(account.buyingStage);    // "Evaluating"
  console.log(account.totalPageviews); // 14
  console.log(account.lastSeen);       // "Mar 28"
  account.signals.forEach(s => {
    console.log(s.type);       // "pricing_view" | "competitor_comparison"
    console.log(s.competitor); // "Katalon" (or null)
  });
});
```

---

## 🕵️ G2 — competitor intent — `/api/g2-competitor`
Companies actively comparing Testsigma to competitors on G2.

```js
const res = await fetch("/api/g2-competitor").then(r => r.json());
// Same shape as /api/g2 — signals are competitor-focused
```

---

## 📰 Search — news and reviews — `/api/search`
Uses Claude with web search to find recent news or reviews about any company.

```js
// Recent news (last 60 days)
const news = await fetch("/api/search", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ company: "Acme Corp", city: "Austin", country: "US" }),
}).then(r => r.json());

// G2/Capterra reviews and complaints
const reviews = await fetch("/api/search", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ company: "Katalon", type: "reviews" }),
}).then(r => r.json());

news.news.forEach(item => {
  console.log(item.title);       // "Acme raises $50M..."
  console.log(item.url);         // link to article
  console.log(item.age);         // "2 days ago"
  console.log(item.description); // summary
});
```

---

## 📊 Analytics — log an event — `/api/analytics`
Logs to the Testsigma Google Sheet. Always add this so we can see who's using your app.

```js
// Fire and forget — put this after every main action
fetch("/api/analytics", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    tab: "YourAppName",   // ← your app name, appears as a tab in the sheet
    row: {
      Timestamp: new Date().toISOString(),
      User:      getUserName(),
      // Add any other fields relevant to your app:
      Company:   "Acme Corp",
      Action:    "scored_deal",
    },
  }),
}).catch(() => {}); // never let this break the UI
```

---

## 🎨 Gamma — generate a presentation — `/api/gamma`
Creates a Testsigma-branded Gamma deck from slide data. Returns a shareable URL.

```js
// Step 1: kick off generation
const { generationId } = await fetch("/api/gamma", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    deckTitle: "Acme Corp — Testsigma Proposal",
    accountName: "Acme Corp",
    slides: [
      { num: 1, title: "The Problem",   body: "Manual testing takes 40% of sprint time..." },
      { num: 2, title: "The Solution",  body: "Testsigma automates web, mobile, and API..." },
      { num: 3, title: "Proof",         body: "Saved 530K test maintenance hours globally..." },
    ],
  }),
}).then(r => r.json());

// Step 2: poll until ready
let gammaUrl = null;
while (!gammaUrl) {
  await new Promise(r => setTimeout(r, 3000));
  const status = await fetch(`/api/gamma?id=${generationId}`).then(r => r.json());
  if (status.gammaUrl) gammaUrl = status.gammaUrl;
}

window.open(gammaUrl, "_blank"); // open the deck
```

---

## Quick reference

| API | Method | Best for |
|-----|--------|----------|
| `/api/claude` | POST | AI text, scoring, extraction |
| `/api/gong` | GET | Account call history |
| `/api/gong-calls` | GET | Recent calls list |
| `/api/coach` | POST | Score a specific call |
| `/api/custify` | GET | Customer health & renewals |
| `/api/g2` | GET | Buyer intent signals |
| `/api/g2-competitor` | GET | Competitor comparisons |
| `/api/search` | POST | Company news & reviews |
| `/api/analytics` | POST | Log usage |
| `/api/gamma` | POST + GET | Generate a deck |
