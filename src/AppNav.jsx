import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import { fetchUserTiers, getSpoofSession, getCachedTiers } from "./auth";

// ── Nav group definitions ──────────────────────────────────────────────────────
const NAV_GROUPS = [
  {
    label: "Sales",
    tier:  "sales",
    color: "#D94F0A",
    bg:    "rgba(217,79,10,0.1)",
    border:"rgba(217,79,10,0.3)",
    items: [
      { id: "cold-call",   label: "📞 Cold Call"          },
      { id: "new-cold-call", label: "🎯 New Cold Call"     },
      { id: "competition", label: "⚔️ Competition Intel"   },
      { id: "demo-prep",   label: "🎯 Demo Prep"           },
      { id: "learn",       label: "📚 Onboarding"          },
      { id: "hot-accounts",label: "🔥 Hot Accounts"        },
      { id: "hall-of-fame",label: "🏆 Hall of Fame"        },
      { id: "account-360",   label: "🔍 Account 360"         },
    ],
  },
  {
    label: "AMA",
    tier:  "spear",
    color: "#D94F0A",
    bg:    "rgba(217,79,10,0.1)",
    border:"rgba(217,79,10,0.3)",
    items: [
      { id: "ama",     label: "🧠 Ask Me Anything" },
      { id: "learn",   label: "📚 Onboarding"     },
    ],
  },
  {
    label: "Marketing",
    tier:  "sales",
    color: "#7C3AED",
    bg:    "rgba(124,58,237,0.1)",
    border:"rgba(124,58,237,0.3)",
    items: [
      { id: "content-review", label: "✍️ Content Review" },
      { id: "learn",          label: "📚 Onboarding"     },
    ],
  },
  {
    label: "CSM",
    tier:  "csm",
    color: "#059669",
    bg:    "rgba(5,150,105,0.1)",
    border:"rgba(5,150,105,0.3)",
    items: [
      { id: "customer-health", label: "💚 Customer Health" },
      { id: "learn",           label: "📚 Onboarding"     },
    ],
  },
  {
    label: "Manage",
    tier:  "manager",
    color: "#0891B2",
    bg:    "rgba(8,145,178,0.1)",
    border:"rgba(8,145,178,0.3)",
    items: [
      { id: "coaching", label: "📋 Coaching Dashboard" },
    ],
  },
  {
    label: "Admin",
    tier:  "admin",
    color: "#6366F1",
    bg:    "rgba(99,102,241,0.1)",
    border:"rgba(99,102,241,0.3)",
    items: [
      { id: "attive-kb",      label: "🧠 Attive KB"       },
      { id: "analytics",      label: "📈 Analytics"       },
      { id: "user-groups",    label: "👥 User Access"     },
      { id: "knowledge-base", label: "📖 Knowledge Base"  },
      { id: "funnel-analysis", label: "📊 Funnel Analysis" },
    ],
  },
  {
    label: "CEO's Office",
    tier:  "ceo_office",
    color: "#B45309",
    bg:    "rgba(180,83,9,0.1)",
    border:"rgba(180,83,9,0.3)",
    hiddenUnlessTier: true, // Hidden entirely from users without ceo_office tier, including admin
    noAdminBypass:    true, // Admins do not auto-unlock this group
    items: [
      { id: "feedback-loop", label: "📬 The Feedback Loop" },
    ],
  },
];


