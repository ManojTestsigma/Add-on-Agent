import { useState, useCallback, useRef, useEffect } from "react";
import AppNav from "../AppNav";
import { getUserName } from "../auth";
import { useHistory } from "../useHistory";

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
  {city:"Bristol",country:"UK",geo:"EMEA"},{city:"Leeds",country:"UK",geo:"EMEA"},
  {city:"Glasgow",country:"UK",geo:"EMEA"},{city:"Cambridge",country:"UK",geo:"EMEA"},
  {city:"Berlin",country:"Germany",geo:"EMEA"},{city:"Munich",country:"Germany",geo:"EMEA"},
  {city:"Hamburg",country:"Germany",geo:"EMEA"},{city:"Frankfurt",country:"Germany",geo:"EMEA"},
  {city:"Zurich",country:"Switzerland",geo:"EMEA"},{city:"Vienna",country:"Austria",geo:"EMEA"},
  {city:"Paris",country:"France",geo:"EMEA"},{city:"Amsterdam",country:"Netherlands",geo:"EMEA"},
  {city:"Rotterdam",country:"Netherlands",geo:"EMEA"},{city:"Brussels",country:"Belgium",geo:"EMEA"},
  {city:"Madrid",country:"Spain",geo:"EMEA"},{city:"Barcelona",country:"Spain",geo:"EMEA"},
  {city:"Stockholm",country:"Sweden",geo:"EMEA"},{city:"Copenhagen",country:"Denmark",geo:"EMEA"},
  {city:"Oslo",country:"Norway",geo:"EMEA"},{city:"Helsinki",country:"Finland",geo:"EMEA"},
  {city:"Milan",country:"Italy",geo:"EMEA"},{city:"Rome",country:"Italy",geo:"EMEA"},
  {city:"Dublin",country:"Ireland",geo:"EMEA"},{city:"Warsaw",country:"Poland",geo:"EMEA"},
  {city:"Dubai",country:"UAE",geo:"EMEA"},{city:"Abu Dhabi",country:"UAE",geo:"EMEA"},
  {city:"Riyadh",country:"Saudi Arabia",geo:"EMEA"},{city:"Tel Aviv",country:"Israel",geo:"EMEA"},
  {city:"Istanbul",country:"Turkey",geo:"EMEA"},{city:"Cairo",country:"Egypt",geo:"EMEA"},
  {city:"Johannesburg",country:"South Africa",geo:"EMEA"},{city:"Nairobi",country:"Kenya",geo:"EMEA"},
  {city:"Bangalore",country:"India",geo:"India"},{city:"Bengaluru",country:"India",geo:"India"},
  {city:"Mumbai",country:"India",geo:"India"},{city:"Delhi",country:"India",geo:"India"},
  {city:"Hyderabad",country:"India",geo:"India"},{city:"Chennai",country:"India",geo:"India"},
  {city:"Pune",country:"India",geo:"India"},{city:"Kolkata",country:"India",geo:"India"},
  {city:"Noida",country:"India",geo:"India"},{city:"Gurgaon",country:"India",geo:"India"},
  {city:"Gurugram",country:"India",geo:"India"},{city:"Kochi",country:"India",geo:"India"},
  {city:"Jaipur",country:"India",geo:"India"},{city:"Ahmedabad",country:"India",geo:"India"},
  {city:"Singapore",country:"Singapore",geo:"APAC"},{city:"Kuala Lumpur",country:"Malaysia",geo:"APAC"},
  {city:"Jakarta",country:"Indonesia",geo:"APAC"},{city:"Bangkok",country:"Thailand",geo:"APAC"},
  {city:"Manila",country:"Philippines",geo:"APAC"},{city:"Tokyo",country:"Japan",geo:"APAC"},
  {city:"Osaka",country:"Japan",geo:"APAC"},{city:"Seoul",country:"South Korea",geo:"APAC"},
  {city:"Hong Kong",country:"Hong Kong",geo:"APAC"},{city:"Taipei",country:"Taiwan",geo:"APAC"},
  {city:"Shanghai",country:"China",geo:"APAC"},{city:"Beijing",country:"China",geo:"APAC"},
  {city:"Sydney",country:"Australia",geo:"APAC"},{city:"Melbourne",country:"Australia",geo:"APAC"},
  {city:"Brisbane",country:"Australia",geo:"APAC"},{city:"Auckland",country:"New Zealand",geo:"APAC"},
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
    <div className="pf sm" ref={ref} style={{position:"relative"}}>
      <div className="pf-label">City</div>
      <input className="fi" placeholder="e.g. London, Mumbai…" value={city}
        onChange={handleChange} onKeyDown={handleKey} autoComplete="off"
        onFocus={() => { if (suggs.length > 0) setOpen(true); }} />
      {open && suggs.length > 0 && (
        <div style={{position:"absolute",top:"100%",left:0,right:0,zIndex:200,
          background:"#1C1A17",border:"1px solid #3E3C38",borderRadius:8,
          boxShadow:"0 8px 24px rgba(0,0,0,.5)",overflow:"hidden",marginTop:2}}>
          {suggs.map((s, i) => (
            <div key={s.city+s.country} onMouseDown={() => pick(s)}
              style={{padding:"8px 12px",cursor:"pointer",fontSize:13,
                display:"flex",justifyContent:"space-between",alignItems:"center",
                background: i === idx ? "rgba(217,79,10,0.12)" : "transparent",
                color: i === idx ? "#D94F0A" : "#D4CFC8",
                borderBottom: i < suggs.length - 1 ? "1px solid #2E2C28" : "none"}}
              onMouseEnter={() => setIdx(i)}>
              <span>{s.city}</span>
              <span style={{fontSize:11,color:"#6B6760"}}>{s.country}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Data ─────────────────────────────────────────────────────────
const PERSONAS   = ["QA Manager", "VP Engineering", "CTO", "Director of QA", "SDET Lead", "Head of Quality", "Engineering Manager", "QA Lead", "Director of Engineering", "VP Product", "Dev Manager", "Release Manager"];
const INDUSTRIES = ["Banking / Financial Services", "Finance / Fintech", "Insurance", "Healthcare", "Pharma / Life Sciences", "SaaS / Software", "E-commerce / Retail", "Telecom", "Government / Public Sector", "Manufacturing", "Media & Entertainment", "Education / EdTech", "Automotive", "Energy / Utilities", "Logistics / Supply Chain", "Travel & Hospitality", "Retail", "Professional Services"];
const GEOS       = ["NAMER", "EMEA", "APAC", "India"];
const COMPETITORS= ["Playwright", "Selenium", "Cypress", "Claude Code", "Claude Cowork", "BrowserStack", "Appium", "Provar", "Tricentis", "Katalon", "TestRail", "UFT / Micro Focus"];
const OBJECTIONS = ["Too expensive", "Already have a solution", "Not a priority", "We use open source", "Devs own testing", "Evaluating others", "Need more stakeholders", "Cutting budget", "We use AI now", "Happy with current process"];

const CUSTOMER_PROOF = {
  "Finance / Fintech": [
    { logo:"TS", name:"TruStage",    sub:"Financial Services · $3B+ revenue",   metric:"35% faster deployments",      detail:"Reduced application deployment time by 35% through automated regression at scale." },
    { logo:"IC", name:"InCred",      sub:"Fintech Lending, India",               metric:"Eliminated maintenance overhead", detail:"Auto-healing locators kept tests stable across frequent UI updates — no developer dependency." },
    { logo:"SB", name:"SBG Funding", sub:"Business Lending",                     metric:"Replaced Playwright entirely",  detail:"Moved from high-code Playwright to plain English test writing. QA now fully independent." },
  ],
  "Healthcare": [
    { logo:"EQ", name:"EDQM", sub:"EU Pharma Regulatory Agency", metric:"Enterprise deployment", detail:"Regulatory-grade test automation with full audit trail and traceability for pharmaceutical standards." },
  ],
  "Insurance": [
    { logo:"TS", name:"TruStage", sub:"Insurance / Credit Unions", metric:"35% faster deployments", detail:"Reduced deployment cycles by 35%. $3B+ revenue. QA at enterprise scale, one platform." },
    { logo:"UL", name:"USIC LLC", sub:"Field Services", metric:"Manual → fully automated", detail:"Manual testers now own automation without writing code. Complete QA independence from engineering." },
  ],
  "Pharma / Life Sciences": [
    { logo:"EQ", name:"EDQM",      sub:"EU Regulatory / Pharma",  metric:"Regulatory-grade automation",   detail:"Full compliance traceability and audit trail. Enterprise platform for pharmaceutical standards body." },
    { logo:"NG", name:"Nagra DTV", sub:"Media Technology",         metric:"400% faster test creation",     detail:"1–2 days per test → 3–4 tests/day. 2,500 tests automated in 8 months across Android, iOS, Browser." },
  ],
  "E-commerce / Retail": [
    { logo:"SF", name:"Spendflo", sub:"SaaS / Spend Management",    metric:"50% less testing time",  detail:"16 man-hours/week manual regression → 25-minute automated runs. ROI in weeks." },
    { logo:"VN", name:"Verndale", sub:"Digital Experience Agency",   metric:"30–40% time savings",    detail:"Replaced Selenium. Fixes that took hours now resolved in under 30 minutes." },
  ],
  "SaaS / Software": [
    { logo:"AR", name:"Articulate", sub:"EdTech SaaS",            metric:"Beat 4 competitors",      detail:"Chose Testsigma over Worksoft, Cypress, Playwright, and Leapwork for unified end-to-end coverage." },
    { logo:"SF", name:"Spendflo",   sub:"Spend Management SaaS",  metric:"50% less testing time",   detail:"16 man-hours/week → 25-minute automated runs. Full regression on every release." },
  ],
  "Government / Public Sector": [
    { logo:"CC", name:"Crown Commercial Service", sub:"UK Government Procurement", metric:"Auto-healing for Salesforce", detail:"Auto-healing has been a game-changer for frequent Salesforce updates. — Amrutha Sireesh, Lead QAT Analyst" },
    { logo:"EQ", name:"EDQM", sub:"EU Regulatory Agency", metric:"Enterprise compliance automation", detail:"Regulatory-grade traceability and audit trail for pharmaceutical agency." },
  ],
  "Telecom": [
    { logo:"NG", name:"Nagra DTV", sub:"Pay-TV / OTT Platform", metric:"400% faster test creation", detail:"2,500 cross-platform tests in CI/CD daily. Android, iOS, and Browser — one platform." },
  ],
};

// ─── API call ─────────────────────────────────────────────────────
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
  const text = data.content?.map(b => b.text || "").join("") || "";
  try { return JSON.parse(text.replace(/```json\n?|```\n?/g, "").trim()); }
  catch { return { raw: text }; }
}

const trunc = (s, n = 300) => s ? String(s).slice(0, n) + (String(s).length > n ? "…" : "") : "—";

async function generateBrief({ company, city, country, persona, industry, geo, attiveContext }) {
  const attiveSection = attiveContext
    ? `\n\nACCOUNT INTELLIGENCE (ground truth — prioritise over general knowledge):\n- Overview: ${trunc(attiveContext.overview)}\n- Pain Points: ${trunc(attiveContext.painPoints)}\n- Conversations: ${trunc(attiveContext.conversations)}\n- Recent Activity: ${trunc(attiveContext.recentActivity)}`
    : "";
  return callClaude(
    `You are a B2B sales intelligence expert for Testsigma, an AI-first test automation platform.
Key differentiators: unified platform (web + mobile + API + Salesforce), Atto AI agent with intent-based self-healing, AI-first TMS, CI/CD autonomy, QA ownership without code.
Core message: "Your QA team never falls behind again."
Be specific and tailored — no generic filler. Return ONLY valid JSON, no markdown.`,
    `Generate a complete pre-call brief:
Company: "${company}", City: "${city}", Country: "${country}"
Persona: ${persona} | Industry: ${industry} | Geo: ${geo}${attiveSection}

Return exactly:
{
  "snapshot": "2 crisp sentences about the company",
  "funding": "Funding stage or size estimate",
  "recentNews": ["item 1", "item 2", "item 3"],
  "techSignals": ["signal 1", "signal 2"],
  "keyExecs": [{"name":"Name","title":"Title"},{"name":"Name","title":"Title"},{"name":"Name","title":"Title"}],
  "callAngle": "1–2 sentences: specific angle combining company + persona + industry",
  "openingLine": "Confident, human 2–3 sentence cold call opener specific to ${geo} and ${industry}. Sound like a person, not a script.",
  "toneEmoji": "one emoji",
  "toneNote": "Brief tone guidance for this call",
  "discoveryQuestions": ["Q1 tailored to persona/industry", "Q2", "Q3"]
}`
  );
}

async function getSignalResponse({ type, signal, persona, industry, company }) {
  return callClaude(
    type === "competitor"
      ? `Competitive intelligence expert for Testsigma. Sharp, confident positioning. Never disparage — reframe. For Claude tools: "Claude + Testsigma" framing. For Playwright/Selenium: fragmented toolchain story. Return ONLY valid JSON.`
      : `Testsigma sales coach. Empathetic, confident objection handling. 2–3 sentences. Redirect to value. Return ONLY valid JSON.`,
    `${type === "competitor" ? "Competitor mentioned" : "Objection"}: "${signal}"
Persona: ${persona} | Industry: ${industry} | Company: ${company}
Return: { "response": "2–3 sentence scripted response", "followUp": "one sharp follow-up question" }`
  );
}

// ─── Styles ───────────────────────────────────────────────────────
const css = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --bg: #F4F2EE; --white: #FFFFFF; --border: #E5E1D8; --border2: #D4CFC4;
  --text: #18160F; --text2: #5A5650; --text3: #9C978D;
  --orange: #D94F0A; --orange-bg: #FEF3EE; --orange-bdr: #F5C9B3;
  --blue: #2952CC; --blue-bg: #EEF2FE; --blue-bdr: #BACAF8;
  --amber: #A85C07; --amber-bg: #FFFAEB; --amber-bdr: #F6D88A;
  --panel-bg: #111009; --panel-border: #2A2820; --panel-text: #F0EDE6;
  --panel-muted: #6B6760; --panel-subtle: #1E1C18;
  --sans: 'Plus Jakarta Sans', sans-serif; --mono: 'JetBrains Mono', monospace;
}
.cc-app { display:flex; flex-direction:column; height:calc(100vh - 48px); overflow:hidden; font-family:var(--sans); overscroll-behavior:none; }
.prebar { flex-shrink:0; background:var(--white); border-bottom:1px solid var(--border); padding:14px 20px; position:relative; z-index:10; }
.prebar-label { font-size:10px; font-weight:600; letter-spacing:1.2px; text-transform:uppercase; color:var(--text3); margin-bottom:10px; }
.prebar-fields { display:flex; gap:10px; align-items:flex-end; }
.pf { display:flex; flex-direction:column; gap:4px; }
.pf-label { font-size:10px; font-weight:600; letter-spacing:0.4px; color:var(--text3); text-transform:uppercase; }
.pf.co { flex:2; } .pf.sm { flex:1; } .pf.md { flex:1.4; }
input.fi, select.fi {
  padding:8px 11px; border:1.5px solid var(--border); border-radius:7px;
  font-family:var(--sans); font-size:13px; color:var(--text); background:var(--bg);
  outline:none; transition:border-color .15s; width:100%;
}
input.fi:focus, select.fi:focus { border-color:var(--orange); background:var(--white); }
input.fi::placeholder { color:var(--text3); }
select.fi { appearance:none; cursor:pointer; background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%239C978D' stroke-width='2.5'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E"); background-repeat:no-repeat; background-position:right 9px center; background-color:var(--bg); padding-right:26px; }
select.fi option { background:white; color:var(--text); }
.gen-btn { padding:8px 20px; background:var(--orange); border:none; border-radius:7px; font-family:var(--sans); font-size:13px; font-weight:600; color:white; cursor:pointer; white-space:nowrap; transition:background .15s; display:flex; align-items:center; gap:7px; flex-shrink:0; height:36px; align-self:flex-end; }
.gen-btn:hover:not(:disabled) { background:#BE420A; }
.gen-btn:disabled { opacity:.4; cursor:not-allowed; }
.gen-spinner { width:13px; height:13px; border:2px solid rgba(255,255,255,.3); border-top-color:white; border-radius:50%; animation:spin .7s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }
.cc-body { display:grid; grid-template-columns:280px 1fr; flex:1; overflow:hidden; min-height:0; }
.left { background:var(--panel-bg); overflow-y:auto; display:flex; flex-direction:column; box-shadow:inset -1px 0 0 var(--panel-border); }
.left::-webkit-scrollbar { width:3px; }
.left::-webkit-scrollbar-thumb { background:#2A2820; border-radius:3px; }
.left-inner { padding:18px 16px; display:flex; flex-direction:column; gap:0; }
.panel-hdr { display:flex; align-items:center; gap:8px; margin-bottom:14px; }
.panel-title { font-size:11px; font-weight:700; letter-spacing:1px; text-transform:uppercase; color:#F0EDE6; }
.rec-dot { width:8px; height:8px; border-radius:50%; background:#EF4444; flex-shrink:0; animation:recpulse 2s ease-in-out infinite; }
@keyframes recpulse { 0%{box-shadow:0 0 0 0 rgba(239,68,68,.5);} 60%{box-shadow:0 0 0 5px rgba(239,68,68,0);} 100%{box-shadow:0 0 0 0 rgba(239,68,68,0);} }
.cta-block { margin-bottom:18px; }
.cta-main { font-size:15px; font-weight:700; color:#F0EDE6; line-height:1.35; margin-bottom:5px; }
.cta-main span { background:linear-gradient(90deg,var(--orange) 0%,#F97316 100%); -webkit-background-clip:text; -webkit-text-fill-color:transparent; }
.cta-sub { font-size:12px; color:var(--panel-muted); line-height:1.5; }
.sig-section { margin-bottom:16px; }
.sig-section-hdr { display:flex; align-items:center; gap:7px; margin-bottom:8px; }
.sig-section-title { font-size:10px; font-weight:700; letter-spacing:1px; text-transform:uppercase; }
.sig-section-hint { font-size:10px; color:var(--panel-muted); margin-bottom:8px; line-height:1.4; }
.sig-chips { display:flex; flex-wrap:wrap; gap:5px; }
.sig-chip { padding:4px 9px; border-radius:5px; font-size:11px; font-weight:500; cursor:pointer; transition:all .12s; user-select:none; border:1px solid; }
.sig-chip.comp { background:#1A1916; border-color:#2E2C26; color:#7A776E; }
.sig-chip.comp:hover { background:#1A2340; border-color:var(--blue-bdr); color:#8AABF7; }
.sig-chip.comp.done { background:#1A2340; border-color:var(--blue-bdr); color:#8AABF7; font-weight:600; }
.sig-chip.obj { background:#1A1916; border-color:#2E2C26; color:#7A776E; }
.sig-chip.obj:hover { background:#241800; border-color:#B45309; color:#F59E0B; }
.sig-chip.obj.done { background:#241800; border-color:#B45309; color:#F59E0B; font-weight:600; }
.panel-divider { height:1px; background:var(--panel-border); margin:14px 0; }
.pain-label { font-size:10px; font-weight:700; letter-spacing:1px; text-transform:uppercase; color:var(--panel-muted); margin-bottom:6px; }
.pain-area { width:100%; background:#1A1916; border:1px solid #2E2C26; border-radius:7px; padding:9px 11px; font-family:var(--sans); font-size:12px; color:#B0ADA6; resize:none; outline:none; min-height:80px; line-height:1.5; transition:border-color .15s; }
.pain-area:focus { border-color:#4A4740; }
.pain-area::placeholder { color:#4A4740; }
.panel-tip { font-size:10px; color:#3D3B36; line-height:1.5; margin-top:10px; text-align:center; }
.right { overflow-y:auto; padding:20px; display:flex; flex-direction:column; gap:16px; background:var(--bg); }
.right::-webkit-scrollbar { width:4px; }
.right::-webkit-scrollbar-thumb { background:var(--border2); border-radius:4px; }
.empty { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; color:var(--text3); text-align:center; padding:60px 40px; }
.empty-icon { font-size:30px; opacity:.3; }
.empty-title { font-size:15px; font-weight:600; color:var(--text2); }
.empty-sub { font-size:13px; color:var(--text3); line-height:1.6; max-width:340px; }
.card { background:var(--white); border:1px solid var(--border); border-radius:12px; padding:18px; animation:fadeup .25s ease both; }
@keyframes fadeup { from{opacity:0;transform:translateY(6px);} to{opacity:1;transform:translateY(0);} }
.card-title { font-size:13px; font-weight:700; color:var(--text); margin-bottom:14px; display:flex; align-items:center; gap:7px; }
.top-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:14px; }
.intel-grid { display:flex; flex-direction:column; gap:8px; }
.intel-2col { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.iblock { background:var(--bg); border:1px solid var(--border); border-radius:8px; padding:10px 12px; }
.iblock.accent { background:var(--orange-bg); border-color:var(--orange-bdr); }
.ilabel { font-size:9px; font-weight:700; letter-spacing:1px; text-transform:uppercase; color:var(--orange); margin-bottom:5px; }
.itext { font-size:12px; color:var(--text2); line-height:1.5; }
.ilist { list-style:none; display:flex; flex-direction:column; gap:3px; }
.ilist li { font-size:12px; color:var(--text2); padding-left:11px; position:relative; }
.ilist li::before { content:'–'; position:absolute; left:0; color:var(--text3); }
.exec-row { display:flex; flex-wrap:wrap; gap:5px; }
.exec-chip { background:var(--white); border:1px solid var(--border); border-radius:6px; padding:5px 9px; }
.exec-name { font-size:11px; font-weight:600; color:var(--text); }
.exec-title { font-size:10px; color:var(--text3); }
.opening { background:var(--orange-bg); border:1px solid var(--orange-bdr); border-radius:9px; padding:14px; }
.opening-lbl { font-size:9px; font-weight:700; letter-spacing:1px; text-transform:uppercase; color:var(--orange); margin-bottom:7px; }
.opening-text { font-size:13px; color:var(--text); line-height:1.7; font-style:italic; }
.tone-row { display:flex; align-items:flex-start; gap:9px; background:var(--bg); border:1px solid var(--border); border-radius:8px; padding:9px 12px; }
.tone-emoji { font-size:15px; flex-shrink:0; }
.tone-text { font-size:12px; color:var(--text2); line-height:1.45; }
.tone-text b { color:var(--text); }
.q-list { display:flex; flex-direction:column; gap:8px; }
.q-row { display:flex; gap:9px; }
.q-num { font-family:var(--mono); font-size:11px; font-weight:500; color:var(--orange); flex-shrink:0; width:16px; margin-top:1px; }
.q-text { font-size:13px; color:var(--text); line-height:1.55; }
.proof-list { display:flex; flex-direction:column; gap:8px; }
.proof-card { display:flex; align-items:flex-start; gap:11px; background:var(--bg); border:1px solid var(--border); border-radius:8px; padding:11px; }
.proof-logo { width:34px; height:34px; border-radius:7px; background:var(--orange-bg); border:1px solid var(--orange-bdr); display:flex; align-items:center; justify-content:center; font-family:var(--mono); font-size:10px; font-weight:500; color:var(--orange); flex-shrink:0; }
.proof-name { font-size:12px; font-weight:700; color:var(--text); }
.proof-sub  { font-size:10px; color:var(--text3); margin-top:1px; }
.proof-metric { font-size:12px; font-weight:600; color:var(--orange); margin-top:4px; }
.proof-detail { font-size:11px; color:var(--text2); margin-top:2px; line-height:1.4; }
.feed-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.feed-col { display:flex; flex-direction:column; gap:10px; }
.feed-hdr { font-size:11px; font-weight:700; letter-spacing:0.5px; text-transform:uppercase; color:var(--text3); padding-bottom:8px; border-bottom:1px solid var(--border); margin-bottom:2px; }
.feed-empty { font-size:12px; color:var(--text3); padding:12px 0; }
.rcard { background:var(--white); border:1px solid var(--border); border-radius:10px; padding:13px; animation:fadeup .2s ease both; position:relative; overflow:hidden; }
.rcard::before { content:''; position:absolute; left:0; top:0; bottom:0; width:3px; }
.rcard.obj::before { background:var(--amber); }
.rcard.cmp::before { background:var(--blue); }
.rcard-trigger { font-size:10px; font-weight:700; letter-spacing:0.5px; text-transform:uppercase; margin-bottom:7px; padding-left:10px; }
.rcard.obj .rcard-trigger { color:var(--amber); }
.rcard.cmp .rcard-trigger { color:var(--blue); }
.rcard-time { font-weight:400; color:var(--text3); margin-left:6px; }
.rcard-body { font-size:13px; color:var(--text); line-height:1.65; margin-bottom:9px; padding-left:10px; }
.rcard-follow { font-size:11px; color:var(--text2); border-top:1px solid var(--border); padding-top:8px; padding-left:10px; font-style:italic; line-height:1.4; }
.rcard-follow b { font-style:normal; }
.rcard.obj .rcard-follow b { color:var(--amber); }
.rcard.cmp .rcard-follow b { color:var(--blue); }
.loading-card { background:var(--white); border:1px solid var(--border); border-radius:10px; padding:13px; display:flex; align-items:center; gap:9px; color:var(--text3); font-size:12px; }
.spin { width:13px; height:13px; border:2px solid var(--border); border-top-color:var(--orange); border-radius:50%; animation:spin .7s linear infinite; flex-shrink:0; }
.ctx-bar { display:flex; flex-wrap:wrap; gap:6px; }
.ctx-tag { padding:3px 10px; border-radius:100px; font-size:11px; font-weight:500; background:var(--orange-bg); color:var(--orange); border:1px solid var(--orange-bdr); }
`;

// ─── Component ────────────────────────────────────────────────────
function ColdCallInner() {
  const [company,   setCompany]   = useState("");
  const [city,      setCity]      = useState("");
  const [country,   setCountry]   = useState("");
  const [persona,   setPersona]   = useState("");
  const [industry,  setIndustry]  = useState("");
  const [geo,       setGeo]       = useState("");
  const [generating,setGenerating]= useState(false);
  const [brief,     setBrief]     = useState(null);
  const [painPoints,setPainPoints]= useState("");
  const [attiveStatus, setAttiveStatus] = useState(null);
  const [attiveSyncing, setAttiveSyncing] = useState(false);
  const [objFeed,   setObjFeed]   = useState([]);
  const [compFeed,  setCompFeed]  = useState([]);
  const [loadingSignal, setLoadingSignal] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const feedRef  = useRef(null);
  const canGenerate = company.trim() && persona && industry && geo;
  const proofCards  = CUSTOMER_PROOF[industry] || [];
  const { entries: historyEntries, saveEntry, deleteEntry, relativeTime } = useHistory("cold-call");

  const handleAttiveSync = useCallback(async () => {
    setAttiveSyncing(true); setAttiveStatus('syncing');
    try {
      const r = await fetch('/api/attive-sync', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountName: company }),
      });
      const d = await r.json();
      setAttiveStatus(d.success ? 'synced' : 'error');
    } catch { setAttiveStatus('error'); }
    setAttiveSyncing(false);
  }, [company]);

  const handleGenerate = useCallback(async () => {
    if (!canGenerate || generating) return;
    setGenerating(true);
    setBrief(null); setObjFeed([]); setCompFeed([]); setPainPoints(""); setAttiveStatus(null);

    // Run Attive check and brief generation truly in parallel
    const [attiveResult, briefResult] = await Promise.allSettled([
      fetch('/api/attive-data', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountName: company, view: 'coldcall' }),
      }).then(r => r.json()),
      generateBrief({ company, city, country, persona, industry, geo, attiveContext: null }),
    ]);

    // Process Attive result
    let attiveContext = null;
    if (attiveResult.status === 'fulfilled' && attiveResult.value?.data && !attiveResult.value?.error) {
      attiveContext = attiveResult.value.data;
      setAttiveStatus('found');
    } else {
      setAttiveStatus('missing');
    }

    // If Attive data found, regenerate brief with context (fast second call with richer data)
    let brief = briefResult.status === 'fulfilled' ? briefResult.value : null;
    if (attiveContext && brief) {
      try { brief = await generateBrief({ company, city, country, persona, industry, geo, attiveContext }); }
      catch (e) { console.error(e); }
    }
    setBrief(brief);
    if (brief) {
      logAnalytics("ColdCall", getUserName(), company);
      saveEntry(
        { company, city, country, persona, industry, geo },
        { brief },
        `${company}${persona ? ' — ' + persona : ''}`
      );
    }
    setGenerating(false);
  }, [company, city, country, persona, industry, geo, canGenerate, generating, saveEntry]);

  const handleSignal = useCallback(async (type, signal) => {
    const feed = type === "obj" ? objFeed : compFeed;
    if (feed.find(f => f.trigger === signal) || loadingSignal) return;
    setLoadingSignal(signal);
    try {
      const r = await getSignalResponse({ type: type === "comp" ? "competitor" : "objection", signal, persona, industry, company });
      const entry = { trigger: signal, response: r.response, followUp: r.followUp, ts: new Date().toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" }) };
      if (type === "obj") setObjFeed(prev => [entry, ...prev]);
      else                setCompFeed(prev => [entry, ...prev]);
      setTimeout(() => feedRef.current?.scrollIntoView({ behavior:"smooth", block:"start" }), 80);
    } catch (e) { console.error(e); }
    setLoadingSignal(null);
  }, [objFeed, compFeed, loadingSignal, persona, industry, company]);

  return (
    <>
      <style>{css}</style>
      <div className="cc-app">
        {/* Pre-call bar */}
        <div className="prebar">
          <div className="prebar-label">Pre-call setup</div>
          <div className="prebar-fields">
            <div className="pf co"><div className="pf-label">Company</div><input className="fi" placeholder="e.g. Barclays, Siemens..." value={company} onChange={e=>setCompany(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleGenerate()} /></div>
            <CityAutocomplete city={city} setCity={setCity} setCountry={setCountry} setGeo={setGeo} />
            <div className="pf sm"><div className="pf-label">Country</div><input className="fi" placeholder="Auto-filled" value={country} onChange={e=>setCountry(e.target.value)} /></div>
            <div className="pf md"><div className="pf-label">Persona</div>
              <select className="fi" value={persona} onChange={e=>setPersona(e.target.value)}>
                <option value="">Select...</option>{PERSONAS.map(p=><option key={p}>{p}</option>)}
              </select>
            </div>
            <div className="pf md"><div className="pf-label">Industry</div>
              <select className="fi" value={industry} onChange={e=>setIndustry(e.target.value)}>
                <option value="">Select...</option>{INDUSTRIES.map(i=><option key={i}>{i}</option>)}
              </select>
            </div>
            <div className="pf md"><div className="pf-label">Geography</div>
              <select className="fi" value={geo} onChange={e=>setGeo(e.target.value)}>
                <option value="">Select...</option>{GEOS.map(g=><option key={g}>{g}</option>)}
              </select>
            </div>
            <button className="gen-btn" onClick={handleGenerate} disabled={!canGenerate||generating}>
              {generating ? <><div className="gen-spinner"/> Generating...</> : "Generate Brief →"}
            </button>
            <button
              onClick={() => setShowHistory(h => !h)}
              style={{
                padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                border: showHistory ? "1px solid rgba(217,79,10,0.3)" : "1px solid #E5E1D8",
                background: showHistory ? "rgba(217,79,10,0.08)" : "#fff",
                color: showHistory ? "#D94F0A" : "#9C978D",
                cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
              }}
            >🕐 {historyEntries.length > 0 ? historyEntries.length : ""}</button>
          </div>
        </div>

        {/* Body */}
        <div className="cc-body">
          {/* Left */}
          <div className="left">
            <div className="left-inner">
              <div className="panel-hdr"><div className="rec-dot"/><div className="panel-title">Live Call Signals</div></div>
              <div className="cta-block">
                <div className="cta-main">Prospect said something?<br/><span>Click it. Get your line.</span></div>
                <div className="cta-sub">Every chip gives you a ready-to-use response in under 5 seconds.</div>
              </div>
              <div className="sig-section">
                <div className="sig-section-hdr"><div className="sig-section-title" style={{color:"#8AABF7"}}>🛠 Tools they mention</div></div>
                <div className="sig-section-hint">Click the moment they name a tool.</div>
                <div className="sig-chips">
                  {COMPETITORS.map(c=>{const done=compFeed.find(f=>f.trigger===c);const loading=loadingSignal===c;return(
                    <div key={c} className={`sig-chip comp${done?" done":""}`} onClick={()=>brief&&handleSignal("comp",c)} style={{opacity:!brief?0.35:loading?0.5:1,cursor:!brief?"not-allowed":"pointer"}}>
                      {loading?"…":done?`✓ ${c}`:c}
                    </div>
                  );})}
                </div>
              </div>
              <div className="panel-divider"/>
              <div className="sig-section">
                <div className="sig-section-hdr"><div className="sig-section-title" style={{color:"#F59E0B"}}>⚡ Objections</div></div>
                <div className="sig-section-hint">Hear a pushback? Don't pause — click and keep going.</div>
                <div className="sig-chips">
                  {OBJECTIONS.map(o=>{const done=objFeed.find(f=>f.trigger===o);const loading=loadingSignal===o;return(
                    <div key={o} className={`sig-chip obj${done?" done":""}`} onClick={()=>brief&&handleSignal("obj",o)} style={{opacity:!brief?0.35:loading?0.5:1,cursor:!brief?"not-allowed":"pointer"}}>
                      {loading?"…":done?`✓ ${o}`:o}
                    </div>
                  );})}
                </div>
              </div>
              <div className="panel-divider"/>
              <div>
                <div className="pain-label">📝 Pain points</div>
                <textarea className="pain-area" placeholder="Type what they share..." value={painPoints} onChange={e=>setPainPoints(e.target.value)} rows={4}/>
              </div>
              <div className="panel-tip">Chips are greyed out until you generate a brief above.</div>
            </div>
          </div>

          {/* Right */}
          <div className="right">
            {!brief&&!generating&&(
              <div className="empty">
                <div className="empty-icon">⚡</div>
                <div className="empty-title">Ready when you are</div>
                <div className="empty-sub">Fill in the pre-call details above and hit Generate.</div>
              </div>
            )}
            {generating&&(
              <div className="card" style={{display:"flex",alignItems:"center",gap:10,color:"var(--text2)"}}>
                <div className="spin"/>Building brief for {company}{industry?` · ${industry}`:""}…
              </div>
            )}
            {brief&&!generating&&(
              <>
                <div className="ctx-bar">
                  {[company,persona,industry,geo].filter(Boolean).map((t,i)=><span key={i} className="ctx-tag">{t}</span>)}
                  {attiveStatus==='found'&&<span style={{padding:"3px 10px",borderRadius:100,fontSize:11,fontWeight:600,background:"rgba(5,150,105,0.12)",border:"1px solid rgba(5,150,105,0.3)",color:"#059669"}}>🧠 Enriched with Attive KB</span>}
                </div>
                {attiveStatus==='missing'&&(
                  <div style={{display:"flex",alignItems:"center",gap:12,padding:"10px 14px",background:"rgba(168,92,7,0.08)",border:"1px solid rgba(168,92,7,0.25)",borderRadius:10,fontSize:12}}>
                    <span style={{color:"#A85C07",flex:1}}>⚠️ <b>{company}</b> isn't in Attive KB yet. Sync it to get richer briefs — pain points, tech stack, and call history pulled automatically.</span>
                    <button onClick={handleAttiveSync} disabled={attiveSyncing} style={{padding:"6px 14px",borderRadius:7,border:"none",background:"#A85C07",color:"white",fontSize:12,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap",flexShrink:0}}>
                      Sync in Attive KB →
                    </button>
                  </div>
                )}
                {attiveStatus==='syncing'&&(
                  <div style={{display:"flex",alignItems:"center",gap:10,padding:"10px 14px",background:"rgba(168,92,7,0.06)",border:"1px solid rgba(168,92,7,0.2)",borderRadius:10,fontSize:12,color:"#A85C07"}}>
                    <div className="spin" style={{borderTopColor:"#A85C07"}}/> Syncing {company} from Attive — takes 20–40s…
                  </div>
                )}
                {attiveStatus==='synced'&&(
                  <div style={{display:"flex",alignItems:"center",gap:12,padding:"10px 14px",background:"rgba(5,150,105,0.08)",border:"1px solid rgba(5,150,105,0.3)",borderRadius:10,fontSize:12}}>
                    <span style={{color:"#059669",flex:1}}>✅ <b>{company}</b> synced in Attive KB. Regenerate the brief to get richer context.</span>
                    <button onClick={handleGenerate} style={{padding:"6px 14px",borderRadius:7,border:"none",background:"#059669",color:"white",fontSize:12,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap",flexShrink:0}}>
                      Regenerate Brief →
                    </button>
                  </div>
                )}
                {attiveStatus==='error'&&(
                  <div style={{padding:"10px 14px",background:"rgba(239,68,68,0.08)",border:"1px solid rgba(239,68,68,0.25)",borderRadius:10,fontSize:12,color:"#EF4444"}}>
                    ⚠️ Attive sync failed. Try again from the Attive KB app.
                  </div>
                )}
                <div className="top-grid">
                  <div className="card">
                    <div className="card-title">🏢 Company Brief</div>
                    <div className="intel-grid">
                      <div className="iblock"><div className="ilabel">Snapshot</div><div className="itext">{brief.snapshot}</div></div>
                      <div className="intel-2col">
                        <div className="iblock"><div className="ilabel">Funding</div><div className="itext">{brief.funding}</div></div>
                        <div className="iblock"><div className="ilabel">Tech Signals</div><ul className="ilist">{brief.techSignals?.map((s,i)=><li key={i}>{s}</li>)}</ul></div>
                      </div>
                      <div className="iblock"><div className="ilabel">Recent News</div><ul className="ilist">{brief.recentNews?.map((n,i)=><li key={i}>{n}</li>)}</ul></div>
                      <div className="iblock"><div className="ilabel">Key Execs</div><div className="exec-row">{brief.keyExecs?.map((e,i)=><div key={i} className="exec-chip"><div className="exec-name">{e.name}</div><div className="exec-title">{e.title}</div></div>)}</div></div>
                      <div className="iblock accent"><div className="ilabel">💡 Call Angle</div><div className="itext">{brief.callAngle}</div></div>
                    </div>
                  </div>
                  <div className="card">
                    <div className="card-title">📋 Battlecard</div>
                    <div style={{display:"flex",flexDirection:"column",gap:10}}>
                      <div className="opening"><div className="opening-lbl">🎤 Opening Line</div><div className="opening-text">"{brief.openingLine}"</div></div>
                      {brief.toneNote&&<div className="tone-row"><span className="tone-emoji">{brief.toneEmoji||"🎯"}</span><div className="tone-text"><b>Tone: </b>{brief.toneNote}</div></div>}
                      <div>
                        <div style={{fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"var(--text3)",marginBottom:8}}>Discovery Questions</div>
                        <div className="q-list">{brief.discoveryQuestions?.map((q,i)=><div key={i} className="q-row"><span className="q-num">{i+1}.</span><span className="q-text">{q}</span></div>)}</div>
                      </div>
                    </div>
                  </div>
                  <div className="card">
                    <div className="card-title">🏆 Customer Proof <span style={{fontSize:11,fontWeight:400,color:"var(--text3)"}}>· {industry}</span></div>
                    {proofCards.length>0?(
                      <div className="proof-list">{proofCards.slice(0,3).map((p,i)=>(
                        <div key={i} className="proof-card">
                          <div className="proof-logo">{p.logo}</div>
                          <div><div className="proof-name">{p.name}</div><div className="proof-sub">{p.sub}</div><div className="proof-metric">{p.metric}</div><div className="proof-detail">{p.detail}</div></div>
                        </div>
                      ))}</div>
                    ):(
                      <div style={{fontSize:12,color:"var(--text3)",lineHeight:1.6}}>530,863 production instances · 83.6% success rate · 3.7% false positive rate. No other vendor publishes this.</div>
                    )}
                  </div>
                </div>
                <div className="feed-grid" ref={feedRef}>
                  <div className="feed-col">
                    <div className="feed-hdr">⚡ Objection Responses</div>
                    {loadingSignal&&OBJECTIONS.includes(loadingSignal)&&<div className="loading-card"><div className="spin"/> Handling "{loadingSignal}"…</div>}
                    {objFeed.length===0&&!loadingSignal&&<div className="feed-empty">Click an objection chip when the prospect pushes back.</div>}
                    {objFeed.map((item,i)=>(
                      <div key={i} className="rcard obj">
                        <div className="rcard-trigger">{item.trigger}<span className="rcard-time">{item.ts}</span></div>
                        <div className="rcard-body">{item.response}</div>
                        <div className="rcard-follow"><b>Follow-up: </b>{item.followUp}</div>
                      </div>
                    ))}
                  </div>
                  <div className="feed-col">
                    <div className="feed-hdr">🛡 Competitor Responses</div>
                    {loadingSignal&&COMPETITORS.includes(loadingSignal)&&<div className="loading-card"><div className="spin"/> Positioning vs "{loadingSignal}"…</div>}
                    {compFeed.length===0&&!loadingSignal&&<div className="feed-empty">Click a tool chip the moment they mention it.</div>}
                    {compFeed.map((item,i)=>(
                      <div key={i} className="rcard cmp">
                        <div className="rcard-trigger">{item.trigger}<span className="rcard-time">{item.ts}</span></div>
                        <div className="rcard-body">{item.response}</div>
                        <div className="rcard-follow"><b>Follow-up: </b>{item.followUp}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── History panel ── */}
      {showHistory && (
        <div style={{
          position: "fixed", top: 0, right: 0, bottom: 0, width: 340,
          background: "#fff", borderLeft: "1px solid #E5E1D8",
          boxShadow: "-4px 0 24px rgba(0,0,0,0.08)", zIndex: 100,
          display: "flex", flexDirection: "column",
          fontFamily: "'Inter', sans-serif",
        }}>
          <div style={{
            padding: "16px 20px", borderBottom: "1px solid #E5E1D8",
            display: "flex", alignItems: "center", justifyContent: "space-between",
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#1A1916" }}>
              🕐 History ({historyEntries.length})
            </div>
            <button onClick={() => setShowHistory(false)} style={{
              background: "none", border: "none", fontSize: 18, color: "#9C978D",
              cursor: "pointer", padding: "2px 6px", lineHeight: 1,
            }}>×</button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "8px 0" }}>
            {historyEntries.length === 0 && (
              <div style={{ padding: "32px 20px", textAlign: "center", color: "#9C978D", fontSize: 13 }}>
                No history yet.
              </div>
            )}
            {historyEntries.map(entry => (
              <div key={entry.id} style={{
                padding: "12px 20px", borderBottom: "1px solid #F0EDE8",
                cursor: "pointer", transition: "background .1s",
              }}
                onMouseEnter={e => e.currentTarget.style.background = "#F5F2EE"}
                onMouseLeave={e => e.currentTarget.style.background = "transparent"}
              >
                <div style={{ fontSize: 12.5, fontWeight: 600, color: "#1A1916", marginBottom: 4 }}>
                  {entry.label}
                </div>
                <div style={{ fontSize: 11, color: "#9C978D", marginBottom: 8 }}>
                  {relativeTime(entry.ts)}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={() => {
                    setCompany(entry.input.company || "");
                    setCity(entry.input.city || "");
                    setCountry(entry.input.country || "");
                    setPersona(entry.input.persona || "");
                    setIndustry(entry.input.industry || "");
                    setGeo(entry.input.geo || "");
                    setBrief(entry.output.brief || null);
                    setShowHistory(false);
                  }} style={{
                    padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                    border: "1px solid #E5E1D8", background: "#fff", color: "#5A5650",
                    cursor: "pointer", fontFamily: "inherit",
                  }}>Load</button>
                  <button onClick={() => {
                    setCompany(entry.input.company || "");
                    setCity(entry.input.city || "");
                    setCountry(entry.input.country || "");
                    setPersona(entry.input.persona || "");
                    setIndustry(entry.input.industry || "");
                    setGeo(entry.input.geo || "");
                    setBrief(null);
                    setShowHistory(false);
                    // Trigger regeneration after state updates
                    setTimeout(() => handleGenerate(), 100);
                  }} style={{
                    padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                    border: "1px solid rgba(217,79,10,0.3)", background: "rgba(217,79,10,0.08)",
                    color: "#D94F0A", cursor: "pointer", fontFamily: "inherit",
                  }}>Re-run</button>
                  <button onClick={() => deleteEntry(entry.id)} title="Delete" style={{
                    padding: "4px 8px", borderRadius: 6, fontSize: 11,
                    border: "1px solid transparent", background: "none", color: "#C0BAB0",
                    cursor: "pointer", fontFamily: "inherit", marginLeft: "auto",
                  }}>🗑</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export default function ColdCall() {
  return (
    <>
      <AppNav appId="cold-call" />
      <div style={{ paddingTop: 48 }}>
        <ColdCallInner />
      </div>
    </>
  );
}
