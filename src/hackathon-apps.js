// ─── HACKATHON APP REGISTRY ─────────────────────────────────────────────────
//
// Add your app here. ONE line per app. Add to the BOTTOM of the array.
//
// Format:
//   { id: "your-app-id", emoji: "🎯", label: "Your App Name", description: "One sentence.", component: () => import("./apps/hackathon/YourApp") },
//
// Rules:
//   - id must be kebab-case and unique (this becomes the URL: /your-app-id)
//   - component path must point to your file in src/apps/hackathon/
//   - Add your line to the END of the array (above the comment marker)

const hackathonApps = [
  { id: "roi-calculator", emoji: "📊", label: "ROI Calculator", description: "Enter discovery data, get a defensible ROI number — annual saving, payback period, and 3-year value.", component: () => import("./apps/hackathon/ROICalculator") },
  { id: "ai-visibility-tracker", emoji: "🔍", label: "AI Visibility Tracker", description: "See how Testsigma appears across ChatGPT, Gemini, Perplexity, Claude, and Copilot — with competitor ranking and content recommendations.", component: () => import("./apps/hackathon/AIVisibilityTracker") },
  { id: "nlpilot", emoji: "🧭", label: "NLPilot", description: "Search NLPs, get AI-matched actions for your scenario, and chat with AI about any addon — all in one place.", component: () => import("./apps/hackathon/NLPSearch") },
  { id: "coverage-explorer", emoji: "🧪", label: "Coverage Explorer", description: "Browse and filter test suites by platform — web, mobile, Salesforce, and more.", component: () => import("./apps/hackathon/CoverageExplorer") },
  // ── ADD YOUR APP ABOVE THIS LINE ──────────────────────────────────────────
];

export default hackathonApps;
