import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import { fetchUserTiers, cacheUserName, getSpoofSession, clearSpoofSession, getCachedTiers } from "./auth";
import AppNav from "./AppNav";
import hackathonApps from "./hackathon-apps";

// ─── APP CATALOGUE ────────────────────────────────────────────────────────────
const APP_MAP = {
  "cold-call": {
    id: "cold-call", emoji: "📞", label: "Live Cold Call",
    description: "Real-time call intelligence, objection handling, and pre-call briefs for every prospect.",
    tier: "SALES", path: "/cold-call",
  },
  "new-cold-call": {
    id: "new-cold-call", emoji: "🎯", label: "New Cold Call",
    description: "Release confidence narrative with live call intelligence. The repositioned cold call script for engineering leadership personas.",
    tier: "SALES", path: "/new-cold-call",
  },
  "demo-prep": {
    id: "demo-prep", emoji: "🎯", label: "Demo Prep",
    description: "Enter an account name — pulls Gong and Attive to generate a full presales narrative, persona, demo flow, and objection handles.",
    tier: "SALES", path: "/demo-prep",
  },
  "competition": {
    id: "competition", emoji: "⚔️", label: "Competition Intel",
    description: "Battlecards, live competitive positioning, and objection scripts for every deal.",
    tier: "SALES", path: "/competition",
  },
  "ama": {
    id: "ama", emoji: "🧠", label: "Ask Me Anything",
    description: "Ask anything about Testsigma — product, customers, pricing, or competitive landscape. Pulls live Gong + Attive context for any account.",
    tier: "SALES", path: "/ama",
  },
  "hot-accounts": {
    id: "hot-accounts", emoji: "🔥", label: "Hot Accounts",
    description: "Accounts showing G2 buying intent right now — ranked by signal strength, with a daily Slack digest.",
    tier: "ADMIN", path: "/hot-accounts",
  },
  "account-360": {
    id: "account-360", emoji: "🔍", label: "Account 360",
    description: "Full account intelligence before any call — HubSpot, Gong, G2, Attive, and website activity in one view.",
    tier: "ADMIN", path: "/account-360",
  },
  "marketing-os": {
    id: "marketing-os", emoji: "🎨", label: "Marketing OS",
    description: "The marketing team's content studio. Blog posts, social, email, ads, campaigns, landing pages, and case studies with auto-pulled context.",
    tier: "MARKETING", path: "/marketing-os",
  },
  "content-review": {
    id: "content-review", emoji: "✍️", label: "Content Review",
    description: "Paste any page, get a publish-ready rewrite and detailed feedback against brand standards.",
    tier: "SALES", path: "/content-review",
  },
  "events": {
    id: "events", emoji: "🎪", label: "Events",
    description: "Upcoming conferences the company is attending. Click any event for booth scripts, demo flow, and follow-up templates.",
    tier: "SALES", path: "/events",
  },
  "learn": {
    id: "learn", emoji: "📚", label: "Onboarding Playbook",
    description: "The complete Testsigma playbook — positioning, ICP, competitive landscape, objection handling, and customer proof points.",
    tier: "SALES", path: "/learn",
  },
  "customer-health": {
    id: "customer-health", emoji: "💚", label: "Customer Health",
    description: "Account intelligence, renewal pipeline, CSM views, and competitor activity for every account.",
    tier: "CSM", path: "/customer-health",
  },
  "hall-of-fame": {
    id: "hall-of-fame", emoji: "🏆", label: "Hall of Fame",
    description: "Celebrate the team's best calls, closed deals, standout demos, and moments worth remembering.",
    tier: "ADMIN", path: "/hall-of-fame",
  },
  "analytics": {
    id: "analytics", emoji: "📈", label: "Analytics",
    description: "Usage leaderboard, SDR brief history, content review log, and activity dashboard.",
    tier: "ADMIN", path: "/analytics",
  },
  "attive-kb": {
    id: "attive-kb", emoji: "🧠", label: "Attive KB",
    description: "Sync and browse Attive account intelligence. Powers Demo Prep, Cold Call, and Narrative.",
    tier: "ADMIN", path: "/attive-kb",
  },
  "knowledge-base": {
    id: "knowledge-base", emoji: "📖", label: "Knowledge Base",
    description: "Edit the shared AI knowledge base powering all apps. Core KB + auto-captured field intel from Slack.",
    tier: "ADMIN", path: "/knowledge-base",
  },
  "narrative": {
    id: "narrative", emoji: "📝", label: "Narrative Generator",
    description: "Pull from Gong and Attive to generate a tailored account narrative and download a ready-to-present deck.",
    tier: "ADMIN", path: "/narrative",
  },
  "feedback": {
    id: "feedback", emoji: "💬", label: "Field Feedback",
    description: "Submit intel from live calls — competitor moves, objections, wins. Keeps the KB sharp.",
    tier: "SALES", path: "/feedback", comingSoon: true,
  },
  "docs": {
    id: "docs", emoji: "📖", label: "Docs",
    description: "Platform guides — how to use every app, how access works, and how to build new tools.",
    tier: "SALES", path: "/docs",
  },
  "history": {
    id: "history", emoji: "🕐", label: "History",
    description: "Browse all your past AMA queries, cold call briefs, and demo preps in one place.",
    tier: "SALES", path: "/history",
  },
  "funnel-analysis": {
    id: "funnel-analysis", emoji: "📊", label: "Funnel Analysis",
    description: "End-to-end pipeline funnel from accounts to revenue — lifecycle stages, conversions, and channel breakdown from Salesforce.",
    tier: "ADMIN", path: "/funnel-analysis",
  },
  "coaching": {
    id: "coaching", emoji: "📋", label: "Coaching Dashboard",
    description: "Gong scorecard leaderboards by team, weekly trends, and manager activity against the 10-calls-per-week target.",
    tier: "MANAGER", path: "/coaching",
  },
};

