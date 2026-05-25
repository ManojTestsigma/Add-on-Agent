import { useState, useCallback, useRef } from "react";
import AppNav from "../AppNav";
import { getUserName } from "../auth";

function logAnalytics(app, user, input) {
  fetch("/api/analytics", { method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ tab: app, row: { Timestamp: new Date().toISOString(), User: user||"Unknown", Input: input } }),
  }).catch(()=>{});
}

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const CI_COMPETITORS = [
  { id:"selenium",     name:"Selenium",          category:"Open Source",    emoji:"🟢" },
  { id:"playwright",   name:"Playwright",         category:"Open Source",    emoji:"🟩" },
  { id:"cypress",      name:"Cypress",            category:"Open Source",    emoji:"🌲" },
  { id:"appium",       name:"Appium",             category:"Mobile",         emoji:"📱" },
  { id:"browserstack", name:"BrowserStack",       category:"Cloud Platform", emoji:"🌐" },
  { id:"saucelabs",    name:"Sauce Labs",         category:"Cloud Platform", emoji:"🧪" },
  { id:"lambdatest",   name:"LambdaTest",         category:"Cloud Platform", emoji:"⚡" },
  { id:"katalon",      name:"Katalon",            category:"Test Platform",  emoji:"🔵" },
  { id:"tosca",        name:"Tosca",              category:"Enterprise",     emoji:"🏛" },
  { id:"tricentis",    name:"Tricentis",          category:"Enterprise",     emoji:"🔷" },
  { id:"testcomplete", name:"TestComplete",       category:"Enterprise",     emoji:"✅" },
  { id:"ranorex",      name:"Ranorex",            category:"Enterprise",     emoji:"🦊" },
  { id:"testim",       name:"Testim",             category:"AI Testing",     emoji:"🤖" },
  { id:"accelq",       name:"AccelQ",             category:"AI Testing",     emoji:"🚀" },
  { id:"claude",       name:"Claude / AI Coding", category:"AI Testing",     emoji:"🧠" },
  { id:"uipath",       name:"UiPath",             category:"Enterprise",     emoji:"🤖" },
];

const CI_CATEGORIES = ["All","Open Source","Mobile","Cloud Platform","Test Platform","Enterprise","AI Testing"];

const KNOWLEDGE_BASE = `# Testsigma Knowledge Base v1.0 — 2026-02-25

## PRODUCT IDENTITY
Testsigma = Unified AI Agentic Test Automation Platform: web, mobile (Android/iOS), API, desktop — one platform.
Atto = AI coworker with 6 specialist agents: Sprint Planner, Generator, Executor, Analyzer, Healer, Bug Reporter. Never "AI bot", "AI assistant", or "Atto AI".
Pitch: "One platform. AI-native. No coding required."

## CAPABILITIES
NLP plain-English authoring. AI Copilot. Visual recorder. Self-healing locators. Cloud execution included.
Parallel runs, cross-browser/device. CI/CD: Jenkins, CircleCI, GitHub Actions, Azure DevOps. Jira, Slack, Teams.

## PRICING
SMB $3K-$8K | Commercial $6K-$25K | Mid-Market $25K-$75K | Enterprise $75K-$455K (all /yr)
TCO advantage: Testsigma $25K-75K vs Selenium $200K-500K+ (SDETs + infra + maintenance)

## CUSTOMER WINS
FROM Selenium: Ceipal (10-12h → 4-5h exec), Infinera/Nokia ($100K+ savings, maintenance 1wk → 2hrs)
FROM Playwright+Katalon+BrowserStack: Kelp Global (5-6wks → 2-3 days)
DEALS WON: Credit Saison (coverage 30%→80%, 18/22 QAs automating), Sanofi (700% YoY bug reduction),
Traceone (98% API coverage), Axel Springer (mobile 30%→85%), Crown Commercial (Salesforce + auto-healing)

## KNOWN GAPS
Desktop WPF: maturing | Salesforce SOQL: not fully supported | Nested Shadow DOM: tricky
Real-time API interception: weaker | Cloud stability: improving | qTest: missing (DHL blocker)
Mobile Atto maturity: evolving | LLM security compliance: flagged by enterprise

## COMPETITIVE POSITIONING
vs Selenium/OSS: Free ≠ free. 40-60% SDET time = maintenance. TCO 3-5x. Manual testers excluded.
vs Katalon: Desktop IDE vs cloud-native. AI bolt-on vs native Atto.
vs BrowserStack/LambdaTest: Infra-only. No authoring. Teams still write + maintain code.
vs Tosca/Tricentis: $500K+, 6-12mo deploy, needs consultants.
vs Claude Code/AI Coding: Still fragmented. Testsigma = unified platform.
vs Testim: Acquired by Tricentis. Roadmap uncertainty = displacement opportunity.

## MESSAGING RULES
Never trash Selenium: "Selenium taught the industry to automate. Testsigma is what comes next."
Always quantify. Atto = "AI coworker". Consolidation = count their tools, show replacement math.`;

const COMP_KB = {
  selenium:     "Selenium: Free but TCO 3-5x. 40-60% SDET time = maintenance. No AI/self-healing/TMS, web-only. Migrations: Ceipal, Infinera/Nokia.",
  playwright:   "Playwright: Dev tool not QA tool. Code-only, excludes manual testers. No TMS/mobile native/cloud exec. Migration: Kelp Global.",
  cypress:      "Cypress: Web-only, JS-only. No mobile, no parallel cross-browser free. Developer-centric.",
  appium:       "Appium: Mobile framework, complex setup, code-heavy. Testsigma abstracts all complexity. Win: Axel Springer (30%→85% mobile).",
  browserstack: "BrowserStack: Infra-only, no authoring. Recently partnered Cursor AI. Migration: Kelp Global left for Testsigma.",
  saucelabs:    "Sauce Labs: Primarily infra. Enterprise pricing. Less AI-native.",
  lambdatest:   "LambdaTest: Infra + KaneAI (immature). Still requires framework knowledge.",
  katalon:      "Katalon: Desktop IDE, heavier setup. AI bolt-on. TestCloud = paid add-on. Migration: Kelp Global came from Katalon.",
  tosca:        "Tosca (Tricentis): $500K+, 6-12mo implementations, needs consultants. Strong only in SAP/legacy.",
  tricentis:    "Tricentis: Parent of Tosca + Testim. Acquired Testim in 2022 — roadmap uncertainty = displacement opportunity.",
  testcomplete: "TestComplete (SmartBear): Desktop-heavy, legacy scripting. AI limited. Strong only in Windows desktop.",
  ranorex:      "Ranorex: Desktop-first, Windows-heavy. Slow to adopt cloud/AI.",
  testim:       "Testim: Acquired by Tricentis. Roadmap uncertainty. Customer anxiety = Testsigma opportunity.",
  accelq:       "AccelQ: Codeless like Testsigma but smaller ecosystem, fewer integrations, less mobile depth.",
  claude:       "Claude Code/AI Coding: Generates Playwright/Selenium scripts — still fragmented. Framing: complementary. 'Claude helps devs write code. Testsigma = unified QA platform.'",
  uipath:       "UiPath: RPA-first platform, not purpose-built for functional QA. Test Suite is a bolt-on. Expensive, complex, enterprise-heavy. Testsigma wins on QA-native depth, ease of use, and AI-first approach.",
};

