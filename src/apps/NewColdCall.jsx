import { useState, useCallback, useRef, useEffect } from "react";
import { getUserName } from "../auth";

function logAnalytics(app, user, input) {
  fetch("/api/analytics", { method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ tab: app, row: { Timestamp: new Date().toISOString(), User: user||"Unknown", Input: input } }),
  }).catch(()=>{});
}

// ─── City Data ────────────────────────────────────────────────────
const CITY_DATA = [
  {city:"New York",country:"USA",geo:"NAMER"},{city:"San Francisco",country:"USA",geo:"NAMER"},
  {city:"Los Angeles",country:"USA",geo:"NAMER"},{city:"Chicago",country:"USA",geo:"NAMER"},
  {city:"Austin",country:"USA",geo:"NAMER"},{city:"Seattle",country:"USA",geo:"NAMER"},
  {city:"Boston",country:"USA",geo:"NAMER"},{city:"Atlanta",country:"USA",geo:"NAMER"},
  {city:"Dallas",country:"USA",geo:"NAMER"},{city:"Denver",country:"USA",geo:"NAMER"},
  {city:"Miami",country:"USA",geo:"NAMER"},{city:"Washington DC",country:"USA",geo:"NAMER"},
  {city:"Toronto",country:"Canada",geo:"NAMER"},{city:"Vancouver",country:"Canada",geo:"NAMER"},
  {city:"Montreal",country:"Canada",geo:"NAMER"},
  {city:"London",country:"UK",geo:"EMEA"},{city:"Manchester",country:"UK",geo:"EMEA"},
  {city:"Birmingham",country:"UK",geo:"EMEA"},{city:"Edinburgh",country:"UK",geo:"EMEA"},
  {city:"Berlin",country:"Germany",geo:"EMEA"},{city:"Munich",country:"Germany",geo:"EMEA"},
  {city:"Frankfurt",country:"Germany",geo:"EMEA"},{city:"Zurich",country:"Switzerland",geo:"EMEA"},
  {city:"Paris",country:"France",geo:"EMEA"},{city:"Amsterdam",country:"Netherlands",geo:"EMEA"},
  {city:"Madrid",country:"Spain",geo:"EMEA"},{city:"Barcelona",country:"Spain",geo:"EMEA"},
  {city:"Stockholm",country:"Sweden",geo:"EMEA"},{city:"Copenhagen",country:"Denmark",geo:"EMEA"},
  {city:"Dublin",country:"Ireland",geo:"EMEA"},{city:"Dubai",country:"UAE",geo:"EMEA"},
  {city:"Tel Aviv",country:"Israel",geo:"EMEA"},{city:"Johannesburg",country:"South Africa",geo:"EMEA"},
  {city:"Bangalore",country:"India",geo:"India"},{city:"Mumbai",country:"India",geo:"India"},
  {city:"Delhi",country:"India",geo:"India"},{city:"Hyderabad",country:"India",geo:"India"},
  {city:"Chennai",country:"India",geo:"India"},{city:"Pune",country:"India",geo:"India"},
  {city:"Noida",country:"India",geo:"India"},{city:"Gurgaon",country:"India",geo:"India"},
  {city:"Singapore",country:"Singapore",geo:"APAC"},{city:"Kuala Lumpur",country:"Malaysia",geo:"APAC"},
  {city:"Jakarta",country:"Indonesia",geo:"APAC"},{city:"Bangkok",country:"Thailand",geo:"APAC"},
  {city:"Tokyo",country:"Japan",geo:"APAC"},{city:"Seoul",country:"South Korea",geo:"APAC"},
  {city:"Sydney",country:"Australia",geo:"APAC"},{city:"Melbourne",country:"Australia",geo:"APAC"},
];

function getCitySuggestions(input) {
  if (!input || input.length < 2) return [];
  const q = input.toLowerCase();
  const startsWith = CITY_DATA.filter(c => c.city.toLowerCase().startsWith(q));
  const contains   = CITY_DATA.filter(c => !c.city.toLowerCase().startsWith(q) && c.city.toLowerCase().includes(q));
  return [...startsWith, ...contains].slice(0, 6);
}