// Auto-register hackathon apps from the registry
hackathonApps.forEach(app => {
  APP_MAP[app.id] = {
    id: app.id, emoji: app.emoji, label: app.label,
    description: app.description, tier: "OPEN",
    path: "/" + app.id, hackathon: true,
  };
});

// ─── SECTION DEFINITIONS ──────────────────────────────────────────────────────
const SECTIONS = [
  {
    id: "sell",
    label: "Sell",
    description: "Pipeline, outreach, and deal execution",
    color: "#D94F0A",
    apps: ["cold-call", "new-cold-call", "demo-prep", "competition", "ama", "history", "hot-accounts", "account-360", "events"],
  },
  {
    id: "market",
    label: "Market",
    description: "Content, campaigns, and enablement",
    color: "#7C3AED",
    apps: ["marketing-os", "content-review", "events", "learn"],
  },
  {
    id: "csm",
    label: "CSM",
    description: "Retention, health, and expansion",
    color: "#059669",
    apps: ["customer-health", "events", "learn"],
  },
  {
    id: "manage",
    label: "Manage",
    description: "Team coaching and performance",
    color: "#0891B2",
    apps: ["coaching"],
  },
  {
    id: "admin",
    label: "Admin",
    description: "Platform ops, analytics, and configuration",
    color: "#6366F1",
    apps: ["hall-of-fame", "analytics", "attive-kb", "knowledge-base", "narrative", "feedback", "funnel-analysis", "events"],
  },
  {
    id: "hackathon",
    label: "Hackathon",
    description: "Experimental apps built during the hackathon",
    color: "#F59E0B",
    apps: [],  // hackathon apps are auto-collected from APP_MAP
    hackathon: true,
  },
];

const TIER_COLORS = {
  SALES:     { color: "#D94F0A", bg: "rgba(217,79,10,0.15)",  border: "rgba(217,79,10,0.3)"  },
  CSM:       { color: "#059669", bg: "rgba(5,150,105,0.15)",  border: "rgba(5,150,105,0.3)"  },
  ADMIN:     { color: "#7C3AED", bg: "rgba(124,58,237,0.15)", border: "rgba(124,58,237,0.3)" },
  MARKETING: { color: "#7C3AED", bg: "rgba(124,58,237,0.15)", border: "rgba(124,58,237,0.3)" },
  MANAGER:   { color: "#0891B2", bg: "rgba(8,145,178,0.15)",  border: "rgba(8,145,178,0.3)"  },
  OPEN:      { color: "#0284C7", bg: "rgba(2,132,199,0.15)",  border: "rgba(2,132,199,0.3)"  },
};

