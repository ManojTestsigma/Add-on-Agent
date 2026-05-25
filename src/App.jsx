import { useState, useEffect, Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import { fetchUserTiers } from "./auth";
import GlobalStyles  from "./GlobalStyles";
import Home          from "./Home";
import AppNav        from "./AppNav";
import hackathonApps from "./hackathon-apps";

// Lazy-load all app components for code-splitting
const Competition      = lazy(() => import("./apps/Competition"));
const ColdCall         = lazy(() => import("./apps/ColdCall"));
const ContentReview    = lazy(() => import("./apps/ContentReview"));
const AttiveKB         = lazy(() => import("./apps/AttiveKB"));
const DemoPrep         = lazy(() => import("./apps/DemoPrep"));
const CustomerHealth   = lazy(() => import("./apps/CustomerHealth"));
const Analytics        = lazy(() => import("./apps/Analytics"));
const HallOfFame       = lazy(() => import("./apps/HallOfFame"));
const HotAccounts      = lazy(() => import("./apps/HotAccounts"));
const Account360       = lazy(() => import("./apps/Account360"));
const UserGroups       = lazy(() => import("./apps/UserGroups"));
const NarrativeGenerator = lazy(() => import("./apps/NarrativeGenerator"));
const AMA              = lazy(() => import("./apps/AMA"));
const KnowledgeBase    = lazy(() => import("./apps/KnowledgeBase"));
const Onboarding       = lazy(() => import("./apps/Onboarding"));
const Docs             = lazy(() => import("./apps/Docs"));
const NewColdCall      = lazy(() => import("./apps/NewColdCall"));
const History          = lazy(() => import("./apps/History"));
const MarketingOS      = lazy(() => import("./apps/MarketingOS"));
const FunnelAnalysis   = lazy(() => import("./apps/FunnelAnalysis"));
const EventPrepShare   = lazy(() => import("./apps/marketing/EventPrep").then(m => ({ default: m.EventPrepShare })));
const EventsCalendar   = lazy(() => import("./apps/marketing/EventPrep").then(m => ({ default: m.EventsCalendar })));
const CoachingDashboard = lazy(() => import("./apps/CoachingDashboard"));
const FeedbackLoop      = lazy(() => import("./apps/marketing/FeedbackLoop"));

// Build lazy-loaded components for hackathon apps
const hackathonRoutes = hackathonApps.map(app => ({
  path: "/" + app.id,
  Component: lazy(app.component),
}));

// Route guard — checks Firebase auth + user tier
// tier can be a string or array of allowed tiers
// adminBypass (default true): when true, admin users auto-pass. Set false
// for sensitive routes (e.g. ceo_office) where only explicit tier members
// are allowed.
function Guard({ tier, adminBypass = true, children }) {
  const [state, setState] = useState("loading"); // loading | ok | denied

  useEffect(() => {
    if (!auth) { setState("denied"); return; }
    const allowed = Array.isArray(tier) ? tier : [tier];
    const openToAll = allowed.includes("any");
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) { setState("denied"); return; }
      if (openToAll) { setState("ok"); return; }
      const tiers = await fetchUserTiers(user.email);
      const adminOk = adminBypass && tiers.includes("admin");
      setState(adminOk || allowed.some(t => tiers.includes(t)) ? "ok" : "denied");
    });
    return unsub;
  }, [tier, adminBypass]);

  if (state === "loading") return null;
  if (state === "denied")  return <Navigate to="/" replace />;
  return children;
}

// Layout that wraps all app routes with the nav bar
function AppLayout() {
  return (
    <>
      <AppNav />
      <Suspense fallback={<div style={{ padding: 48, textAlign: "center", color: "#6B6760" }}>Loading...</div>}>
        <Outlet />
      </Suspense>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <GlobalStyles />
      <Routes>
        <Route path="/" element={<Home />} />
        {/* Public share route (no auth) */}
        <Route path="/event-prep/:eventId" element={<Suspense fallback={<div style={{ padding: 48, textAlign: "center", color: "#6B6760" }}>Loading...</div>}><EventPrepShare /></Suspense>} />
        {/* All app routes share the nav bar */}
        <Route element={<AppLayout />}>
          <Route path="/cold-call"      element={<Guard tier="sales"><ColdCall /></Guard>} />
          <Route path="/new-cold-call"  element={<Guard tier="sales"><NewColdCall /></Guard>} />
          <Route path="/competition"    element={<Guard tier="sales"><Competition /></Guard>} />
          <Route path="/content-review" element={<Guard tier="sales"><ContentReview /></Guard>} />
          <Route path="/marketing-os"  element={<Guard tier="marketing"><MarketingOS /></Guard>} />
          <Route path="/demo-prep"       element={<Guard tier="sales"><DemoPrep /></Guard>} />
          <Route path="/customer-health" element={<Guard tier="csm"><CustomerHealth /></Guard>} />
          <Route path="/attive-kb"      element={<Guard tier="admin"><AttiveKB /></Guard>} />
          <Route path="/analytics"      element={<Guard tier="admin"><Analytics /></Guard>} />
          <Route path="/hall-of-fame"   element={<Guard tier="admin"><HallOfFame /></Guard>} />
          <Route path="/hot-accounts"   element={<Guard tier="admin"><HotAccounts /></Guard>} />
          <Route path="/account-360"    element={<Guard tier="admin"><Account360 /></Guard>} />
          <Route path="/user-groups"      element={<Guard tier="admin"><UserGroups /></Guard>} />
          <Route path="/narrative"        element={<Guard tier="admin"><NarrativeGenerator /></Guard>} />
          <Route path="/ama"               element={<Guard tier={["sales","spear"]}><AMA /></Guard>} />
          <Route path="/learn"            element={<Guard tier={["sales","csm","admin","spear"]}><Onboarding /></Guard>} />
          <Route path="/knowledge-base"   element={<Guard tier="admin"><KnowledgeBase /></Guard>} />
          <Route path="/docs"             element={<Guard tier={["sales","csm","admin","spear"]}><Docs /></Guard>} />
          <Route path="/history"          element={<Guard tier={["sales","csm","admin","spear"]}><History /></Guard>} />
          <Route path="/funnel-analysis" element={<Guard tier="admin"><FunnelAnalysis /></Guard>} />
          <Route path="/events"           element={<Guard tier={["sales","csm","admin","spear","marketing"]}><EventsCalendar /></Guard>} />
          <Route path="/coaching"         element={<Guard tier="manager"><CoachingDashboard /></Guard>} />
          <Route path="/feedback-loop"    element={<Guard tier="ceo_office" adminBypass={false}><FeedbackLoop /></Guard>} />
          {/* Hackathon apps (auto-registered from hackathon-apps.js) */}
          {hackathonRoutes.map(({ path, Component }) => (
            <Route key={path} path={path} element={
              <Guard tier="any">
                <Suspense fallback={<div style={{ padding: 48, textAlign: "center", color: "#6B6760" }}>Loading...</div>}>
                  <Component />
                </Suspense>
              </Guard>
            } />
          ))}
        </Route>
        {/* All other paths → home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