function CityAutocomplete({ city, setCity, setCountry, setGeo }) {
  const [suggs, setSuggs] = useState([]);
  const [open,  setOpen]  = useState(false);
  const [idx,   setIdx]   = useState(-1);
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleChange = (e) => {
    const val = e.target.value;
    setCity(val);
    const matches = getCitySuggestions(val);
    setSuggs(matches); setOpen(matches.length > 0); setIdx(-1);
  };

  const pick = (item) => {
    setCity(item.city); setCountry(item.country); setGeo(item.geo);
    setSuggs([]); setOpen(false);
  };

  const handleKey = (e) => {
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx(i => Math.min(i + 1, suggs.length - 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setIdx(i => Math.max(i - 1, 0)); }
    if (e.key === "Enter" && idx >= 0) { e.preventDefault(); pick(suggs[idx]); }
    if (e.key === "Escape") setOpen(false);
  };

  return (
    <div style={{display:"flex",flexDirection:"column",gap:4,flex:1,position:"relative"}} ref={ref}>
      <div style={S.fieldLabel}>City</div>
      <input style={S.input} placeholder="e.g. London, Mumbai..." value={city}
        onChange={handleChange} onKeyDown={handleKey} autoComplete="off"
        onFocus={() => { if (suggs.length > 0) setOpen(true); }} />
      {open && suggs.length > 0 && (
        <div style={{position:"absolute",top:"100%",left:0,right:0,zIndex:200,
          background:"#fff",border:"1px solid #E5E1D8",borderRadius:8,
          boxShadow:"0 8px 24px rgba(0,0,0,.12)",overflow:"hidden",marginTop:2}}>
          {suggs.map((s, i) => (
            <div key={s.city+s.country} onMouseDown={() => pick(s)}
              style={{padding:"8px 12px",cursor:"pointer",fontSize:13,
                display:"flex",justifyContent:"space-between",alignItems:"center",
                background: i === idx ? "rgba(217,79,10,0.08)" : "transparent",
                color: i === idx ? "#D94F0A" : "#1A1916",
                borderBottom: i < suggs.length - 1 ? "1px solid #F0EDE8" : "none"}}
              onMouseEnter={() => setIdx(i)}>
              <span>{s.city}</span>
              <span style={{fontSize:11,color:"#9C978D"}}>{s.country}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Data ─────────────────────────────────────────────────────────
const PERSONAS = [
  "VP Engineering", "Director of Engineering", "CTO",
  "Head of QA", "Director of QA", "Engineering Manager",
  "QA Lead", "SDET Lead",
];

const INDUSTRIES = [
  "SaaS / Software", "Finance / Fintech", "Banking / Financial Services",
  "Insurance", "Healthcare", "Pharma / Life Sciences",
  "E-commerce / Retail", "Telecom", "Government / Public Sector",
  "Manufacturing", "Media & Entertainment", "Education / EdTech",
  "Automotive", "Energy / Utilities", "Logistics / Supply Chain",
  "Travel & Hospitality", "Professional Services",
];

const GEOS = ["NAMER", "EMEA", "APAC", "India"];

const COMPETITORS = [
  "Claude Code", "Cursor", "GitHub Copilot",
  "Playwright", "Selenium", "Cypress",
  "Katalon", "mabl", "BrowserStack",
  "Xray", "TestRail", "Zephyr",
];

const OBJECTIONS = [
  "Claude Code generates our tests",
  "We already have tools",
  "QA team handles this",
  "Not a priority right now",
  "Too expensive",
  "We use open source",
  "Devs own testing",
  "Evaluating others",
  "Happy with current process",
  "Need more stakeholders",
];

const CUSTOMER_PROOF = {
  "Finance / Fintech": [
    { logo:"TS", name:"TruStage", sub:"Financial Services, $3B+ revenue", metric:"35% faster deployments", detail:"Reduced deployment time by 35% through automated regression at scale." },
    { logo:"IC", name:"InCred", sub:"Fintech Lending, India", metric:"Eliminated maintenance overhead", detail:"Auto-healing locators kept tests stable across frequent UI updates." },
  ],
  "Banking / Financial Services": [
    { logo:"TS", name:"TruStage", sub:"Insurance / Credit Unions", metric:"35% faster deployments", detail:"Reduced deployment cycles by 35%. Enterprise-scale QA, one platform." },
  ],
  "Healthcare": [
    { logo:"EQ", name:"EDQM", sub:"EU Pharma Regulatory Agency", metric:"Enterprise deployment", detail:"Regulatory-grade test automation with full audit trail and traceability." },
  ],
  "Insurance": [
    { logo:"TS", name:"TruStage", sub:"Insurance / Credit Unions", metric:"35% faster deployments", detail:"Reduced deployment cycles by 35%. Enterprise-scale QA." },
    { logo:"UL", name:"USIC LLC", sub:"Field Services", metric:"Manual to fully automated", detail:"Manual testers now own automation without writing code." },
  ],
  "SaaS / Software": [
    { logo:"AR", name:"Articulate", sub:"EdTech SaaS", metric:"Beat 4 competitors", detail:"Chose Testsigma over Worksoft, Cypress, Playwright, and Leapwork for unified coverage." },
    { logo:"SF", name:"Spendflo", sub:"Spend Management SaaS", metric:"50% less testing time", detail:"16 man-hours/week to 25-minute automated runs. Full regression on every release." },
  ],
  "E-commerce / Retail": [
    { logo:"SF", name:"Spendflo", sub:"SaaS / Spend Management", metric:"50% less testing time", detail:"16 man-hours/week manual regression to 25-minute automated runs." },
    { logo:"VN", name:"Verndale", sub:"Digital Experience Agency", metric:"30-40% time savings", detail:"Replaced Selenium. Fixes that took hours now resolved in under 30 minutes." },
  ],
  "Government / Public Sector": [
    { logo:"CC", name:"Crown Commercial", sub:"UK Government Procurement", metric:"Auto-healing for Salesforce", detail:"Auto-healing has been a game-changer for frequent Salesforce updates." },
  ],
  "Telecom": [
    { logo:"NG", name:"Nagra DTV", sub:"Pay-TV / OTT Platform", metric:"400% faster test creation", detail:"2,500 cross-platform tests in CI/CD daily. Android, iOS, and Browser." },
  ],
};

// ─── Static Narrative Content ────────────────────────────────────
const NARRATIVE = {
  opening: `Hi [Name], this is [Rep] from Testsigma. I'll be quick. We work with engineering leaders whose teams are shipping code faster than ever with AI, but struggling to answer one question before every release: can we trust what we're shipping?`,

  hooks: {
    "VP Engineering": `What we're hearing from VPs at [similar company type] is that developers are using Claude Code, Cursor, and other AI tools to generate tests on their own. QA has their own scripts. But nobody knows whether what's tested actually matches what's being built this sprint. Release meetings turn into a gut-feel conversation. Sound familiar?`,
    "Director of Engineering": `What we're hearing from VPs at [similar company type] is that developers are using Claude Code, Cursor, and other AI tools to generate tests on their own. QA has their own scripts. But nobody knows whether what's tested actually matches what's being built this sprint. Release meetings turn into a gut-feel conversation. Sound familiar?`,
    "CTO": `What we're hearing from VPs at [similar company type] is that developers are using Claude Code, Cursor, and other AI tools to generate tests on their own. QA has their own scripts. But nobody knows whether what's tested actually matches what's being built this sprint. Release meetings turn into a gut-feel conversation. Sound familiar?`,
    "Head of QA": `What we're hearing from QA leaders is that developers got faster with AI, but QA is still catching up. Tests are coming from places you didn't create and don't control. You're accountable for quality but flying blind on what's actually covered. Is that something you're navigating?`,
    "Director of QA": `What we're hearing from QA leaders is that developers got faster with AI, but QA is still catching up. Tests are coming from places you didn't create and don't control. You're accountable for quality but flying blind on what's actually covered. Is that something you're navigating?`,
    "Engineering Manager": `What we're hearing from engineering managers is that sprints move fast, devs generate their own tests with AI, but nobody's comparing what's tested against what's actually being built. You find out about gaps after deploy, not before merge. That ring true?`,
    "QA Lead": `What we're hearing from QA leaders is that developers got faster with AI, but QA is still catching up. Tests are coming from places you didn't create and don't control. You're accountable for quality but flying blind on what's actually covered. Is that something you're navigating?`,
    "SDET Lead": `What we're hearing from QA leaders is that developers got faster with AI, but QA is still catching up. Tests are coming from places you didn't create and don't control. You're accountable for quality but flying blind on what's actually covered. Is that something you're navigating?`,
  },

  problem: `Here's the pattern we see. AI made developers faster. More code, more features, more PRs. And now devs are generating their own tests and running them, which is great. But so have the gaps. Developers have their tests, QA has theirs, there are manual scripts, there are AI-generated scripts. Nobody knows if what's tested actually matches what's being built this sprint. And release confidence? Gone.`,

  pivot: `Test scripting used to be the bottleneck. AI solved that. Now the problem is the other 90%: do you know what's NOT tested? Can you see the gaps before they become production incidents? Can you score whether you're safe to release?`,

  whatWeDo: `Testsigma gives engineering teams release confidence. We understand your application, your sprint, what's being built. We know what's tested and, more importantly, what's not. We surface the coverage gaps, score your release readiness, and when something's missing, our AI generates the tests to close it. Before you merge, not after you deploy.`,

  asks: {
    warm: `Would it be worth 10 minutes to show you what your sprint coverage would look like? I can walk you through the dashboard with your own context.`,
    lukewarm: `I'm not asking you to rip out anything. We sit above whatever tools your team already uses. Would a 10-minute look make sense, even just to see the coverage gaps?`,
    pushback: `Totally. Most teams we talk to have 3 to 5 tools for testing. The problem isn't the tools. It's that nobody connects them. You've got Jest results in one place, Playwright in another, manual test cases in a spreadsheet, and the release decision lives in a meeting. We connect all of it and show you the gaps. That's the layer nobody else provides.`,
  },

  objectionResponses: {
    "Claude Code generates our tests": {
      response: `That's exactly why this matters. Your devs are generating tests, which is great. But who's checking whether those tests actually cover the sprint? We had a prospect where Claude Code gave them 50 to 95% coverage on individual files, but nobody could tell them which user flows had zero tests. That's the gap we close.`,
      followUp: `How do you know today whether the tests your devs generate actually match what's being built this sprint?`,
    },
    "We already have tools": {
      response: `You wouldn't need to switch. We aggregate results from whatever you already use. Think of us as the intelligence layer above your testing stack, not a replacement for it.`,
      followUp: `If I could show you the gaps between what's tested and what's being built, without changing your current stack, would that be worth 10 minutes?`,
    },
    "QA team handles this": {
      response: `They're probably doing a great job. The challenge we hear is that tests now come from 5 different sources, and your QA team can only see the ones they created. We give them visibility across everything, so they can govern quality instead of chasing scripts.`,
      followUp: `Does your QA team have visibility into the tests your developers are generating with AI tools?`,
    },
    "What makes you different?": {
      response: `Other tools help you create and run tests. We do that too. But we're the only platform that understands your application, your sprint, and what's being built, finds the gaps, and scores your release confidence. Nobody else does that.`,
      followUp: `When was the last time you could answer "are we safe to release?" with data instead of a gut feeling?`,
    },
  },

  rules: [
    { num: 1, rule: "Start with code velocity, not testing.", detail: "The opening is about their developers shipping faster, not about test automation." },
    { num: 2, rule: "Never lead with codeless or automation.", detail: "Those are features inside the platform, not the pitch." },
    { num: 3, rule: "Never name competitors.", detail: "Say \"your current tools\" or \"traditional automation platforms.\"" },
    { num: 4, rule: "Use \"release confidence\" and \"coverage gaps\" repeatedly.", detail: "That's the language that sticks." },
    { num: 5, rule: "The ask is always 10 minutes.", detail: "Show the sprint dashboard. That's the closer." },
  ],
};

// ─── API Call ────────────────────────────────────────────────────
async function callClaude(system, user) {
  const res = await fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      stream: false,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  const data = await res.json();
  const raw = data.content?.map(b => b.text || "").join("") || "";
  // Strip em dashes from all AI output
  const text = raw.replace(/\u2014/g, ",").replace(/\u2013/g, ",").replace(/ -- /g, ", ").replace(/--/g, ",");
  try { return JSON.parse(text.replace(/```json\n?|```\n?/g, "").trim()); }
  catch { return { raw: text }; }
}

const trunc = (s, n = 300) => s ? String(s).slice(0, n) + (String(s).length > n ? "..." : "") : "";

async function generateBrief({ company, city, country, persona, industry, geo, attiveContext }) {
  const attiveSection = attiveContext
    ? `\n\nACCOUNT INTELLIGENCE (ground truth):\n- Overview: ${trunc(attiveContext.overview)}\n- Pain Points: ${trunc(attiveContext.painPoints)}\n- Conversations: ${trunc(attiveContext.conversations)}\n- Recent Activity: ${trunc(attiveContext.recentActivity)}`
    : "";
  return callClaude(
    `You are a B2B sales intelligence expert for Testsigma, a quality intelligence platform for the AI-driven coding era.

CRITICAL POSITIONING (use this exact framing):
- AI accelerated code velocity. More code means more surface area to test.
- Developers now generate their own tests with Claude Code, Cursor, and other AI tools. But so have the gaps.
- Testing got distributed across devs, AI tools, QA teams, and manual scripts. Nobody knows if what's tested matches what's being built.
- Release confidence disappeared.
- Test scripting used to be the bottleneck. AI solved that. Now the problem is the other 90%: knowing what's NOT tested, seeing gaps before production incidents, scoring whether it's safe to release.
- Testsigma gives engineering teams release confidence. We understand the application, the sprint, what's being built. We surface coverage gaps, score release readiness, and when something's missing, AI generates the tests to close it.

THE CORE INSIGHT: Test generation is 10% of the problem (AI commoditized it). Release confidence is 90% (our moat).

WHAT WE DO (this is the value prop, use this language):
- Understand the application, the sprint, what's being built
- Know what's tested and, more importantly, what's NOT
- Surface coverage gaps with AI-powered intelligence agents
- Score release readiness with confidence levels ("40% coverage with 92% confidence")
- When gaps are found, AI generates the missing tests to close the loop
- Before you merge, not after you deploy

STRICT LANGUAGE RULES:
- ALWAYS lead with: "release confidence," "safe to release," "coverage gaps," "what's NOT tested"
- ALWAYS frame the problem as: code velocity outpacing quality visibility
- NEVER say: "codeless," "no-code," "low-code," "test automation tool," "unified platform," "single view," "single pane of glass"
- NEVER lead with test authoring speed or automation capabilities
- NEVER name competitors
- NEVER use em dashes. Use commas, periods, or semicolons instead.
- Frame test authoring as a capability within the platform, never the headline

Be specific and tailored to the company. Return ONLY valid JSON, no markdown.`,
    `Generate a complete pre-call brief:
Company: "${company}", City: "${city}", Country: "${country}"
Persona: ${persona} | Industry: ${industry} | Geo: ${geo}${attiveSection}

Return exactly:
{
  "snapshot": "2 crisp sentences about the company and what they do",
  "funding": "Funding stage or size estimate",
  "recentNews": ["item 1", "item 2", "item 3"],
  "techSignals": ["signal 1", "signal 2"],
  "keyExecs": [{"name":"Name","title":"Title"},{"name":"Name","title":"Title"},{"name":"Name","title":"Title"}],
  "callAngle": "1-2 sentences connecting THIS company's situation to the release confidence narrative. Start with their code velocity or testing distribution problem. Example: 'With X engineers shipping across Y products, the question isn't whether they're testing, it's whether anyone knows what's NOT tested before each release.'",
  "toneEmoji": "one emoji",
  "toneNote": "Brief tone guidance for this specific persona and company",
  "discoveryQuestions": [
    "Q1: Ask about their release process and how they know they're safe to ship. Example pattern: 'Before you release, how does your team know what's tested vs what's not?'",
    "Q2: Ask about testing distribution and visibility gaps. Example pattern: 'Your developers are generating tests with AI tools. Does anyone have visibility into whether those tests actually match what's being built this sprint?'",
    "Q3: Ask about the cost of gaps. Example pattern: 'When a gap gets missed and makes it to production, what does that cost your team?'"
  ]
}`
  );
}

async function getSignalResponse({ type, signal, persona, industry, company }) {
  const compSystem = `Competitive intelligence expert for Testsigma, a quality intelligence platform for the AI-driven coding era. Sharp, confident positioning. Never disparage competitors. Never use em dashes.

KEY FRAMING BY COMPETITOR TYPE:
- AI coding tools (Claude Code, Cursor, GitHub Copilot): "They generate tests, which is great. But who's checking whether those tests actually cover the sprint? We had a prospect where Claude Code gave them 50-95% coverage on individual files, but nobody could tell them which user flows had zero tests. That's the gap we close."
- Automation tools (Playwright, Selenium, Cypress): "We're not asking you to rip those out. We sit above whatever tools your team already uses. We're the intelligence layer that connects them, finds the gaps, and scores your release confidence."
- Test management (Xray, TestRail, Zephyr): "They track what tests exist. We tell you what tests are MISSING. Gap detection, release confidence scoring, and when we find gaps, our AI generates the tests to close them."
- Other automation platforms (Katalon, mabl, BrowserStack): "Other tools help you create and run tests. We do that too. But we're the only platform that understands your application, your sprint, what's being built, finds the gaps, and scores your release confidence."

NEVER lead with codeless, test automation speed, or authoring capabilities. Always redirect to release confidence and coverage gaps. Return ONLY valid JSON.`;

  const objSystem = `Testsigma sales coach. The positioning is RELEASE CONFIDENCE for engineering teams in the AI-driven coding era. Never use em dashes.

CORE NARRATIVE: AI made developers faster. More code, more features, more PRs. Devs generate their own tests. But so have the gaps. Nobody knows if what's tested matches what's being built. Release confidence disappeared. Test scripting is 10% of the problem. The other 90% is knowing what's NOT tested, seeing gaps, scoring release readiness.

OBJECTION HANDLING PRINCIPLES:
- Always redirect to: release confidence, coverage gaps, safe to release, what's NOT tested
- Never lead with: codeless, test automation, authoring speed
- Be empathetic and confident. Acknowledge their point, then redirect to the 90% problem.
- Frame Testsigma as the intelligence layer, not a replacement for their tools

Return ONLY valid JSON.`;

  return callClaude(
    type === "competitor" ? compSystem : objSystem,
    `${type === "competitor" ? "Competitor mentioned" : "Objection"}: "${signal}"
Persona: ${persona} | Industry: ${industry} | Company: ${company}
Return: { "response": "2-3 sentence scripted response. Lead with the release confidence narrative, not product features.", "followUp": "one sharp follow-up question about coverage gaps or release confidence" }`
  );
}

// ─── Styles (inline object) ──────────────────────────────────────
const S = {
  app: { display:"flex", flexDirection:"column", height:"calc(100vh - 48px)", overflow:"hidden", fontFamily:"Inter, sans-serif", overscrollBehavior:"none" },
  prebar: { flexShrink:0, background:"#fff", borderBottom:"1px solid #E5E1D8", padding:"14px 20px" },
  prebarLabel: { fontSize:10, fontWeight:600, letterSpacing:1.2, textTransform:"uppercase", color:"#9C978D", marginBottom:10 },
  prebarFields: { display:"flex", gap:10, alignItems:"flex-end" },
  fieldLabel: { fontSize:10, fontWeight:600, letterSpacing:0.4, color:"#9C978D", textTransform:"uppercase" },
  input: { padding:"8px 11px", border:"1.5px solid #E5E1D8", borderRadius:7, fontFamily:"Inter, sans-serif", fontSize:13, color:"#1A1916", background:"#F5F2EE", outline:"none", width:"100%" },
  select: { padding:"8px 11px", border:"1.5px solid #E5E1D8", borderRadius:7, fontFamily:"Inter, sans-serif", fontSize:13, color:"#1A1916", background:"#F5F2EE", outline:"none", width:"100%", appearance:"none", cursor:"pointer", backgroundImage:"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%239C978D' stroke-width='2.5'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E\")", backgroundRepeat:"no-repeat", backgroundPosition:"right 9px center", paddingRight:26 },
  genBtn: { padding:"8px 20px", background:"#D94F0A", border:"none", borderRadius:7, fontFamily:"Inter, sans-serif", fontSize:13, fontWeight:600, color:"white", cursor:"pointer", whiteSpace:"nowrap", display:"flex", alignItems:"center", gap:7, flexShrink:0, height:36, alignSelf:"flex-end" },
  body: { display:"grid", gridTemplateColumns:"280px 1fr", flex:1, overflow:"hidden", minHeight:0 },
  left: { background:"#111009", overflowY:"auto", display:"flex", flexDirection:"column", boxShadow:"inset -1px 0 0 #2A2820" },
  leftInner: { padding:"18px 16px", display:"flex", flexDirection:"column", gap:0 },
  right: { overflowY:"auto", padding:"20px", display:"flex", flexDirection:"column", gap:16, background:"#F5F2EE" },
  card: { background:"#fff", border:"1px solid #E5E1D8", borderRadius:12, padding:"18px" },
  cardTitle: { fontSize:13, fontWeight:700, color:"#1A1916", marginBottom:14, display:"flex", alignItems:"center", gap:7 },
  // Script section styles
  scriptSection: { background:"#fff", border:"1px solid #E5E1D8", borderRadius:12, padding:0, overflow:"hidden" },
  scriptHeader: { padding:"14px 18px", background:"#FAFAF8", borderBottom:"1px solid #E5E1D8", display:"flex", alignItems:"center", justifyContent:"space-between", cursor:"pointer" },
  scriptTitle: { fontSize:14, fontWeight:700, color:"#1A1916", display:"flex", alignItems:"center", gap:8 },
  scriptBody: { padding:"18px" },
  scriptBlock: { marginBottom:20 },
  scriptBlockLabel: { fontSize:10, fontWeight:700, letterSpacing:1, textTransform:"uppercase", color:"#D94F0A", marginBottom:8 },
  scriptBlockText: { fontSize:13, color:"#1A1916", lineHeight:1.7 },
  scriptBlockTextMuted: { fontSize:13, color:"#5A5650", lineHeight:1.7, fontStyle:"italic" },
  hookCard: { background:"#FEF3EE", border:"1px solid #F5C9B3", borderRadius:9, padding:"12px 14px", marginBottom:8 },
  hookCardInactive: { background:"#FAFAF8", border:"1px solid #E5E1D8", borderRadius:9, padding:"12px 14px", marginBottom:8, opacity:0.5 },
  hookPersona: { fontSize:10, fontWeight:700, letterSpacing:0.5, textTransform:"uppercase", color:"#D94F0A", marginBottom:4 },
  hookPersonaInactive: { fontSize:10, fontWeight:700, letterSpacing:0.5, textTransform:"uppercase", color:"#9C978D", marginBottom:4 },
  askVariant: { background:"#F5F2EE", border:"1px solid #E5E1D8", borderRadius:8, padding:"10px 12px", marginBottom:8 },
  askLabel: { fontSize:10, fontWeight:700, letterSpacing:0.5, textTransform:"uppercase", color:"#5A5650", marginBottom:4 },
  objCard: { background:"#F5F2EE", border:"1px solid #E5E1D8", borderRadius:8, padding:"12px 14px", marginBottom:10 },
  objTrigger: { fontSize:11, fontWeight:700, color:"#D94F0A", marginBottom:6 },
  objResponse: { fontSize:13, color:"#1A1916", lineHeight:1.65, marginBottom:8 },
  objFollowUp: { fontSize:12, color:"#5A5650", fontStyle:"italic", lineHeight:1.5, borderTop:"1px solid #E5E1D8", paddingTop:8 },
  ruleRow: { display:"flex", gap:10, alignItems:"flex-start", padding:"8px 0", borderBottom:"1px solid #F0EDE8" },
  ruleNum: { fontSize:12, fontWeight:700, color:"#D94F0A", width:20, flexShrink:0 },
  ruleText: { fontSize:13, color:"#1A1916", lineHeight:1.5 },
  ruleDetail: { fontSize:12, color:"#5A5650", lineHeight:1.5 },
  // Left panel
  panelTitle: { fontSize:11, fontWeight:700, letterSpacing:1, textTransform:"uppercase", color:"#F0EDE6" },
  panelMuted: { color:"#6B6760" },
  chipComp: { padding:"4px 9px", borderRadius:5, fontSize:11, fontWeight:500, cursor:"pointer", border:"1px solid #2E2C26", background:"#1A1916", color:"#7A776E", transition:"all .12s", userSelect:"none" },
  chipObj: { padding:"4px 9px", borderRadius:5, fontSize:11, fontWeight:500, cursor:"pointer", border:"1px solid #2E2C26", background:"#1A1916", color:"#7A776E", transition:"all .12s", userSelect:"none" },
  // Proof
  proofCard: { display:"flex", alignItems:"flex-start", gap:11, background:"#F5F2EE", border:"1px solid #E5E1D8", borderRadius:8, padding:11 },
  proofLogo: { width:34, height:34, borderRadius:7, background:"#FEF3EE", border:"1px solid #F5C9B3", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"monospace", fontSize:10, fontWeight:500, color:"#D94F0A", flexShrink:0 },
  // Feed cards
  feedCard: { background:"#fff", border:"1px solid #E5E1D8", borderRadius:10, padding:13, position:"relative", overflow:"hidden" },
  feedBar: (color) => ({ position:"absolute", left:0, top:0, bottom:0, width:3, background:color }),
};

const spinKeyframes = `@keyframes ncc-spin { to { transform: rotate(360deg); } }`;

// ─── Helper: persona group for hook highlighting ─────────────────
function getHookGroup(persona) {
  if (["VP Engineering","Director of Engineering","CTO"].includes(persona)) return "eng-leadership";
  if (["Head of QA","Director of QA","QA Lead","SDET Lead"].includes(persona)) return "qa-leadership";
  if (persona === "Engineering Manager") return "eng-manager";
  return null;
}

// ─── Component ───────────────────────────────────────────────────
function NewColdCallInner() {
  const [company, setCompany] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [persona, setPersona] = useState("");
  const [industry, setIndustry] = useState("");
  const [geo, setGeo] = useState("");
  const [generating, setGenerating] = useState(false);
  const [brief, setBrief] = useState(null);
  const [painPoints, setPainPoints] = useState("");
  const [objFeed, setObjFeed] = useState([]);
  const [compFeed, setCompFeed] = useState([]);
  const [loadingSignal, setLoadingSignal] = useState(null);
  const feedRef = useRef(null);
  const canGenerate = company.trim() && persona && industry && geo;
  const proofCards = CUSTOMER_PROOF[industry] || [];
  const hookGroup = getHookGroup(persona);

  const handleGenerate = useCallback(async () => {
    if (!canGenerate || generating) return;
    setGenerating(true);
    setBrief(null); setObjFeed([]); setCompFeed([]); setPainPoints("");

    let attiveContext = null;
    try {
      const attiveRes = await fetch('/api/attive-data', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountName: company, view: 'coldcall' }),
      });
      const attiveData = await attiveRes.json();
      if (attiveData?.data && !attiveData?.error) attiveContext = attiveData.data;
    } catch { /* no attive data, continue */ }

    try {
      const result = await generateBrief({ company, city, country, persona, industry, geo, attiveContext });
      setBrief(result);
      if (result) logAnalytics("NewColdCall", getUserName(), company);
    } catch (e) { console.error(e); }
    setGenerating(false);
  }, [company, city, country, persona, industry, geo, canGenerate, generating]);

  const handleSignal = useCallback(async (type, signal) => {
    const feed = type === "obj" ? objFeed : compFeed;
    if (feed.find(f => f.trigger === signal) || loadingSignal) return;
    setLoadingSignal(signal);
    try {
      const r = await getSignalResponse({ type: type === "comp" ? "competitor" : "objection", signal, persona, industry, company });
      const entry = { trigger: signal, response: r.response, followUp: r.followUp, ts: new Date().toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" }) };
      if (type === "obj") setObjFeed(prev => [entry, ...prev]);
      else setCompFeed(prev => [entry, ...prev]);
      setTimeout(() => feedRef.current?.scrollIntoView({ behavior:"smooth", block:"start" }), 80);
    } catch (e) { console.error(e); }
    setLoadingSignal(null);
  }, [objFeed, compFeed, loadingSignal, persona, industry, company]);

  return (
    <>
      <style>{spinKeyframes}</style>
      <div style={S.app}>
        {/* Pre-call bar */}
        <div style={S.prebar}>
          <div style={S.prebarLabel}>Pre-call setup</div>
          <div style={S.prebarFields}>
            <div style={{display:"flex",flexDirection:"column",gap:4,flex:2}}>
              <div style={S.fieldLabel}>Company</div>
              <input style={S.input} placeholder="e.g. Barclays, Siemens..." value={company} onChange={e=>setCompany(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleGenerate()} />
            </div>
            <CityAutocomplete city={city} setCity={setCity} setCountry={setCountry} setGeo={setGeo} />
            <div style={{display:"flex",flexDirection:"column",gap:4,flex:1}}>
              <div style={S.fieldLabel}>Country</div>
              <input style={S.input} placeholder="Auto-filled" value={country} onChange={e=>setCountry(e.target.value)} />
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:4,flex:1.4}}>
              <div style={S.fieldLabel}>Persona</div>
              <select style={S.select} value={persona} onChange={e=>setPersona(e.target.value)}>
                <option value="">Select...</option>{PERSONAS.map(p=><option key={p}>{p}</option>)}
              </select>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:4,flex:1.4}}>
              <div style={S.fieldLabel}>Industry</div>
              <select style={S.select} value={industry} onChange={e=>setIndustry(e.target.value)}>
                <option value="">Select...</option>{INDUSTRIES.map(i=><option key={i}>{i}</option>)}
              </select>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:4,flex:1}}>
              <div style={S.fieldLabel}>Geography</div>
              <select style={S.select} value={geo} onChange={e=>setGeo(e.target.value)}>
                <option value="">Select...</option>{GEOS.map(g=><option key={g}>{g}</option>)}
              </select>
            </div>
            <button style={{...S.genBtn, opacity: (!canGenerate||generating)?0.4:1, cursor:(!canGenerate||generating)?"not-allowed":"pointer"}} onClick={handleGenerate} disabled={!canGenerate||generating}>
              {generating ? <><div style={{width:13,height:13,border:"2px solid rgba(255,255,255,.3)",borderTopColor:"white",borderRadius:"50%",animation:"ncc-spin .7s linear infinite"}}/> Generating...</> : "Generate Brief \u2192"}
            </button>
          </div>
        </div>

        {/* Body */}
        <div style={S.body}>
          {/* Left panel */}
          <div style={S.left}>
            <div style={S.leftInner}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:14}}>
                <div style={{width:8,height:8,borderRadius:"50%",background:"#EF4444",flexShrink:0}} />
                <div style={S.panelTitle}>Live Call Signals</div>
              </div>
              <div style={{marginBottom:18}}>
                <div style={{fontSize:15,fontWeight:700,color:"#F0EDE6",lineHeight:1.35,marginBottom:5}}>
                  Prospect said something?<br/><span style={{background:"linear-gradient(90deg,#D94F0A,#F97316)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>Click it. Get your line.</span>
                </div>
                <div style={{fontSize:12,color:"#6B6760",lineHeight:1.5}}>Every chip gives you a ready-to-use response in under 5 seconds.</div>
              </div>

              {/* Competitor chips */}
              <div style={{marginBottom:16}}>
                <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:8}}>
                  <div style={{fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"#8AABF7"}}>Tools they mention</div>
                </div>
                <div style={{fontSize:10,color:"#6B6760",marginBottom:8,lineHeight:1.4}}>Click the moment they name a tool.</div>
                <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                  {COMPETITORS.map(c => {
                    const done = compFeed.find(f => f.trigger === c);
                    const loading = loadingSignal === c;
                    return (
                      <div key={c} onClick={() => brief && handleSignal("comp", c)}
                        style={{...S.chipComp, opacity: !brief ? 0.35 : loading ? 0.5 : 1, cursor: !brief ? "not-allowed" : "pointer",
                          ...(done ? {background:"#1A2340",borderColor:"#BACAF8",color:"#8AABF7",fontWeight:600} : {})}}>
                        {loading ? "..." : done ? `\u2713 ${c}` : c}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{height:1,background:"#2A2820",margin:"14px 0"}} />

              {/* Objection chips */}
              <div style={{marginBottom:16}}>
                <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:8}}>
                  <div style={{fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"#F59E0B"}}>Objections</div>
                </div>
                <div style={{fontSize:10,color:"#6B6760",marginBottom:8,lineHeight:1.4}}>Hear a pushback? Click and keep going.</div>
                <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                  {OBJECTIONS.map(o => {
                    const done = objFeed.find(f => f.trigger === o);
                    const loading = loadingSignal === o;
                    return (
                      <div key={o} onClick={() => brief && handleSignal("obj", o)}
                        style={{...S.chipObj, opacity: !brief ? 0.35 : loading ? 0.5 : 1, cursor: !brief ? "not-allowed" : "pointer",
                          ...(done ? {background:"#241800",borderColor:"#B45309",color:"#F59E0B",fontWeight:600} : {})}}>
                        {loading ? "..." : done ? `\u2713 ${o}` : o}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{height:1,background:"#2A2820",margin:"14px 0"}} />

              {/* Pain points */}
              <div>
                <div style={{fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"#6B6760",marginBottom:6}}>Pain points</div>
                <textarea placeholder="Type what they share..." value={painPoints} onChange={e=>setPainPoints(e.target.value)} rows={4}
                  style={{width:"100%",background:"#1A1916",border:"1px solid #2E2C26",borderRadius:7,padding:"9px 11px",fontFamily:"Inter, sans-serif",fontSize:12,color:"#B0ADA6",resize:"none",outline:"none",minHeight:80,lineHeight:1.5}} />
              </div>
              <div style={{fontSize:10,color:"#3D3B36",lineHeight:1.5,marginTop:10,textAlign:"center"}}>Chips activate after you generate a brief.</div>
            </div>
          </div>

          {/* Right panel */}
          <div style={S.right}>

            {/* Loading state */}
            {generating && (
              <div style={{...S.card,display:"flex",alignItems:"center",gap:10,color:"#5A5650"}}>
                <div style={{width:13,height:13,border:"2px solid #E5E1D8",borderTopColor:"#D94F0A",borderRadius:"50%",animation:"ncc-spin .7s linear infinite",flexShrink:0}} />
                Building brief for {company}{industry ? ` in ${industry}` : ""}...
              </div>
            )}

            {/* ── STEP 1: OPENING ── */}
            <div style={{borderLeft:"3px solid #D94F0A",paddingLeft:18}}>
              <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:10}}>
                <div style={{width:22,height:22,borderRadius:"50%",background:"#D94F0A",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#fff",flexShrink:0}}>1</div>
                <div style={{fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"#D94F0A"}}>Opening (10 sec)</div>
              </div>
              <div style={{fontSize:13,color:"#1A1916",lineHeight:1.7,fontStyle:"italic",background:"#FEF3EE",border:"1px solid #F5C9B3",borderRadius:9,padding:"12px 14px"}}>
                "{NARRATIVE.opening}"
              </div>
              <div style={{fontSize:11,color:"#9C978D",marginTop:6,fontStyle:"italic"}}>Pause. Let them react.</div>
            </div>

            {/* ── STEP 2: HOOK BY PERSONA ── */}
            <div style={{borderLeft:"3px solid #D94F0A",paddingLeft:18}}>
              <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:10}}>
                <div style={{width:22,height:22,borderRadius:"50%",background:"#D94F0A",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#fff",flexShrink:0}}>2</div>
                <div style={{fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"#D94F0A"}}>Hook by Persona</div>
              </div>
              {hookGroup === "eng-leadership" ? (
                <div style={S.hookCard}>
                  <div style={S.hookPersona}>VP Eng / Director of Eng / CTO</div>
                  <div style={{fontSize:13,color:"#1A1916",lineHeight:1.65}}>"{NARRATIVE.hooks["VP Engineering"]}"</div>
                </div>
              ) : hookGroup === "qa-leadership" ? (
                <div style={S.hookCard}>
                  <div style={S.hookPersona}>Head of QA / Director of QA</div>
                  <div style={{fontSize:13,color:"#1A1916",lineHeight:1.65}}>"{NARRATIVE.hooks["Head of QA"]}"</div>
                </div>
              ) : hookGroup === "eng-manager" ? (
                <div style={S.hookCard}>
                  <div style={S.hookPersona}>Engineering Manager</div>
                  <div style={{fontSize:13,color:"#1A1916",lineHeight:1.65}}>"{NARRATIVE.hooks["Engineering Manager"]}"</div>
                </div>
              ) : (
                <>
                  <div style={S.hookCard}>
                    <div style={S.hookPersona}>VP Eng / Director of Eng / CTO</div>
                    <div style={{fontSize:13,color:"#1A1916",lineHeight:1.65}}>"{NARRATIVE.hooks["VP Engineering"]}"</div>
                  </div>
                  <div style={S.hookCard}>
                    <div style={S.hookPersona}>Head of QA / Director of QA</div>
                    <div style={{fontSize:13,color:"#1A1916",lineHeight:1.65}}>"{NARRATIVE.hooks["Head of QA"]}"</div>
                  </div>
                  <div style={S.hookCard}>
                    <div style={S.hookPersona}>Engineering Manager</div>
                    <div style={{fontSize:13,color:"#1A1916",lineHeight:1.65}}>"{NARRATIVE.hooks["Engineering Manager"]}"</div>
                  </div>
                </>
              )}
              {brief && (
                <div style={{background:"#1A1916",borderRadius:9,padding:"14px 16px",marginTop:8}}>
                  <div style={{fontSize:9,fontWeight:700,letterSpacing:1.2,textTransform:"uppercase",color:"#D94F0A",marginBottom:6}}>AI Call Angle</div>
                  <div style={{fontSize:13,color:"#F0EDE6",lineHeight:1.65}}>{brief.callAngle}</div>
                  {brief.toneNote && (
                    <div style={{marginTop:8,fontSize:11,color:"#9C978D",lineHeight:1.5}}>
                      <span style={{fontWeight:700,color:"#B0A89E"}}>Tone: </span>{brief.toneNote}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── STEP 3: THE PROBLEM ── */}
            <div style={{borderLeft:"3px solid #D94F0A",paddingLeft:18}}>
              <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:10}}>
                <div style={{width:22,height:22,borderRadius:"50%",background:"#D94F0A",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#fff",flexShrink:0}}>3</div>
                <div style={{fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"#D94F0A"}}>The Problem (15 sec)</div>
              </div>
              <div style={{fontSize:13,color:"#1A1916",lineHeight:1.7}}>"{NARRATIVE.problem}"</div>
            </div>

            {/* ── STEP 4: THE PIVOT ── */}
            <div style={{borderLeft:"3px solid #D94F0A",paddingLeft:18}}>
              <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:10}}>
                <div style={{width:22,height:22,borderRadius:"50%",background:"#D94F0A",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#fff",flexShrink:0}}>4</div>
                <div style={{fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"#D94F0A"}}>The Pivot (10 sec)</div>
              </div>
              <div style={{fontSize:13,color:"#1A1916",lineHeight:1.7}}>"{NARRATIVE.pivot}"</div>
            </div>

            {/* ── STEP 5: WHAT WE DO ── */}
            <div style={{borderLeft:"3px solid #D94F0A",paddingLeft:18}}>
              <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:10}}>
                <div style={{width:22,height:22,borderRadius:"50%",background:"#D94F0A",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#fff",flexShrink:0}}>5</div>
                <div style={{fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"#D94F0A"}}>What We Do (15 sec)</div>
              </div>
              <div style={{fontSize:13,color:"#1A1916",lineHeight:1.7,fontWeight:500,background:"#FEF3EE",border:"1px solid #F5C9B3",borderRadius:9,padding:"12px 14px"}}>
                "{NARRATIVE.whatWeDo}"
              </div>
            </div>

            {/* ── STEP 6: THE ASK ── */}
            <div style={{borderLeft:"3px solid #D94F0A",paddingLeft:18}}>
              <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:10}}>
                <div style={{width:22,height:22,borderRadius:"50%",background:"#D94F0A",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#fff",flexShrink:0}}>6</div>
                <div style={{fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"#D94F0A"}}>The Ask</div>
              </div>
              <div style={S.askVariant}>
                <div style={S.askLabel}>If warm / engaged</div>
                <div style={{fontSize:13,color:"#1A1916",lineHeight:1.6}}>"{NARRATIVE.asks.warm}"</div>
              </div>
              <div style={S.askVariant}>
                <div style={S.askLabel}>If lukewarm</div>
                <div style={{fontSize:13,color:"#1A1916",lineHeight:1.6}}>"{NARRATIVE.asks.lukewarm}"</div>
              </div>
              <div style={S.askVariant}>
                <div style={S.askLabel}>If they push back with "we already have tools"</div>
                <div style={{fontSize:13,color:"#1A1916",lineHeight:1.6}}>"{NARRATIVE.asks.pushback}"</div>
              </div>
            </div>

            {/* ── DIVIDER ── */}
            <div style={{height:1,background:"#E5E1D8",margin:"8px 0"}} />

            {/* ── AI-ENRICHED SECTION (only if brief loaded) ── */}
            {brief && !generating && (
              <>
                {/* Discovery Questions */}
                <div style={S.card}>
                  <div style={S.cardTitle}>Discovery Questions</div>
                  <div style={{display:"flex",flexDirection:"column",gap:10}}>
                    {brief.discoveryQuestions?.map((q,i) => (
                      <div key={i} style={{display:"flex",gap:10,alignItems:"flex-start"}}>
                        <div style={{width:22,height:22,borderRadius:6,background:"#FEF3EE",border:"1px solid #F5C9B3",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:"#D94F0A",flexShrink:0}}>{i+1}</div>
                        <div style={{fontSize:13,color:"#1A1916",lineHeight:1.6,paddingTop:2}}>{q}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Company Intel */}
                <div style={S.card}>
                  <div style={S.cardTitle}>Company Intel</div>
                  <div style={{fontSize:13,color:"#1A1916",lineHeight:1.5,marginBottom:14}}>{brief.snapshot}</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                    {/* Funding */}
                    <div>
                      <div style={{fontSize:10,fontWeight:700,letterSpacing:0.8,textTransform:"uppercase",color:"#9C978D",marginBottom:6}}>Funding</div>
                      <div style={{fontSize:13,color:"#1A1916",lineHeight:1.5}}>{brief.funding}</div>
                    </div>
                    {/* Tech Signals */}
                    <div>
                      <div style={{fontSize:10,fontWeight:700,letterSpacing:0.8,textTransform:"uppercase",color:"#9C978D",marginBottom:6}}>Tech Signals</div>
                      {brief.techSignals?.map((s,i) => (
                        <div key={i} style={{fontSize:12,color:"#5A5650",lineHeight:1.6,display:"flex",gap:6,alignItems:"baseline"}}>
                          <span style={{color:"#D94F0A",fontSize:8}}>&#9679;</span>{s}
                        </div>
                      ))}
                    </div>
                    {/* Recent News */}
                    <div>
                      <div style={{fontSize:10,fontWeight:700,letterSpacing:0.8,textTransform:"uppercase",color:"#9C978D",marginBottom:6}}>Recent News</div>
                      {brief.recentNews?.map((n,i) => (
                        <div key={i} style={{fontSize:12,color:"#5A5650",lineHeight:1.6,padding:"4px 0",borderBottom: i < (brief.recentNews.length - 1) ? "1px solid #F0EDE8" : "none"}}>{n}</div>
                      ))}
                    </div>
                    {/* Key Execs */}
                    <div>
                      <div style={{fontSize:10,fontWeight:700,letterSpacing:0.8,textTransform:"uppercase",color:"#9C978D",marginBottom:6}}>Key Decision-Makers</div>
                      <div style={{display:"flex",flexDirection:"column",gap:5}}>
                        {brief.keyExecs?.map((ex,i) => (
                          <div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 8px",background:"#F5F2EE",borderRadius:7}}>
                            <div style={{width:28,height:28,borderRadius:7,background:"#fff",border:"1px solid #E5E1D8",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:"#D94F0A",flexShrink:0}}>
                              {(ex.name || "?")[0]}
                            </div>
                            <div>
                              <div style={{fontSize:12,fontWeight:600,color:"#1A1916"}}>{ex.name}</div>
                              <div style={{fontSize:11,color:"#9C978D"}}>{ex.title}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Customer Proof */}
                <div style={S.card}>
                  <div style={S.cardTitle}>
                    Customer Proof {industry && <span style={{fontWeight:400,fontSize:12,color:"#9C978D"}}>{industry}</span>}
                  </div>
                  {proofCards.length > 0 ? (
                    <div style={{display:"flex",flexDirection:"column",gap:8}}>
                      {proofCards.slice(0,3).map((p,i) => (
                        <div key={i} style={S.proofCard}>
                          <div style={S.proofLogo}>{p.logo}</div>
                          <div>
                            <div style={{fontSize:12,fontWeight:700,color:"#1A1916"}}>{p.name} <span style={{fontWeight:400,color:"#9C978D"}}>{p.sub}</span></div>
                            <div style={{fontSize:12,fontWeight:600,color:"#D94F0A",marginTop:3}}>{p.metric}</div>
                            <div style={{fontSize:11,color:"#5A5650",marginTop:2,lineHeight:1.4}}>{p.detail}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{fontSize:12,color:"#9C978D",lineHeight:1.6}}>530,863 production instances. 83.6% success rate. 3.7% false positive rate. No other vendor publishes this.</div>
                  )}
                </div>
              </>
            )}

            {/* ── SCRIPTED OBJECTION RESPONSES (always visible) ── */}
            <div style={S.card}>
              <div style={S.cardTitle}>Scripted Objection Responses</div>
              {Object.entries(NARRATIVE.objectionResponses).map(([trigger, data]) => (
                <div key={trigger} style={S.objCard}>
                  <div style={S.objTrigger}>"{trigger}"</div>
                  <div style={S.objResponse}>"{data.response}"</div>
                  <div style={S.objFollowUp}><b>Follow-up: </b>"{data.followUp}"</div>
                </div>
              ))}
            </div>

            {/* ── LIVE SIGNAL FEED (only if chips clicked) ── */}
            {(objFeed.length > 0 || compFeed.length > 0 || (loadingSignal && (OBJECTIONS.includes(loadingSignal) || COMPETITORS.includes(loadingSignal)))) && (
              <div ref={feedRef} style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                {/* Objection feed */}
                <div style={{display:"flex",flexDirection:"column",gap:10}}>
                  <div style={{fontSize:11,fontWeight:700,letterSpacing:0.5,textTransform:"uppercase",color:"#D97706",paddingBottom:8,borderBottom:"2px solid #D97706",display:"flex",alignItems:"center",gap:6}}>
                    <span style={{fontSize:13}}>&#9888;</span> Objection Responses
                  </div>
                  {loadingSignal && OBJECTIONS.includes(loadingSignal) && (
                    <div style={{...S.card,display:"flex",alignItems:"center",gap:9,color:"#9C978D",fontSize:12,padding:13}}>
                      <div style={{width:13,height:13,border:"2px solid #E5E1D8",borderTopColor:"#D94F0A",borderRadius:"50%",animation:"ncc-spin .7s linear infinite",flexShrink:0}} />
                      Handling "{loadingSignal}"...
                    </div>
                  )}
                  {objFeed.map((item,i) => (
                    <div key={i} style={{...S.feedCard,borderLeft:"3px solid #D97706",paddingLeft:16}}>
                      <div style={{fontSize:10,fontWeight:700,letterSpacing:0.5,textTransform:"uppercase",color:"#D97706",marginBottom:7}}>{item.trigger}<span style={{fontWeight:400,color:"#9C978D",marginLeft:6}}>{item.ts}</span></div>
                      <div style={{fontSize:13,color:"#1A1916",lineHeight:1.65,marginBottom:9}}>{item.response}</div>
                      <div style={{fontSize:11,color:"#5A5650",borderTop:"1px solid #E5E1D8",paddingTop:8,fontStyle:"italic",lineHeight:1.4}}><b style={{fontStyle:"normal",color:"#D97706"}}>Follow-up: </b>{item.followUp}</div>
                    </div>
                  ))}
                </div>
                {/* Competitor feed */}
                <div style={{display:"flex",flexDirection:"column",gap:10}}>
                  <div style={{fontSize:11,fontWeight:700,letterSpacing:0.5,textTransform:"uppercase",color:"#2952CC",paddingBottom:8,borderBottom:"2px solid #2952CC",display:"flex",alignItems:"center",gap:6}}>
                    <span style={{fontSize:13}}>&#9876;</span> Competitor Responses
                  </div>
                  {loadingSignal && COMPETITORS.includes(loadingSignal) && (
                    <div style={{...S.card,display:"flex",alignItems:"center",gap:9,color:"#9C978D",fontSize:12,padding:13}}>
                      <div style={{width:13,height:13,border:"2px solid #E5E1D8",borderTopColor:"#D94F0A",borderRadius:"50%",animation:"ncc-spin .7s linear infinite",flexShrink:0}} />
                      Positioning vs "{loadingSignal}"...
                    </div>
                  )}
                  {compFeed.map((item,i) => (
                    <div key={i} style={{...S.feedCard,borderLeft:"3px solid #2952CC",paddingLeft:16}}>
                      <div style={{fontSize:10,fontWeight:700,letterSpacing:0.5,textTransform:"uppercase",color:"#2952CC",marginBottom:7}}>{item.trigger}<span style={{fontWeight:400,color:"#9C978D",marginLeft:6}}>{item.ts}</span></div>
                      <div style={{fontSize:13,color:"#1A1916",lineHeight:1.65,marginBottom:9}}>{item.response}</div>
                      <div style={{fontSize:11,color:"#5A5650",borderTop:"1px solid #E5E1D8",paddingTop:8,fontStyle:"italic",lineHeight:1.4}}><b style={{fontStyle:"normal",color:"#2952CC"}}>Follow-up: </b>{item.followUp}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── REP RULES (always visible) ── */}
            <div style={S.card}>
              <div style={S.cardTitle}>Rep Rules</div>
              {NARRATIVE.rules.map(r => (
                <div key={r.num} style={S.ruleRow}>
                  <div style={S.ruleNum}>{r.num}.</div>
                  <div>
                    <div style={S.ruleText}><b>{r.rule}</b></div>
                    <div style={S.ruleDetail}>{r.detail}</div>
                  </div>
                </div>
              ))}
            </div>

          </div>
        </div>
      </div>
    </>
  );
}

export default function NewColdCall() {
  return <NewColdCallInner />;
}