const TIER_NEEDS = { SALES: "sales", CSM: "csm", ADMIN: "admin", MARKETING: "marketing", MANAGER: "manager", OPEN: null };

const AMA_EXAMPLES = [
  "What customers do you have in fintech or banking?",
  "How does Testsigma compare to Selenium?",
  "What ROI can a 10-person QA team expect?",
  "Do you support Salesforce testing?",
  "How does AI self-healing work?",
  "How does Testsigma beat Tricentis?",
  "Can non-technical people create tests?",
  "What does Testsigma cost?",
  "Which healthcare companies use Testsigma?",
  "How fast is onboarding vs open-source?",
];

// ─── AMA PROMPT (home page search bar) ────────────────────────────────────────
function AMAPrompt({ navigate }) {
  const [input,       setInput]       = useState("");
  const [exampleIdx,  setExampleIdx]  = useState(0);
  const [fade,        setFade]        = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setExampleIdx(i => (i + 1) % AMA_EXAMPLES.length);
        setFade(true);
      }, 300);
    }, 3500);
    return () => clearInterval(interval);
  }, []);

  const submit = (q) => {
    const question = (q || input).trim();
    if (!question) return;
    navigate(`/ama?q=${encodeURIComponent(question)}`);
  };

  return (
    <div style={{ padding: "60px 40px 40px", textAlign: "center" }}>
      {/* Label */}
      <div style={{
        fontSize: 11, fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase",
        color: "#D94F0A", marginBottom: 14, display: "flex", alignItems: "center",
        justifyContent: "center", gap: 10,
      }}>
        <div style={{ height: 1, width: 32, background: "#D94F0A" }} />
        Ask Me Anything
        <div style={{ height: 1, width: 32, background: "#D94F0A" }} />
      </div>

      {/* Headline */}
      <div style={{ fontSize: 30, fontWeight: 800, color: "#F0EDE6", marginBottom: 10, lineHeight: 1.2 }}>
        Get instant answers about Testsigma.
      </div>

      {/* Subtext */}
      <div style={{ fontSize: 14, color: "#9C978D", marginBottom: 28, lineHeight: 1.65, maxWidth: 520, margin: "0 auto 28px" }}>
        Ask about customers, pricing, competitive intel, or any account you're working on.
      </div>

      {/* Input bar */}
      <div style={{ maxWidth: 680, margin: "0 auto" }}>
        <div style={{
          display: "flex", alignItems: "center", gap: 10,
          background: "rgba(255,255,255,0.05)", border: "1.5px solid rgba(255,255,255,0.12)",
          borderRadius: 14, padding: "14px 14px 14px 22px",
          transition: "border-color .15s",
        }}
          onFocusCapture={e => e.currentTarget.style.borderColor = "rgba(217,79,10,0.6)"}
          onBlurCapture={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.12)"}
        >
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") submit(); }}
            placeholder={AMA_EXAMPLES[exampleIdx]}
            style={{
              flex: 1, background: "transparent", border: "none", outline: "none",
              fontSize: 15, color: "#F0EDE6", fontFamily: "inherit",
              opacity: fade ? 1 : 0, transition: "opacity .3s",
            }}
          />
          <button
            onClick={() => submit()}
            disabled={!input.trim()}
            style={{
              padding: "11px 22px", borderRadius: 10, border: "none", flexShrink: 0,
              background: input.trim() ? "#D94F0A" : "rgba(255,255,255,0.08)",
              color: input.trim() ? "#fff" : "#6B6760",
              fontSize: 14, fontWeight: 600, cursor: input.trim() ? "pointer" : "default",
              fontFamily: "inherit", transition: "all .15s",
            }}
          >
            Ask →
          </button>
        </div>

        {/* Quick chips */}
        <div style={{ marginTop: 14, display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
          {AMA_EXAMPLES.slice(0, 5).map(q => (
            <button
              key={q}
              onClick={() => submit(q)}
              style={{
                padding: "6px 13px", borderRadius: 20, fontSize: 12, fontWeight: 500,
                border: "1px solid rgba(255,255,255,0.1)", background: "transparent",
                color: "#6B6760", cursor: "pointer", fontFamily: "inherit", transition: "all .12s",
              }}
              onMouseEnter={e => { e.currentTarget.style.color = "#D94F0A"; e.currentTarget.style.borderColor = "rgba(217,79,10,0.4)"; }}
              onMouseLeave={e => { e.currentTarget.style.color = "#6B6760"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; }}
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── LOGIN SCREEN ─────────────────────────────────────────────────────────────
function LoginScreen({ onSignIn }) {
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const handleGoogle = async () => {
    setLoading(true); setError("");
    try {
      const { signInWithPopup } = await import("firebase/auth");
      const { auth, provider }  = await import("./firebase");
      const result = await signInWithPopup(auth, provider);
      const email  = result.user.email || "";
      const allowedDomains = ["@testsigma.com", "@speargrowth.com"];
      if (!allowedDomains.some(d => email.endsWith(d))) {
        await result.user.delete().catch(() => {});
        await import("firebase/auth").then(m => m.signOut(auth));
        setError("Access restricted. Contact your administrator.");
        setLoading(false);
        return;
      }
      const tiers = await fetchUserTiers(email);
      // Let them through even with no tiers — they'll see all apps locked with a banner
      onSignIn(result.user, tiers);
    } catch (e) {
      if (e.code !== "auth/popup-closed-by-user") setError("Sign-in failed. Try again.");
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      background: "#0B0A08",
      backgroundImage: "radial-gradient(ellipse at 60% 20%, rgba(217,79,10,0.12) 0%, transparent 50%)",
      fontFamily: "'Plus Jakarta Sans', sans-serif", padding: 24,
    }}>
      <div style={{ width: "100%", maxWidth: 400 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 40 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: "#D94F0A", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "monospace", fontSize: 14, fontWeight: 700, color: "white" }}>TS</div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: "#F0EDE6" }}>Testsigma</div>
            <div style={{ fontSize: 11, color: "#6B6760" }}>Revenue Intelligence Hub</div>
          </div>
        </div>

        <div style={{ background: "#1C1A17", border: "1px solid #2E2C28", borderRadius: 16, padding: "36px 32px", boxShadow: "0 24px 64px rgba(0,0,0,0.5)" }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: "#F0EDE6", marginBottom: 8 }}>Welcome back</div>
          <div style={{ fontSize: 13, color: "#6B6760", marginBottom: 32, lineHeight: 1.6 }}>
            Sign in with your Testsigma Google account to access your apps.
          </div>

          <button
            onClick={handleGoogle}
            disabled={loading}
            style={{
              width: "100%", padding: "12px 16px", borderRadius: 10,
              background: "#fff", border: "1.5px solid #E5E1D8",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
              fontSize: 14, fontWeight: 600, color: "#1A1916",
              cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.6 : 1, fontFamily: "inherit", transition: "all .15s",
            }}
          >
            {loading ? "Signing in…" : (
              <>
                <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#4285F4" d="M44.5 20H24v8.5h11.7C34.2 33.4 29.6 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l6-6C34.4 6.5 29.5 4.5 24 4.5 12.7 4.5 3.5 13.7 3.5 25S12.7 45.5 24 45.5c11 0 20.5-8 20.5-20.5 0-1.4-.1-2.7-.5-5z"/><path fill="#34A853" d="M6.3 14.7l7 5.1C15 16.1 19.1 13 24 13c3.1 0 5.8 1.2 7.9 3.1l6-6C34.4 6.5 29.5 4.5 24 4.5c-7.7 0-14.3 4.4-17.7 10.2z"/><path fill="#FBBC05" d="M24 45.5c5.4 0 10.2-1.9 13.9-4.9l-6.4-5.3C29.6 36.9 26.9 37.9 24 37.9c-5.6 0-10.3-3.7-11.9-8.8l-6.9 5.3C8.4 41.3 15.6 45.5 24 45.5z"/><path fill="#EA4335" d="M44.5 20H24v8.5h11.7c-.8 2.4-2.3 4.4-4.3 5.8l6.4 5.3c3.8-3.5 6.2-8.7 6.2-15.1 0-1.4-.1-2.7-.5-4.5z"/></svg>
                Sign in with Google
              </>
            )}
          </button>

          {error && <div style={{ fontSize: 12, color: "#F87171", marginTop: 14, textAlign: "center" }}>{error}</div>}

          <div style={{ fontSize: 11, color: "#3E3C38", marginTop: 20, lineHeight: 1.6, textAlign: "center" }}>
            Access is by invite only. Contact Narain to get access.
          </div>
        </div>
      </div>
      <style>{`@keyframes homePulse { 0%,100%{opacity:1} 50%{opacity:.3} }`}</style>
    </div>
  );
}

const BANNER_KEY = "ts_hub_banner_dismissed_v1";

// ─── NO ACCESS BANNER ─────────────────────────────────────────────────────────
const INTERNAL_TOKEN = process.env.REACT_APP_INTERNAL_API_TOKEN || "";

function NoAccessBanner({ user }) {
  const [requested, setRequested] = useState(false);
  const [sending,   setSending]   = useState(false);
  const [failed,    setFailed]    = useState(false);

  const requestAccess = async () => {
    if (requested || sending) return;
    setSending(true);
    setFailed(false);
    try {
      const name  = user?.displayName || "Unknown";
      const email = user?.email || "Unknown";
      const r = await fetch("/api/slack", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-internal-token": INTERNAL_TOKEN },
        body: JSON.stringify({
          action: "post_message",
          channel: "C0ARCJ3SBA7",
          text: `🔑 *Access request*\n*Name:* ${name}\n*Email:* ${email}`,
        }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setRequested(true);
    } catch (e) {
      console.error("Request access failed:", e);
      setFailed(true);
    }
    setSending(false);
  };

  return (
    <div style={{
      background: "#1C1A17", borderBottom: "1px solid rgba(217,79,10,0.3)",
      padding: "12px 24px", fontSize: 13, color: "#9C978D",
      display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
    }}>
      <span>🔒</span>
      <span>Your account isn't set up yet — all apps are locked.</span>
      {requested ? (
        <span style={{ color: "#22C55E", fontWeight: 600 }}>✓ Request sent! Aditi, Pankhuri, or Narain will add you shortly.</span>
      ) : (
        <>
          <button
            onClick={requestAccess}
            disabled={sending}
            style={{
              padding: "5px 14px", borderRadius: 20, fontSize: 12, fontWeight: 600,
              border: "1px solid rgba(217,79,10,0.5)", background: "rgba(217,79,10,0.12)",
              color: "#D94F0A", cursor: "pointer", fontFamily: "inherit",
              opacity: sending ? 0.6 : 1,
            }}
          >
            {sending ? "Sending…" : "Request access →"}
          </button>
          {failed && <span style={{ color: "#F87171", fontSize: 12 }}>Failed to send — ping Narain directly.</span>}
        </>
      )}
    </div>
  );
}

// ─── MAIN HOME ────────────────────────────────────────────────────────────────
export default function Home() {
  const navigate = useNavigate();
  const [user,    setUser]    = useState(null);
  const [tiers,   setTiers]   = useState([]);
  const [spoof,   setSpoof]   = useState(null); // { email, tiers } when spoofing
  const [authReady, setAuthReady] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(
    () => localStorage.getItem(BANNER_KEY) !== "1"
  );
  // Listen for Firebase auth state
  useEffect(() => {
    if (!auth) { setAuthReady(true); return; }
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        cacheUserName(firebaseUser);

        // Fast path: use cached tiers for instant render, then refresh in background
        const cached = getCachedTiers(firebaseUser.email);
        const spoofSession = getSpoofSession();
        if (cached) {
          if (spoofSession && cached.includes("admin")) {
            setSpoof(spoofSession);
            setTiers(spoofSession.tiers);
          } else {
            setTiers(cached);
          }
          setUser(firebaseUser);
          setAuthReady(true);
        }

        // Always fetch fresh (cache or not) — updates on return
        const realTiers = await fetchUserTiers(firebaseUser.email);
        if (spoofSession && realTiers.includes("admin")) {
          setSpoof(spoofSession);
          setTiers(spoofSession.tiers);
        } else {
          clearSpoofSession();
          setSpoof(null);
          setTiers(realTiers);
        }
        setUser(firebaseUser);
      } else {
        setUser(null);
        setTiers([]);
        setSpoof(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const dismissBanner = () => {
    localStorage.setItem(BANNER_KEY, "1");
    setBannerVisible(false);
  };

  // Show nothing while Firebase resolves auth state
  if (!authReady) return null;


  // Show login if not signed in or no tiers assigned
  if (!user) {
    return <LoginScreen onSignIn={(u, t) => { setUser(u); setTiers(t); }} />;
  }

  const canAccess = (app) => {
    if (app.tier === "OPEN") return true;
    if (tiers.includes("admin")) return true;
    if (["ama", "learn"].includes(app.id) && tiers.includes("spear")) return true;
    const needed = TIER_NEEDS[app.tier];
    return needed ? tiers.includes(needed) : true;
  };

  const handleCard = (app) => {
    if (app.comingSoon) return;
    if (canAccess(app)) navigate(app.path);
  };

  const renderCard = (app) => {
    const accessible = canAccess(app);
    const locked     = !accessible;
    const disabled   = app.comingSoon || locked;
    const clickable  = !disabled;
    const tc         = TIER_COLORS[app.tier] || TIER_COLORS.SALES;
    return (
      <div
        key={app.id}
        onClick={() => handleCard(app)}
        style={{
          background: disabled ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 14, padding: "22px 20px",
          cursor: clickable ? "pointer" : "default",
          transition: "all .18s", opacity: disabled ? 0.38 : 1,
          display: "flex", flexDirection: "column", gap: 0,
          position: "relative", overflow: "hidden",
        }}
        onMouseEnter={e => {
          if (clickable) {
            e.currentTarget.style.background = "rgba(255,255,255,0.07)";
            e.currentTarget.style.borderColor = "rgba(255,255,255,0.16)";
            e.currentTarget.style.transform = "translateY(-2px)";
          }
        }}
        onMouseLeave={e => {
          e.currentTarget.style.background = disabled ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.04)";
          e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
          e.currentTarget.style.transform = "translateY(0)";
        }}
      >
        {/* Icon */}
        <div style={{
          width: 42, height: 42, borderRadius: 10, marginBottom: 14,
          background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.09)",
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20,
        }}>
          {app.emoji}
        </div>

        {/* Label + description */}
        <div style={{ fontSize: 15, fontWeight: 700, color: "#F0EDE6", marginBottom: 6 }}>{app.label}</div>
        <div style={{ fontSize: 12.5, color: "#6B6760", lineHeight: 1.65, flex: 1 }}>{app.description}</div>

        {/* Footer CTA */}
        <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end" }}>
          <div style={{
            fontSize: 11, fontWeight: 600,
            color: disabled ? "#3E3C38" : tc.color,
            padding: "4px 12px", borderRadius: 6,
            border: `1px solid ${disabled ? "#2A2820" : tc.border}`,
            background: disabled ? "transparent" : tc.bg,
          }}>
            {app.comingSoon ? "Coming soon" : locked ? "🔒 No access" : "Open →"}
          </div>
        </div>
      </div>
    );
  };

  const exitSpoof = () => {
    clearSpoofSession();
    setSpoof(null);
    // Re-fetch real tiers
    if (user) fetchUserTiers(user.email).then(t => setTiers(t));
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0B0A08",
      backgroundImage: "radial-gradient(ellipse at 70% 0%, rgba(217,79,10,0.10) 0%, transparent 50%), radial-gradient(ellipse at 20% 60%, rgba(41,82,204,0.05) 0%, transparent 40%)",
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      color: "#F0EDE6",
    }}>

      {/* ── NAVBAR ── */}
      <AppNav />

      {/* ── NO ACCESS BANNER ── */}
      {!tiers.length && !spoof && (
        <NoAccessBanner user={user} />
      )}

      {/* ── SPOOF BANNER ── */}
      {spoof && (
        <div style={{
          background: "#FBBF24", color: "#1A1916",
          padding: "8px 20px", fontSize: 12, fontWeight: 600,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 16,
        }}>
          <span>👁 Viewing as <strong>{spoof.email}</strong> — tiers: [{spoof.tiers.join(", ")}]</span>
          <button
            onClick={exitSpoof}
            style={{
              padding: "3px 12px", borderRadius: 6, border: "1px solid rgba(0,0,0,0.2)",
              background: "rgba(0,0,0,0.1)", color: "#1A1916", fontSize: 11,
              fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
            }}
          >Exit spoof</button>
        </div>
      )}

      {/* ── WHAT'S NEW BANNER ── */}
      {bannerVisible && (
        <div style={{
          margin: "24px 40px 0",
          background: "rgba(217,79,10,0.08)",
          border: "1px solid rgba(217,79,10,0.25)",
          borderRadius: 12,
          padding: "16px 20px",
          display: "flex", alignItems: "flex-start", gap: 14,
        }}>
          <div style={{ fontSize: 18, flexShrink: 0, marginTop: 1 }}>🆕</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#F0EDE6", marginBottom: 4 }}>
              Welcome to the new Revenue Intelligence Hub.
            </div>
            <div style={{ fontSize: 13, color: "#9C978D", lineHeight: 1.6 }}>
              We've moved from a single page to a suite of purpose-built apps. Use your same team password to access everything.{" "}
              <span style={{ color: "#D94F0A", fontWeight: 600 }}>Cold Call, Competition, and Content Review</span> are live now — more coming soon.
              Want to build an app?{" "}
              <a href="mailto:narain@testsigma.com" style={{ color: "#D94F0A", textDecoration: "none", fontWeight: 600 }}>
                Reach out to Narain →
              </a>
            </div>
          </div>
          <button
            onClick={dismissBanner}
            style={{
              background: "none", border: "none", color: "#6B6760",
              fontSize: 18, cursor: "pointer", flexShrink: 0,
              lineHeight: 1, padding: "0 4px",
              transition: "color .15s",
            }}
            onMouseEnter={e => e.currentTarget.style.color = "#F0EDE6"}
            onMouseLeave={e => e.currentTarget.style.color = "#6B6760"}
            title="Dismiss"
          >×</button>
        </div>
      )}

      {/* ── AMA PROMPT ── */}
      <AMAPrompt navigate={navigate} />

      {/* ── SECTIONED APP GRID ── */}
      <div style={{ padding: "0 40px 60px", maxWidth: 1320, margin: "0 auto" }}>
        {SECTIONS.map((section, si) => {
          const sectionApps = section.hackathon
            ? Object.values(APP_MAP).filter(a => a.hackathon)
            : section.apps.map(id => APP_MAP[id]).filter(Boolean);
          if (sectionApps.length === 0) return null;
          return (
            <div key={section.id} style={{ marginBottom: si < SECTIONS.length - 1 ? 48 : 0 }}>

              {/* Section header */}
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 20 }}>
                <div style={{ flexShrink: 0 }}>
                  <div style={{
                    fontSize: 11, fontWeight: 800, letterSpacing: "2.5px",
                    textTransform: "uppercase", color: section.color,
                  }}>
                    {section.label}
                  </div>
                  <div style={{ fontSize: 11, color: "#4A4740", marginTop: 1 }}>
                    {section.description}
                  </div>
                </div>
                <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.06)" }} />
              </div>

              {/* Cards grid */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
                gap: 14,
              }}>
                {sectionApps.map(app => renderCard(app))}
              </div>
            </div>
          );
        })}
      </div>

      <style>{`@keyframes homePulse { 0%,100%{opacity:1} 50%{opacity:.3} }`}</style>
    </div>
  );
}