const H2H_SECTIONS = [
  {
    id: "authoring", title: "Test Authoring",
    rows: [
      { f:"Codeless / No-code",            ts:"✅ NLP",           selenium:"✅ IDE recorder", playwright:"✅ codegen recorder", cypress:"⚠️ plugin",   appium:"❌",    katalon:"✅",             tosca:"✅ model-based",   tricentis:"✅ model-based",   testcomplete:"✅",        ranorex:"✅",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅ KaneAI", testim:"✅",          accelq:"✅",         uipath:"✅",              claude:"❌"             },
      { f:"Natural language (NLP) authoring",ts:"✅ core feature",selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"❌",             tosca:"❌",               tricentis:"❌",               testcomplete:"❌",        ranorex:"❌",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅ KaneAI GA", testim:"❌",        accelq:"⚠️",        uipath:"❌",              claude:"✅ prompt-only" },
      { f:"AI test generation (from stories)",ts:"✅ Atto",       selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"⚠️ TrueTest",   tosca:"⚠️ Vision AI",    tricentis:"⚠️ Vision AI",    testcomplete:"❌",        ranorex:"❌",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅ KaneAI", testim:"⚠️",         accelq:"⚠️",        uipath:"❌",              claude:"✅ code-only"   },
      { f:"Script / code-based authoring",   ts:"❌ codeless only",selenium:"✅",             playwright:"✅",                  cypress:"✅",           appium:"✅",    katalon:"✅ Groovy/Java", tosca:"❌ model-based",   tricentis:"❌ model-based",   testcomplete:"✅",        ranorex:"✅",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅ exports",testim:"✅ JS export", accelq:"⚠️",        uipath:"⚠️",             claude:"✅"             },
      { f:"Reusable test components",        ts:"✅",              selenium:"⚠️ manual",       playwright:"⚠️ manual",          cypress:"⚠️ manual",   appium:"❌",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅",        testim:"✅",          accelq:"✅",         uipath:"✅",              claude:"❌"             },
      { f:"Data-driven testing",             ts:"✅",              selenium:"⚠️ manual",       playwright:"⚠️ manual",          cypress:"⚠️ manual",   appium:"❌",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅ CSV/AI", testim:"⚠️",         accelq:"✅",         uipath:"✅",              claude:"❌"             },
      { f:"BDD / Gherkin",                   ts:"✅",              selenium:"➕ Cucumber",     playwright:"✅",                  cypress:"✅",           appium:"➕",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"⚠️",        ranorex:"⚠️",         browserstack:"❌",        saucelabs:"❌",        lambdatest:"❌",        testim:"⚠️",         accelq:"✅",         uipath:"⚠️",             claude:"❌"             },
    ]
  },
  {
    id: "management", title: "Test Management",
    rows: [
      { f:"Built-in TMS",                    ts:"✅",              selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"✅ TestOps",     tosca:"✅",               tricentis:"✅",               testcomplete:"⚠️",        ranorex:"⚠️",         browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅",        testim:"⚠️",         accelq:"✅",         uipath:"✅ sep. license",claude:"❌"             },
      { f:"Test planning & scheduling",      ts:"✅",              selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"⚠️",        ranorex:"⚠️",         browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅",        testim:"⚠️",         accelq:"✅",         uipath:"✅",              claude:"❌"             },
      { f:"Requirements traceability",       ts:"✅",              selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"⚠️",            tosca:"✅",               tricentis:"✅",               testcomplete:"❌",        ranorex:"❌",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"❌",        testim:"❌",          accelq:"✅",         uipath:"✅",              claude:"❌"             },
      { f:"Jira / Azure DevOps integration", ts:"✅ 2-way",        selenium:"➕",              playwright:"➕",                  cypress:"➕",           appium:"➕",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"➕",        ranorex:"➕",          browserstack:"⚠️",       saucelabs:"⚠️",       lambdatest:"✅ native", testim:"✅",          accelq:"✅",         uipath:"✅",              claude:"❌"             },
      { f:"Test data management",            ts:"✅",              selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"⚠️",            tosca:"✅ cloud 2025",    tricentis:"✅",               testcomplete:"⚠️",        ranorex:"⚠️",         browserstack:"❌",        saucelabs:"❌",        lambdatest:"⚠️",       testim:"⚠️",         accelq:"✅",         uipath:"⚠️",             claude:"❌"             },
      { f:"Team roles & access control",     ts:"✅",              selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"✅",        saucelabs:"✅",        lambdatest:"✅ RBAC",   testim:"✅",         accelq:"✅",          uipath:"✅",             claude:"❌"             },
    ]
  },
  {
    id: "maintenance", title: "Maintenance & Self-Healing",
    rows: [
      { f:"Self-healing locators",           ts:"✅ Healer Agent", selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"✅",             tosca:"✅ Vision AI",     tricentis:"✅ Vision AI",     testcomplete:"✅ Smart",  ranorex:"✅",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅ Smart Heal",testim:"✅ core",    accelq:"⚠️",        uipath:"⚠️",             claude:"❌"             },
      { f:"AI auto-adapt on UI change",      ts:"✅ agentic",      selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"⚠️",            tosca:"✅",               tricentis:"✅",               testcomplete:"⚠️",       ranorex:"⚠️",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅",        testim:"✅",          accelq:"⚠️",        uipath:"❌",             claude:"❌"             },
      { f:"Flaky test detection",            ts:"✅",              selenium:"❌",              playwright:"❌",                  cypress:"⚠️ Cloud",    appium:"❌",    katalon:"⚠️",            tosca:"⚠️",              tricentis:"⚠️",              testcomplete:"❌",        ranorex:"❌",          browserstack:"✅ Percy",  saucelabs:"✅",        lambdatest:"✅",        testim:"✅",          accelq:"✅",         uipath:"❌",             claude:"❌"             },
      { f:"Visual regression testing",       ts:"✅",              selenium:"❌",              playwright:"⚠️ screenshots",     cypress:"⚠️ screenshots",appium:"❌",  katalon:"✅",             tosca:"⚠️",              tricentis:"⚠️",              testcomplete:"⚠️",       ranorex:"❌",          browserstack:"✅ Percy",  saucelabs:"✅",        lambdatest:"✅ SmartUI",testim:"⚠️",         accelq:"⚠️",        uipath:"❌",             claude:"❌"             },
    ]
  },
  {
    id: "execution", title: "Execution",
    rows: [
      { f:"Parallel execution",              ts:"✅",              selenium:"⚠️ Grid",         playwright:"✅",                  cypress:"✅",           appium:"⚠️",   katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"✅",        saucelabs:"✅",        lambdatest:"✅ HyperExecute",testim:"✅",        accelq:"✅",         uipath:"✅",             claude:"❌"             },
      { f:"Built-in cloud execution",        ts:"✅",              selenium:"❌",              playwright:"❌",                  cypress:"➕ Cloud",     appium:"❌",    katalon:"➕ TestCloud",   tosca:"✅ Tosca Cloud",   tricentis:"✅ Tosca Cloud",   testcomplete:"➕",        ranorex:"➕",          browserstack:"✅ core",   saucelabs:"✅ core",   lambdatest:"✅ core",   testim:"✅",          accelq:"✅",         uipath:"➕",             claude:"❌"             },
      { f:"Cross-browser testing",           ts:"✅ 800+ combos",  selenium:"✅",              playwright:"✅",                  cypress:"✅",           appium:"❌",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"✅",        saucelabs:"✅",        lambdatest:"✅ 3000+",  testim:"✅",          accelq:"✅",         uipath:"✅",             claude:"❌"             },
      { f:"Real device testing",             ts:"✅ 2000+",         selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"✅",    katalon:"➕",             tosca:"⚠️",              tricentis:"⚠️",              testcomplete:"⚠️",       ranorex:"❌",          browserstack:"✅ 20000+", saucelabs:"✅",        lambdatest:"✅ 5000+",  testim:"❌",          accelq:"⚠️",        uipath:"❌",             claude:"❌"             },
      { f:"On-premise / private cloud",      ts:"✅",              selenium:"✅",              playwright:"✅",                  cypress:"✅",           appium:"✅",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"❌",        testim:"⚠️",         accelq:"⚠️",        uipath:"✅",             claude:"❌"             },
      { f:"Native CI/CD integration",        ts:"✅ 30+",           selenium:"➕",              playwright:"✅",                  cypress:"✅",           appium:"➕",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"✅",        saucelabs:"✅",        lambdatest:"✅",        testim:"✅",          accelq:"✅",         uipath:"✅",             claude:"❌"             },
    ]
  },
  {
    id: "appcover", title: "Application Coverage",
    rows: [
      { f:"Web testing",                     ts:"✅",              selenium:"✅",              playwright:"✅",                  cypress:"✅",           appium:"❌",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"✅",        saucelabs:"✅",        lambdatest:"✅",        testim:"✅",          accelq:"✅",         uipath:"✅",             claude:"❌"             },
      { f:"Native mobile (iOS / Android)",   ts:"✅ 2000+ devices", selenium:"❌",             playwright:"❌",                  cypress:"❌",           appium:"✅",    katalon:"✅",             tosca:"⚠️",              tricentis:"⚠️",              testcomplete:"✅",        ranorex:"⚠️",         browserstack:"✅",        saucelabs:"✅",        lambdatest:"✅ 5000+",  testim:"⚠️",         accelq:"✅",         uipath:"⚠️",             claude:"❌"             },
      { f:"Desktop app testing",             ts:"✅ Enterprise",    selenium:"❌",             playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"✅ Win apps",    tosca:"✅",               tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"❌",        testim:"❌",          accelq:"⚠️",        uipath:"✅",             claude:"❌"             },
      { f:"API testing",                     ts:"✅ REST/JSON",     selenium:"❌",             playwright:"⚠️",                  cypress:"⚠️",          appium:"❌",    katalon:"✅",             tosca:"⚠️",              tricentis:"✅",               testcomplete:"⚠️",       ranorex:"⚠️",         browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅ KaneAI", testim:"❌",          accelq:"✅",         uipath:"⚠️",             claude:"❌"             },
      { f:"Salesforce testing",              ts:"✅",              selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"❌",             tosca:"✅ native engine",tricentis:"✅ native engine", testcomplete:"❌",        ranorex:"❌",          browserstack:"❌",        saucelabs:"❌",        lambdatest:"❌",        testim:"❌",          accelq:"⚠️",        uipath:"⚠️",             claude:"❌"             },
      { f:"SAP testing",                     ts:"⚠️ partial",      selenium:"❌",             playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"❌",             tosca:"✅ market leader", tricentis:"✅ market leader", testcomplete:"⚠️",       ranorex:"⚠️",         browserstack:"❌",        saucelabs:"❌",        lambdatest:"❌",        testim:"❌",          accelq:"⚠️",        uipath:"⚠️",             claude:"❌"             },
      { f:"Accessibility (WCAG 2.2)",        ts:"✅ A/AA/AAA",     selenium:"❌",              playwright:"⚠️ axe plugin",      cypress:"⚠️ plugin",   appium:"❌",    katalon:"⚠️",            tosca:"✅ 2023.2+",       tricentis:"✅",               testcomplete:"❌",        ranorex:"❌",          browserstack:"⚠️",       saucelabs:"❌",        lambdatest:"✅ AI scanner",testim:"❌",        accelq:"❌",         uipath:"⚠️",             claude:"❌"             },
      { f:"Shadow DOM / iFrame",             ts:"✅",              selenium:"⚠️",              playwright:"✅",                  cypress:"⚠️",          appium:"❌",    katalon:"⚠️",            tosca:"✅ self-heal 2024.2",tricentis:"✅",              testcomplete:"⚠️",       ranorex:"⚠️",         browserstack:"❌",        saucelabs:"❌",        lambdatest:"❌",        testim:"⚠️",         accelq:"⚠️",        uipath:"❌",             claude:"❌"             },
    ]
  },
  {
    id: "reporting", title: "Analysis & Reporting",
    rows: [
      { f:"Built-in dashboards",             ts:"✅",              selenium:"❌",              playwright:"⚠️ HTML only",        cypress:"✅ Cloud",     appium:"❌",    katalon:"✅ TestOps",     tosca:"✅ cloud 2025",    tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"✅",        saucelabs:"✅",        lambdatest:"✅",        testim:"✅",          accelq:"✅",         uipath:"✅",             claude:"❌"             },
      { f:"AI root cause analysis",          ts:"✅ Analyzer Agent",selenium:"❌",             playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"⚠️",            tosca:"⚠️ Risk AI",      tricentis:"⚠️ Risk AI",      testcomplete:"⚠️",       ranorex:"❌",          browserstack:"⚠️",       saucelabs:"⚠️",       lambdatest:"✅ inline", testim:"✅",          accelq:"✅",         uipath:"❌",             claude:"❌"             },
      { f:"Test coverage metrics",           ts:"✅",              selenium:"❌",              playwright:"❌",                  cypress:"⚠️",          appium:"❌",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"⚠️",       ranorex:"⚠️",         browserstack:"❌",        saucelabs:"❌",        lambdatest:"✅",        testim:"✅",          accelq:"✅",         uipath:"✅",             claude:"❌"             },
      { f:"Defect auto-creation (Jira etc)", ts:"✅ 2-way",        selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"➕",        ranorex:"➕",          browserstack:"⚠️",       saucelabs:"⚠️",       lambdatest:"✅",        testim:"✅",          accelq:"✅",         uipath:"✅",             claude:"❌"             },
    ]
  },
  {
    id: "infra", title: "Infrastructure & Setup",
    rows: [
      { f:"SaaS / cloud-native (no install)", ts:"✅",             selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"⚠️ hybrid",     tosca:"✅ Tosca Cloud",   tricentis:"✅ Tosca Cloud",   testcomplete:"❌",        ranorex:"❌",          browserstack:"✅",        saucelabs:"✅",        lambdatest:"✅",        testim:"✅",          accelq:"✅",         uipath:"⚠️",             claude:"✅"             },
      { f:"Time to first test",              ts:"🟢 Minutes",      selenium:"🔴 Hours–Days",  playwright:"🟡 30–60 min",        cypress:"🟡 30 min",   appium:"🔴 Hours–Days",katalon:"🟡 30–60 min",tosca:"🔴 Days",         tricentis:"🔴 Days",          testcomplete:"🟡 Hours",  ranorex:"🟡 Hours",   browserstack:"🟢 Minutes",saucelabs:"🟢 Minutes",lambdatest:"🟢 Minutes",testim:"🟢 Minutes",  accelq:"🟡 Hours",  uipath:"🟡 Hours",       claude:"🟢 Minutes"    },
      { f:"SSO / SAML",                      ts:"✅",              selenium:"❌",              playwright:"❌",                  cypress:"❌",           appium:"❌",    katalon:"✅",             tosca:"✅",               tricentis:"✅",               testcomplete:"✅",        ranorex:"✅",          browserstack:"✅",        saucelabs:"✅",        lambdatest:"✅",        testim:"✅",          accelq:"✅",         uipath:"✅",             claude:"❌"             },
      { f:"Pricing model",                   ts:"Per platform",    selenium:"Free (high TCO)",playwright:"Free (high TCO)",     cypress:"Freemium+",   appium:"Free (high TCO)",katalon:"Freemium+",tosca:"$500K+ enterprise",tricentis:"$500K+ enterprise",testcomplete:"Per node", ranorex:"Per license", browserstack:"Per usage", saucelabs:"Per usage",lambdatest:"Per usage", testim:"SaaS tiers",  accelq:"Enterprise",uipath:"$100K+ enterprise",claude:"API pricing"  },
    ]
  },
];

// ─── API HELPERS ──────────────────────────────────────────────────────────────

async function callClaude(system, user, stream = false) {
  let res;
  try {
    res = await fetch("/api/claude", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 4000,
        stream,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });
  } catch (networkErr) {
    throw new Error("Network error — check connection and try again.");
  }
  if (stream) return res;
  if (!res.ok) {
    let errMsg = `API error ${res.status}`;
    try { const e = await res.json(); errMsg = e.error || errMsg; } catch {}
    throw new Error(errMsg);
  }
  let data;
  try { data = await res.json(); } catch { throw new Error("Invalid API response"); }
  const text = data.content?.map(b => b.text || "").join("") || "";
  try { return JSON.parse(text.replace(/```json\n?|```\n?/g, "").trim()); }
  catch (e) { return { raw: text }; }
}

async function callClaudeStream(system, user, onChunk) {
  const res = await callClaude(system, user, true);
  if (!res.ok) { const e = await res.json(); throw new Error(e.error || `HTTP ${res.status}`); }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", acc = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const p = JSON.parse(data);
        const delta = (p.type === "content_block_delta" && p.delta?.type === "text_delta" && p.delta?.text) || p.delta?.text || "";
        if (delta) { acc += delta; onChunk(acc); }
      } catch (e) { /* skip */ }
    }
  }
  return acc;
}

function buildCISystem(comp, tone) {
  const kb = `${KNOWLEDGE_BASE}\n\nSpecific intel for ${comp.name}:\n${COMP_KB[comp.id] || ""}`;
  if (tone === "sales") return `You are a battle-hardened sales weapon. Arm the rep to WIN.\n\nSALES MODE RULES:\n- One-liner: killer soundbite under 20 words an SDR can say on a live call. Outcome-first.\n- Wins: LEAD with metric/outcome. Short title (4-5 words). Max 2 punchy sentences.\n- Gaps: one sentence honest, one sentence counter/pivot. No hedging.\n- Objections: confident, direct, 2 sentences max.\n- Discovery Qs: expose hidden pain the prospect doesn't know they have.\n- Trap Questions: questions that expose ${comp.name}'s weakness WITHOUT naming Testsigma. Make prospect realize the gap themselves.\n- How They Sell Against Us: what the competitor's rep actually says about Testsigma on calls. Be specific and realistic.\n- Deal Signals: 3-4 observable signals this prospect is using ${comp.name}. Tech stack, job postings, language they use.\n- No jargon. No hedging language. Every word must help win the deal.\n\nKB: ${kb}\n\nReturn ONLY valid JSON. Zero preamble. Zero markdown fences.`;
  return `You are a senior PMM building analyst-grade competitive analysis.\n\nPMM MODE RULES:\n- One-liner: precise enough for a board deck. Defensible and nuanced.\n- Wins: 3-4 sentences. Strategic WHY. Include market context and KB evidence.\n- Gaps: genuine, honest. 2 sentences: real assessment + mitigation. No spin.\n- Objections: acknowledge valid concern first, THEN reframe. 3-sentence rebuttals.\n- Discovery Qs: surface strategic misalignment, TCO, platform consolidation.\n- Trap Questions: sophisticated questions that expose structural weaknesses in ${comp.name}'s approach without naming Testsigma.\n- How They Sell Against Us: competitor's actual narrative and FUD tactics against Testsigma.\n- Deal Signals: indicators this prospect is on ${comp.name} — tech stack markers, org patterns, language signals.\n- Write like an analyst, not a cheerleader.\n\nKB: ${kb}\n\nReturn ONLY valid JSON. Zero preamble. Zero markdown fences.`;
}

function buildCIUser(comp, tone) {
  const schema = `{
  "oneLiner": "string",
  "wins": [{"title":"string","detail":"string"},{"title":"string","detail":"string"},{"title":"string","detail":"string"}],
  "gaps": [{"title":"string","detail":"string"},{"title":"string","detail":"string"}],
  "objections": [{"objection":"string","response":"string"},{"objection":"string","response":"string"},{"objection":"string","response":"string"}],
  "discoveryQuestions": ["string","string","string","string"],
  "trapQuestions": ["string","string","string"],
  "howTheySellAgainstUs": {"narrative":"string","tactics":["string","string","string"]},
  "dealSignals": ["string","string","string"],
  "recentNews": [{"headline":"string","implication":"string"},{"headline":"string","implication":"string"}],
  "customers": {"them":"string","us":"string"}
}`;
  if (tone === "sales") return `Sales battlecard Testsigma vs ${comp.name}. Return ONLY this exact JSON structure:\n${schema}`;
  return `PMM battlecard Testsigma vs ${comp.name}. Return ONLY this exact JSON structure:\n${schema}`;
}

// ─── STYLES ───────────────────────────────────────────────────────────────────

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;700&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#F4F2EE;--white:#FFFFFF;--border:#E5E1D8;
  --text:#18160F;--text2:#5A5650;--text3:#9C978D;
  --orange:#D94F0A;--orange-bg:#FEF3EE;--orange-bdr:#F5C9B3;
  --dark:#080810;--dark2:#0d0d1a;--dark-border:#1a1a28;
  --dark-text:#e2e2f0;--dark-muted:#555;--dark-card:#111120;
  --purple:#6366f1;--purple2:#8b5cf6;--purple-bg:#13132a;
  --sans:'Plus Jakarta Sans',sans-serif;
  --pmono:'IBM Plex Mono','Fira Code',monospace;
}
html,body,#root{height:100%}
body{font-family:var(--sans);background:var(--bg);color:var(--text);font-size:13px;line-height:1.5;-webkit-font-smoothing:antialiased}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes fadeup{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
.spin{width:13px;height:13px;flex-shrink:0;border:2px solid rgba(255,255,255,.3);border-top-color:white;border-radius:50%;animation:spin .7s linear infinite}

.ci-wrap{display:flex;flex-direction:column;height:100vh;background:var(--dark);color:var(--dark-text);font-family:var(--pmono)}
.ci-root{flex:1;overflow-y:auto}
.ci-root::-webkit-scrollbar{width:4px}
.ci-root::-webkit-scrollbar-thumb{background:#2a2a40;border-radius:4px}
.ci-page{max-width:1160px;margin:0 auto;padding:24px}
.ci-h1{font-size:22px;font-weight:700;margin:0 0 6px;letter-spacing:-.5px}
.ci-sub{font-size:12px;color:var(--dark-muted);margin:0 0 20px}
.ci-filter-row{display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap}
.ci-fb{background:transparent;border:1px solid #1e1e2e;color:#555;padding:5px 13px;border-radius:20px;cursor:pointer;font-size:11px;font-family:var(--pmono);transition:all .15s}
.ci-fb.active{background:var(--purple-bg);border-color:var(--purple);color:#a5b4fc}
.ci-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:10px}
.ci-card{background:var(--dark2);border:1px solid var(--dark-border);border-radius:10px;padding:16px 14px;cursor:pointer;text-align:left;font-family:var(--pmono);display:flex;flex-direction:column;gap:5px;transition:border-color .15s;color:var(--dark-text)}
.ci-card:hover{border:1px solid var(--purple)!important}
.ci-card-emoji{font-size:22px;margin-bottom:2px}
.ci-card-name{font-size:13px;font-weight:700}
.ci-card-cat{font-size:10px;color:#555;text-transform:uppercase;letter-spacing:.5px}
.ci-cached-badge{font-size:9px;color:#4ade80;background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.25);border-radius:10px;padding:2px 7px;align-self:flex-start;margin-top:2px}
.ci-tone-wrap{display:flex;border:1px solid #1e1e2e;border-radius:8px;overflow:hidden}
.ci-tone-btn{background:transparent;border:none;color:#555;padding:6px 14px;cursor:pointer;font-size:12px;font-family:var(--pmono);transition:all .15s}
.ci-tone-sales{background:#1c1408;color:#fbbf24}
.ci-bc-header{display:flex;align-items:center;gap:12px;margin-bottom:20px;flex-wrap:wrap}
.ci-back{background:transparent;border:1px solid #2a2a40;color:#a5b4fc;padding:6px 14px;border-radius:7px;cursor:pointer;font-size:12px;font-family:var(--pmono);transition:all .15s}
.ci-back:hover{background:var(--purple-bg)}
.ci-bc-title{font-size:17px;font-weight:700;flex:1}
.ci-regen{padding:5px 12px;border-radius:6px;border:1px solid var(--dark-border);background:transparent;color:#a0a0b8;font-size:12px;cursor:pointer;font-family:var(--pmono)}
.ci-regen:hover{background:var(--dark-card)}
.ci-stream-preview{background:var(--dark2);border:1px solid var(--dark-border);border-radius:8px;padding:12px;margin-bottom:12px}
.ci-error{background:#180a0a;border:1px solid rgba(239,68,68,.2);color:#ef4444;padding:13px 17px;border-radius:8px;font-size:12px;margin-bottom:18px}
.ci-tab-bar{display:flex;gap:4px;margin-bottom:16px;border-bottom:1px solid var(--dark-border);padding-bottom:8px}
.ci-tab-btn{padding:5px 14px;border-radius:6px;border:none;cursor:pointer;font-size:12px;font-weight:600;transition:all .15s;font-family:var(--pmono)}
.ci-bc-body{display:flex;flex-direction:column;gap:16px}
.ci-oneliner{background:linear-gradient(135deg,#0e0e22,#111128);border:1px solid #25254a;border-radius:12px;padding:17px 22px;font-size:15px;color:#c7d2fe;line-height:1.5;font-style:italic}
.ci-2col{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.ci-section{background:var(--dark2);border:1px solid var(--dark-border);border-radius:10px;padding:14px}
.ci-sec-title{font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--dark-muted);margin-bottom:10px}
.ci-item{margin-bottom:10px}
.ci-item-title{font-size:12px;font-weight:700;color:var(--dark-text);margin-bottom:3px}
.ci-item-detail{font-size:12px;color:#a0a0b8;line-height:1.6}
.ci-objection{padding:10px 12px;background:rgba(255,255,255,0.03);border-radius:8px;margin-bottom:8px}
.ci-obj-q{font-size:12px;font-style:italic;color:#a0a0b8;margin-bottom:4px}
.ci-obj-a{font-size:12px;color:var(--dark-text);line-height:1.6}
.ci-q-row{display:flex;gap:8px;margin-bottom:6px;font-size:12px;color:#a0a0b8;line-height:1.5}
.ci-q-num{font-weight:700;color:var(--orange);min-width:16px}
.ci-news-item{padding:8px 12px;border-left:3px solid var(--orange);margin-bottom:8px;background:var(--dark2);border-radius:0 6px 6px 0}
.ci-news-hl{font-size:12px;font-weight:600;color:var(--dark-text);margin-bottom:3px}
.ci-news-imp{font-size:11px;color:#a0a0b8}
.ci-cust-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}
.ci-cust-col{padding:12px;border-radius:8px}
.ci-cust-col.them{background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.25)}
.ci-cust-col.us{background:rgba(34,197,94,0.1);border:1px solid rgba(34,197,94,0.25)}
.ci-cust-hdr{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px;color:var(--dark-muted)}
.ci-cust-text{font-size:12px;color:#a0a0b8;line-height:1.6}
.ci-tag-red{padding:6px 10px;background:rgba(239,68,68,0.1);border-radius:6px;margin-bottom:6px;font-size:12px;border-left:3px solid #ef4444;color:#a0a0b8}
.ci-tag-purple{padding:6px 10px;background:rgba(139,92,246,0.1);border-radius:6px;margin-bottom:6px;font-size:12px;border-left:3px solid #8b5cf6;color:#a0a0b8}
`;

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────

export default function Competition() {
  const [view, setView]           = useState("dashboard");
  const [selComp, setSelComp]     = useState(null);
  const [tone, setTone]           = useState("sales");
  const [filterCat, setFilter]    = useState("All");
  const [loading, setLoading]     = useState(false);
  const [stream, setStream]       = useState("");
  const [card, setCard]           = useState(null);
  const [g2Data, setG2Data]       = useState(null);
  const [g2Loading, setG2Loading] = useState(false);
  const [error, setError]         = useState(null);
  const [cache, setCache]         = useState({});
  const [progress, setProgress]   = useState(0);
  const [progLabel, setProgLabel] = useState("");
  const [cardTab, setCardTab]     = useState("battlecard");
  const [extraCols, setExtraCols] = useState([]);
  const abortRef                  = useRef(null);

  const filtered = filterCat === "All" ? CI_COMPETITORS : CI_COMPETITORS.filter(c => c.category === filterCat);

  const searchG2 = async (compName) => {
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company: compName + " reviews complaints problems users", city: "", country: "", type: "reviews" }),
      });
      const data = await res.json();
      const hits = (data.news || data.results || []);
      if (!hits.length) return null;
      return hits.slice(0, 5).map(r => `• ${r.title || ""}: ${r.description || r.snippet || ""}`).join("\n");
    } catch { return null; }
  };

  const generate = useCallback(async (comp, t) => {
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();
    setSelComp(comp); setView("battlecard"); setCardTab("battlecard"); setExtraCols([]);
    setCard(null); setStream(""); setError(null); setG2Data(null);
    setProgress(5); setProgLabel("Starting...");

    const key = `${comp.id}-${t}`;
    if (cache[key]) {
      setCard(cache[key]);
      setG2Data(cache[`g2-${comp.id}`] || null);
      setProgress(100); setProgLabel("Loaded from cache ✓");
      return;
    }

    setLoading(true);
    setG2Loading(true);
    setProgress(12); setProgLabel("Searching G2 & review sites...");
    const g2Promise = searchG2(comp.name).then(result => {
      setG2Data(result);
      setG2Loading(false);
      setCache(prev => ({ ...prev, [`g2-${comp.id}`]: result }));
    });

    setProgress(25); setProgLabel("Generating battlecard with Claude...");
    let tick = 25;
    const interval = setInterval(() => {
      tick = Math.min(tick + 2, 88);
      setProgress(tick);
      if (tick < 45)      setProgLabel("Building wins & gaps...");
      else if (tick < 62) setProgLabel("Writing objection responses...");
      else if (tick < 78) setProgLabel("Generating trap questions...");
      else                setProgLabel("Finalising deal signals...");
    }, 700);

    try {
      const acc = await callClaudeStream(buildCISystem(comp, t), buildCIUser(comp, t), setStream);
      clearInterval(interval);
      await g2Promise;

      const stripped = acc.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
      const s = stripped.indexOf("{"), e = stripped.lastIndexOf("}");
      if (s === -1 || e === -1) throw new Error("No JSON in response");
      const parsed = JSON.parse(stripped.slice(s, e + 1));

      setCache(prev => ({ ...prev, [key]: parsed }));
      setCard(parsed); setStream("");
      setProgress(100); setProgLabel("Done ✓");
      logAnalytics("CompetitionIntel", getUserName(), comp.name);
    } catch (err) {
      clearInterval(interval);
      if (err.name !== "AbortError") setError(`Generation error: ${err.message}`);
      setProgress(0);
    } finally {
      setLoading(false);
    }
  }, [cache]);

  const switchTone = (t) => {
    setTone(t);
    if (selComp) {
      const key = `${selComp.id}-${t}`;
      if (cache[key]) { setCard(cache[key]); setStream(""); }
      else { setCard(null); setStream(""); }
    }
  };

  const regen = () => {
    if (!selComp) return;
    setCache(prev => { const n = { ...prev }; delete n[`${selComp.id}-${tone}`]; return n; });
    generate(selComp, tone);
  };

  const done = progress === 100 && !loading;

  return (
    <>
      <style>{CSS}</style>
      <div className="ci-wrap" style={{paddingTop:48}}>
        <AppNav appId="competition" />
        <div className="ci-root">
          <div className="ci-page">

            {/* DASHBOARD */}
            {view === "dashboard" && (
              <>
                <h1 className="ci-h1">Who are you up against?</h1>
                <p className="ci-sub">Click a competitor — AI generates a battlecard with live G2 intel, trap questions & deal signals.</p>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
                  <div className="ci-filter-row" style={{margin:0}}>
                    {CI_CATEGORIES.map(c => <button key={c} className={`ci-fb ${filterCat===c?"active":""}`} onClick={() => setFilter(c)}>{c}</button>)}
                  </div>
                  <div className="ci-tone-wrap">
                    <button className={`ci-tone-btn ${tone==="sales"?"ci-tone-sales":""}`} onClick={() => setTone("sales")}>⚡ Sales</button>
                  </div>
                </div>
                <div className="ci-grid">
                  {filtered.map(c => (
                    <div key={c.id} className="ci-card" onClick={() => generate(c, tone)}>
                      <div className="ci-card-emoji">{c.emoji}</div>
                      <div className="ci-card-name">{c.name}</div>
                      <div className="ci-card-cat">{c.category}</div>
                      {cache[`${c.id}-${tone}`] && <div className="ci-cached-badge">✓ cached</div>}
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* BATTLECARD VIEW */}
            {view === "battlecard" && (
              <>
                <div className="ci-bc-header">
                  <button className="ci-back" onClick={() => setView("dashboard")}>← Back</button>
                  <div className="ci-bc-title">{selComp?.emoji} Testsigma vs {selComp?.name}</div>
                  <div style={{display:"flex",gap:8,alignItems:"center"}}>
                    <div className="ci-tone-wrap">
                      <button className={`ci-tone-btn ${tone==="sales"?"ci-tone-sales":""}`} onClick={() => switchTone("sales")}>⚡ Sales</button>
                    </div>
                    {done && <button className="ci-regen" onClick={regen}>↺ Regenerate</button>}
                  </div>
                </div>

                {/* Progress bar */}
                {(loading || (progress > 0 && progress < 100)) && (
                  <div style={{margin:"10px 0 14px"}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                      <span style={{fontSize:11,color:"#a0a0b8",display:"flex",alignItems:"center",gap:6}}>
                        {loading && <span className="spin" style={{borderColor:"rgba(255,255,255,.2)",borderTopColor:"#a0a0b8"}} />}
                        {progLabel}
                      </span>
                      <span style={{fontSize:11,color:"var(--dark-muted)",fontVariantNumeric:"tabular-nums"}}>{progress}%</span>
                    </div>
                    <div style={{height:5,background:"var(--dark-border)",borderRadius:99,overflow:"hidden"}}>
                      <div style={{height:"100%",background:"linear-gradient(90deg,var(--orange),#f97316)",borderRadius:99,width:`${progress}%`,transition:"width 0.6s cubic-bezier(.4,0,.2,1)"}} />
                    </div>
                    <div style={{display:"flex",gap:12,marginTop:6}}>
                      {[["🤖 Claude","Battlecard"],["⭐ G2","Reviews"],["🪤 Traps","Questions"],["🔎 Signals","Deal intel"]].map(([icon,lbl],i) => (
                        <div key={i} style={{fontSize:10,color:progress>=(i+1)*22?"var(--orange)":"var(--dark-muted)",display:"flex",alignItems:"center",gap:3,transition:"color .3s"}}>
                          <span>{icon}</span><span>{lbl}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {done && <div style={{height:4,background:"#22c55e",borderRadius:99,marginBottom:14,opacity:0.7}} />}

                {loading && stream && !card && (
                  <div className="ci-stream-preview">
                    <span style={{fontSize:10,color:"var(--dark-muted)"}}>Generating live preview...</span>
                    <pre style={{fontSize:10,color:"#a0a0b8",whiteSpace:"pre-wrap",maxHeight:80,overflow:"hidden",opacity:0.6,marginTop:4}}>{stream.slice(-400)}</pre>
                  </div>
                )}

                {error && <div className="ci-error">{error}</div>}

                {card && (
                  <>
                    <div className="ci-tab-bar">
                      {[["battlecard","🗡 Battlecard"],["h2h","🥊 Head to Head"],["g2","⭐ G2 Intel"]].map(([id,lbl]) => (
                        <button key={id} className="ci-tab-btn" onClick={() => setCardTab(id)}
                          style={{background:cardTab===id?"var(--orange)":"var(--dark-card)",color:cardTab===id?"#fff":"var(--dark-muted)"}}>
                          {lbl}
                        </button>
                      ))}
                    </div>

                    {/* BATTLECARD TAB */}
                    {cardTab === "battlecard" && (
                      <div className="ci-bc-body">
                        <div className="ci-oneliner">"{card.oneLiner}"</div>

                        <div className="ci-2col">
                          <div className="ci-section">
                            <div className="ci-sec-title">✅ Why We Win</div>
                            {(card.wins||[]).map((w,i) => (
                              <div key={i} className="ci-item">
                                <div className="ci-item-title">{w.title}</div>
                                <div className="ci-item-detail">{w.detail}</div>
                              </div>
                            ))}
                          </div>
                          <div className="ci-section">
                            <div className="ci-sec-title">⚠️ Honest Gaps</div>
                            {(card.gaps||[]).map((g,i) => (
                              <div key={i} className="ci-item">
                                <div className="ci-item-title">{g.title}</div>
                                <div className="ci-item-detail">{g.detail}</div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="ci-section">
                          <div className="ci-sec-title">💬 Objection Responses</div>
                          {(card.objections||[]).map((o,i) => (
                            <div key={i} className="ci-objection">
                              <div className="ci-obj-q">"{o.objection}"</div>
                              <div className="ci-obj-a">{o.response}</div>
                            </div>
                          ))}
                        </div>

                        <div className="ci-2col">
                          <div className="ci-section">
                            <div className="ci-sec-title">🔍 Discovery Questions</div>
                            {(card.discoveryQuestions||[]).map((q,i) => (
                              <div key={i} className="ci-q-row"><span className="ci-q-num">{i+1}.</span><span>{q}</span></div>
                            ))}
                          </div>
                          <div className="ci-section">
                            <div className="ci-sec-title" style={{color:"#f59e0b"}}>🪤 Trap Questions</div>
                            <div style={{fontSize:11,color:"var(--dark-muted)",marginBottom:8}}>Ask these to surface their gap without naming Testsigma</div>
                            {(card.trapQuestions||[]).map((q,i) => (
                              <div key={i} className="ci-q-row"><span className="ci-q-num">{i+1}.</span><span>{q}</span></div>
                            ))}
                          </div>
                        </div>

                        <div className="ci-2col">
                          <div className="ci-section">
                            <div className="ci-sec-title" style={{color:"#ef4444"}}>🥊 How They Sell Against Us</div>
                            <div className="ci-item-detail" style={{marginBottom:10}}>{card.howTheySellAgainstUs?.narrative}</div>
                            {(card.howTheySellAgainstUs?.tactics||[]).map((t,i) => (
                              <div key={i} className="ci-tag-red">"{t}"</div>
                            ))}
                          </div>
                          <div className="ci-section">
                            <div className="ci-sec-title" style={{color:"#8b5cf6"}}>🔎 Deal Signals</div>
                            <div style={{fontSize:11,color:"var(--dark-muted)",marginBottom:8}}>Signs this prospect is on {selComp?.name}</div>
                            {(card.dealSignals||[]).map((s,i) => (
                              <div key={i} className="ci-tag-purple">{s}</div>
                            ))}
                          </div>
                        </div>

                        {(card.recentNews||[]).length > 0 && (
                          <div className="ci-section">
                            <div className="ci-sec-title">📰 Competitor Intel</div>
                            {(card.recentNews||[]).map((n,i) => (
                              <div key={i} className="ci-news-item">
                                <div className="ci-news-hl">{n.headline}</div>
                                <div className="ci-news-imp">{n.implication}</div>
                              </div>
                            ))}
                          </div>
                        )}

                        {card.customers && (
                          <div className="ci-section">
                            <div className="ci-sec-title">🏆 Customer Comparison</div>
                            <div className="ci-cust-grid">
                              <div className="ci-cust-col them">
                                <div className="ci-cust-hdr">{selComp?.name} claims</div>
                                <div className="ci-cust-text">{card.customers.them}</div>
                              </div>
                              <div className="ci-cust-col us">
                                <div className="ci-cust-hdr">Testsigma delivers</div>
                                <div className="ci-cust-text">{card.customers.us}</div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* HEAD TO HEAD TAB */}
                    {cardTab === "h2h" && (
                      <div>
                        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:18,flexWrap:"wrap"}}>
                          <span style={{fontSize:11,color:"var(--dark-muted)",fontWeight:700,textTransform:"uppercase",letterSpacing:".5px"}}>Compare with:</span>
                          <span style={{fontSize:12,padding:"4px 12px",borderRadius:6,background:"var(--orange)",color:"#fff",fontWeight:700}}>{selComp?.name}</span>
                          {extraCols.map(cid => {
                            const ec = CI_COMPETITORS.find(c => c.id === cid);
                            return (
                              <span key={cid} style={{display:"flex",alignItems:"center",gap:5,fontSize:12,padding:"4px 10px",borderRadius:6,background:"var(--dark2)",border:"1px solid var(--dark-border)",color:"var(--dark-text)"}}>
                                {ec?.emoji} {ec?.name}
                                <button onClick={() => setExtraCols(prev => prev.filter(x => x !== cid))} style={{background:"none",border:"none",cursor:"pointer",color:"var(--dark-muted)",fontSize:14,lineHeight:1,padding:"0 0 0 2px"}}>×</button>
                              </span>
                            );
                          })}
                          {extraCols.length < 2 && (
                            <select value="" onChange={e => { if(e.target.value) setExtraCols(prev => [...prev, e.target.value]); }}
                              style={{fontSize:11,padding:"4px 10px",borderRadius:6,border:"1px dashed var(--dark-border)",background:"var(--dark2)",color:"var(--dark-muted)",cursor:"pointer",appearance:"none",paddingRight:22}}>
                              <option value="">+ Add column</option>
                              {CI_COMPETITORS.filter(c => c.id !== selComp?.id && !extraCols.includes(c.id)).map(c => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
                            </select>
                          )}
                        </div>

                        {H2H_SECTIONS.map(section => (
                          <div key={section.id} style={{marginBottom:24}}>
                            <div style={{fontSize:10,fontWeight:700,letterSpacing:".8px",textTransform:"uppercase",color:"var(--orange)",marginBottom:8,paddingBottom:6,borderBottom:"1px solid var(--dark-border)"}}>{section.title}</div>
                            <div style={{overflowX:"auto",borderRadius:8,border:"1px solid var(--dark-border)"}}>
                              <table style={{width:"100%",borderCollapse:"collapse",fontSize:12,minWidth:500}}>
                                <thead>
                                  <tr>
                                    <th style={{textAlign:"left",padding:"8px 12px",background:"var(--dark2)",borderBottom:"1px solid var(--dark-border)",color:"var(--dark-muted)",fontWeight:700,fontSize:10,textTransform:"uppercase",letterSpacing:".4px",width:"28%"}}>Feature</th>
                                    <th style={{textAlign:"left",padding:"8px 12px",background:"rgba(217,79,10,0.12)",borderBottom:"2px solid var(--orange)",color:"var(--orange)",fontWeight:700,fontSize:11,width:"24%"}}>Testsigma</th>
                                    {[selComp?.id, ...extraCols].filter(Boolean).map((cid) => {
                                      const c = CI_COMPETITORS.find(x => x.id === cid);
                                      return <th key={cid} style={{textAlign:"left",padding:"8px 12px",background:"var(--dark2)",borderBottom:"1px solid var(--dark-border)",color:"var(--dark-text)",fontWeight:700,fontSize:11,width:`${Math.floor(48/(extraCols.length+1))}%`}}>{c?.emoji} {c?.name}</th>;
                                    })}
                                  </tr>
                                </thead>
                                <tbody>
                                  {section.rows.map((row,i) => {
                                    const tsVal = row.ts || "—";
                                    const colIds = [selComp?.id, ...extraCols].filter(Boolean);
                                    const anyCompWins = colIds.some(cid => (row[cid] || "").startsWith("✅"));
                                    const tsWins = tsVal.startsWith("✅") && !anyCompWins;
                                    const tsGap = !tsVal.startsWith("✅") && anyCompWins;
                                    return (
                                      <tr key={i} style={{background:i%2===0?"transparent":"rgba(255,255,255,0.02)"}}>
                                        <td style={{padding:"8px 12px",borderBottom:"1px solid rgba(255,255,255,0.04)",color:"var(--dark-text)",fontWeight:500}}>
                                          {row.f}
                                          {tsWins && <span style={{marginLeft:6,fontSize:9,fontWeight:700,background:"rgba(34,197,94,0.15)",color:"#22c55e",padding:"2px 6px",borderRadius:10,verticalAlign:"middle"}}>WIN</span>}
                                          {tsGap  && <span style={{marginLeft:6,fontSize:9,fontWeight:700,background:"rgba(239,68,68,0.12)",color:"#ef4444",padding:"2px 6px",borderRadius:10,verticalAlign:"middle"}}>GAP</span>}
                                        </td>
                                        <td style={{padding:"8px 12px",borderBottom:"1px solid rgba(255,255,255,0.04)",background:"rgba(217,79,10,0.04)",color:tsWins?"#22c55e":tsGap?"#ef4444":"var(--dark-text)"}}>{tsVal}</td>
                                        {colIds.map(cid => {
                                          const val = row[cid] || "—";
                                          const compWins = val.startsWith("✅") && !tsVal.startsWith("✅");
                                          return <td key={cid} style={{padding:"8px 12px",borderBottom:"1px solid rgba(255,255,255,0.04)",color:compWins?"#22c55e":val.startsWith("❌")?"#ef4444":"var(--dark-text)"}}>{val}</td>;
                                        })}
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ))}
                        <div style={{fontSize:10,color:"var(--dark-muted)",marginTop:4}}>✅ Native &nbsp;⚠️ Partial &nbsp;➕ Add-on/extra cost &nbsp;❌ Not supported &nbsp;•&nbsp; Sources: official product pages & release notes, March 2026</div>
                      </div>
                    )}

                    {/* G2 TAB */}
                    {cardTab === "g2" && (
                      <div>
                        <div className="ci-sec-title" style={{marginBottom:12}}>⭐ What {selComp?.name} customers complain about on G2, Capterra & Gartner Peer Insights</div>
                        {g2Loading && (
                          <div style={{display:"flex",alignItems:"center",gap:8,color:"var(--dark-muted)",fontSize:12,padding:16}}>
                            <span className="spin" style={{borderColor:"rgba(255,255,255,.2)",borderTopColor:"#a0a0b8"}} /> Searching review sites...
                          </div>
                        )}
                        {!g2Loading && g2Data && (
                          <div style={{background:"var(--dark2)",borderRadius:10,padding:16,border:"1px solid var(--dark-border)"}}>
                            <pre style={{fontSize:12,color:"#a0a0b8",lineHeight:1.75,whiteSpace:"pre-wrap",fontFamily:"inherit"}}>{g2Data}</pre>
                            <div style={{marginTop:12,paddingTop:12,borderTop:"1px solid var(--dark-border)",fontSize:11,color:"var(--dark-muted)"}}>Fetched live at generation time from G2 / Capterra / Gartner Peer Insights</div>
                          </div>
                        )}
                        {!g2Loading && !g2Data && (
                          <div style={{color:"#a0a0b8",fontSize:12,padding:16,background:"var(--dark2)",borderRadius:10,border:"1px solid var(--dark-border)"}}>
                            No review data found for {selComp?.name}. Try regenerating or searching G2 directly.
                          </div>
                        )}
                        <div style={{marginTop:20,padding:16,background:"rgba(217,79,10,0.1)",borderRadius:10,border:"1px solid rgba(217,79,10,0.3)"}}>
                          <div style={{fontSize:12,fontWeight:700,color:"var(--orange)",marginBottom:8}}>How to use this on a call</div>
                          <div style={{fontSize:12,color:"#a0a0b8",lineHeight:1.7}}>
                            Don't quote G2 directly. Instead ask: <em>"A lot of teams that evaluated {selComp?.name} mentioned [pain]. Has that come up in your evaluation?"</em> — let them confirm the pain themselves.
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </>
            )}

          </div>
        </div>
      </div>
    </>
  );
}