// ── Dropdown group button ──────────────────────────────────────────────────────
function NavGroup({ group, unlockedTiers, currentPath, onNavigate, onNeedUnlock }) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef(null);

  const canAccess = group.noAdminBypass
    ? unlockedTiers.includes(group.tier)
    : unlockedTiers.includes("admin") || unlockedTiers.includes(group.tier);
  const isActive  = group.items.some(i => currentPath === i.id);

  function openMenu()  { clearTimeout(closeTimer.current); setOpen(true); }
  function closeMenu() { closeTimer.current = setTimeout(() => setOpen(false), 120); }

  function handleClick() {
    if (!canAccess) { onNeedUnlock(); return; }
    setOpen(o => !o);
  }

  function handleItemClick(item) {
    setOpen(false);
    if (canAccess) onNavigate(item.id);
    else onNeedUnlock();
  }

  return (
    <div style={{ position: "relative" }} onMouseEnter={openMenu} onMouseLeave={closeMenu}>
      <button
        onClick={handleClick}
        style={{
          padding: "5px 11px", borderRadius: 7,
          border: isActive ? `1px solid ${group.border}` : "none",
          background: isActive ? group.bg : "transparent",
          color: isActive ? group.color : canAccess ? "#5A5650" : "#C0BAB0",
          fontSize: 12, fontWeight: isActive ? 700 : 500,
          cursor: "pointer", display: "flex", alignItems: "center", gap: 5,
          whiteSpace: "nowrap", flexShrink: 0, transition: "all .12s",
          fontFamily: "inherit",
        }}
      >
        {!canAccess && <span style={{ fontSize: 10 }}>🔒</span>}
        {group.label}
        <span style={{
          fontSize: 8, opacity: .6,
          transform: open ? "rotate(180deg)" : "rotate(0deg)",
          transition: "transform .15s", display: "inline-block",
        }}>▾</span>
      </button>

      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 6px)", left: 0,
          background: "#fff", border: "1px solid #E5E1D8",
          borderRadius: 10, padding: "6px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
          zIndex: 200, minWidth: 180,
        }}>
          {group.items.map(item => {
            const active = currentPath === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleItemClick(item)}
                style={{
                  display: "block", width: "100%", textAlign: "left",
                  padding: "8px 12px", borderRadius: 7, border: "none",
                  background: active ? group.bg : "transparent",
                  color: active ? group.color : "#1A1916",
                  fontSize: 13, fontWeight: active ? 700 : 400,
                  cursor: "pointer", transition: "background .1s",
                  fontFamily: "inherit", whiteSpace: "nowrap",
                }}
                onMouseEnter={e => { if (!active) e.currentTarget.style.background = "#F5F2EE"; }}
                onMouseLeave={e => { if (!active) e.currentTarget.style.background = "transparent"; }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Main nav ──────────────────────────────────────────────────────────────────
export default function AppNav() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const [tiers,   setTiers]   = useState([]);
  const [user,    setUser]    = useState(null);

  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        // Fast path: render nav instantly from cache if available
        const cached = getCachedTiers(u.email);
        const spoof = getSpoofSession();
        if (cached) {
          setTiers(spoof && cached.includes("admin") ? spoof.tiers : cached);
        }
        // Refresh in background (deduped with Home's call)
        const realTiers = await fetchUserTiers(u.email);
        setTiers(spoof && realTiers.includes("admin") ? spoof.tiers : realTiers);
      } else {
        setTiers([]);
      }
    });
    return unsub;
  }, []);

  const isAdmin     = tiers.includes("admin");
  const currentPath = location.pathname.replace(/^\//, "") || "home";
  // Spear users see all groups (AMA unlocked, others locked with 🔒)
  // Admin users see everything including admin group
  // Regular users see sales/marketing/csm groups only
  // Hide groups marked hiddenUnlessTier from anyone not in that specific tier
  // (including admins). Otherwise admins see everything, non-admins hide the
  // admin group.
  const visibleGroups = NAV_GROUPS.filter(g => {
    if (g.hiddenUnlessTier && !tiers.includes(g.tier)) return false;
    if (g.tier === "admin" && !isAdmin) return false;
    return true;
  });
  const displayName = user?.displayName || user?.email?.split("@")[0] || "";

  return (
    <>
      <div style={{ height: 48, flexShrink: 0 }} />

      <nav style={{
        position: "fixed", top: 0, left: 0, right: 0, height: 48, zIndex: 100,
        background: "#fff", borderBottom: "1px solid #E5E1D8",
        display: "flex", alignItems: "center", padding: "0 16px", gap: 4,
      }}>
        <button onClick={() => navigate("/")} style={{
          display: "flex", alignItems: "center", gap: 7, padding: "5px 10px",
          borderRadius: 7, border: "none", background: "transparent",
          cursor: "pointer", marginRight: 8, flexShrink: 0, fontFamily: "inherit",
        }}>
          <div style={{
            width: 26, height: 26, borderRadius: 6, background: "#D94F0A",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 10, fontWeight: 700, color: "white", fontFamily: "monospace",
          }}>TS</div>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#18160F" }}>Testsigma Intelligence</span>
        </button>

        <div style={{ width: 1, height: 20, background: "#E5E1D8", marginRight: 4 }} />

        {visibleGroups.map(group => (
          <NavGroup
            key={group.label}
            group={group}
            unlockedTiers={tiers}
            currentPath={currentPath}
            onNavigate={id => navigate("/" + id)}
            onNeedUnlock={() => {}}
          />
        ))}

        <div style={{ flex: 1 }} />

        {/* History — always visible, standalone */}
        <button
          onClick={() => navigate("/history")}
          style={{
            padding: "5px 11px", borderRadius: 7, border: "none",
            background: currentPath === "history" ? "rgba(217,79,10,0.1)" : "transparent",
            color: currentPath === "history" ? "#D94F0A" : "#9C978D",
            fontSize: 12, fontWeight: currentPath === "history" ? 700 : 500,
            cursor: "pointer", fontFamily: "inherit", transition: "all .12s",
            display: "flex", alignItems: "center", gap: 4,
          }}
          onMouseEnter={e => { if (currentPath !== "history") e.currentTarget.style.color = "#5A5650"; }}
          onMouseLeave={e => { if (currentPath !== "history") e.currentTarget.style.color = "#9C978D"; }}
        >
          🕐 History
        </button>

        {/* Help — always visible, direct link */}
        <button
          onClick={() => navigate("/docs")}
          style={{
            padding: "5px 11px", borderRadius: 7, border: "none",
            background: currentPath === "docs" ? "rgba(99,102,241,0.1)" : "transparent",
            color: currentPath === "docs" ? "#6366F1" : "#9C978D",
            fontSize: 12, fontWeight: currentPath === "docs" ? 700 : 500,
            cursor: "pointer", fontFamily: "inherit", transition: "all .12s",
            display: "flex", alignItems: "center", gap: 4,
          }}
          onMouseEnter={e => { if (currentPath !== "docs") e.currentTarget.style.color = "#5A5650"; }}
          onMouseLeave={e => { if (currentPath !== "docs") e.currentTarget.style.color = "#9C978D"; }}
        >
          📖 Help
        </button>

        <div style={{ width: 1, height: 20, background: "#E5E1D8", margin: "0 6px" }} />

        {displayName && (
          <span style={{ fontSize: 12, color: "#9C978D", marginRight: 8 }}>{displayName}</span>
        )}

        {isAdmin && (
          <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 20, background: "#F0FDF4", color: "#15803D", border: "1px solid #BBF7D0", marginRight: 8 }}>
            Admin
          </span>
        )}

        {user && (
          <button
            onClick={() => signOut(auth)}
            style={{
              padding: "5px 12px", borderRadius: 7, fontSize: 12, fontWeight: 600,
              border: "1px solid #E5E1D8", background: "#fff", color: "#9C978D",
              cursor: "pointer", fontFamily: "inherit", transition: "all .12s",
            }}
            onMouseEnter={e => { e.currentTarget.style.color = "#1A1916"; e.currentTarget.style.borderColor = "#C0BAB0"; }}
            onMouseLeave={e => { e.currentTarget.style.color = "#9C978D"; e.currentTarget.style.borderColor = "#E5E1D8"; }}
          >
            Sign out
          </button>
        )}
      </nav>
    </>
  );
}
