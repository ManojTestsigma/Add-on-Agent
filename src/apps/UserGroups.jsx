import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { auth } from "../firebase";
import { setSpoofSession } from "../auth";

const TIER_OPTIONS = ["super_admin", "sales", "marketing", "csm", "admin", "spear", "manager", "ceo_office", "support"];

const TIER_COLORS = {
  sales:       { bg: "#FFF7ED", color: "#D94F0A", border: "#FECDB5" },
  marketing:   { bg: "#F5F3FF", color: "#7C3AED", border: "#DDD6FE" },
  csm:         { bg: "#F0FDF4", color: "#059669", border: "#BBF7D0" },
  admin:       { bg: "#F5F3FF", color: "#7C3AED", border: "#DDD6FE" },
  spear:       { bg: "#EFF6FF", color: "#2563EB", border: "#BFDBFE" },
  manager:     { bg: "#ECFEFF", color: "#0891B2", border: "#A5F3FC" },
  ceo_office:  { bg: "#FFFBEB", color: "#B45309", border: "#FDE68A" },
  super_admin: { bg: "#FEF2F2", color: "#DC2626", border: "#FECACA" },
  support:     { bg: "#F0F9FF", color: "#0284C7", border: "#BAE6FD" },
};

export default function UserGroups() {
  const navigate = useNavigate();
  const [groups,   setGroups]   = useState({});
  const [loading,  setLoading]  = useState(true);
  const [email,    setEmail]    = useState("");
  const [tiers,    setTiers]    = useState([]);
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState("");
  const [success,  setSuccess]  = useState("");
  const [tab,      setTab]      = useState("single"); // "single" | "bulk"
  const [bulkText, setBulkText] = useState("");
  const [bulkTier, setBulkTier] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkResult, setBulkResult] = useState(null); // { added, skipped }

  const internalHeaders = {
    "Content-Type": "application/json",
    "x-internal-token": process.env.REACT_APP_INTERNAL_API_TOKEN || "",
  };

  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/user-groups", { headers: internalHeaders });
      const d = await r.json();
      setGroups(d.groups || {});
    } catch { setError("Failed to load users."); }
    setLoading(false);
  }

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleAdd(e) {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    if (!em.endsWith("@testsigma.com") && !em.endsWith("@speargrowth.com")) { setError("Only @testsigma.com or @speargrowth.com emails."); return; }
    if (!tiers.length) { setError("Select at least one tier."); return; }
    setSaving(true); setError(""); setSuccess("");
    try {
      const r = await fetch("/api/user-groups", {
        method: "POST",
        headers: internalHeaders,
        body: JSON.stringify({ email: em, tiers, callerEmail: auth.currentUser?.email }),
      });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setGroups(d.groups);
      setEmail(""); setTiers([]);
      setSuccess(`${em} added.`);
    } catch (e) { setError(e.message); }
    setSaving(false);
  }

  async function handleRemove(em) {
    if (!window.confirm(`Remove ${em}?`)) return;
    try {
      const r = await fetch("/api/user-groups", {
        method: "DELETE",
        headers: internalHeaders,
        body: JSON.stringify({ email: em, callerEmail: auth.currentUser?.email }),
      });
      const d = await r.json();
      setGroups(d.groups);
    } catch { setError("Failed to remove user."); }
  }

  const toggleTier = (t) => setTiers(prev =>
    prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]
  );

  async function handleBulkAdd() {
    if (!bulkTier) { setError("Pick a tier first."); return; }
    const allowedDomains = ["@testsigma.com", "@speargrowth.com"];
    const lines = bulkText.split(/[\n,]+/).map(l => l.trim().toLowerCase()).filter(Boolean);
    const valid   = lines.filter(e => allowedDomains.some(d => e.endsWith(d)));
    const skipped = lines.filter(e => !allowedDomains.some(d => e.endsWith(d)));
    if (!valid.length) { setError("No valid @testsigma.com or @speargrowth.com emails found."); return; }

    setBulkSaving(true); setError(""); setBulkResult(null);
    try {
      // Send all emails in ONE request — single blob read/write, no race condition
      const r = await fetch("/api/user-groups", {
        method: "POST",
        headers: internalHeaders,
        body: JSON.stringify({ emails: valid, tiers: [bulkTier], callerEmail: auth.currentUser?.email }),
      });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setGroups(d.groups);
      setBulkResult({ added: d.added, skipped: skipped.length });
      setBulkText("");
    } catch (e) {
      setError(e.message);
    }
    setBulkSaving(false);
  }

  const entries = Object.entries(groups).sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <div style={{ minHeight: "100vh", background: "#F5F2EE", fontFamily: "Inter, sans-serif", padding: "36px 32px" }}>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>

        <h1 style={{ fontSize: 24, fontWeight: 800, color: "#1A1916", marginBottom: 6 }}>👥 User Access</h1>
        <p style={{ fontSize: 13, color: "#9C978D", marginBottom: 28 }}>
          Manage who can access which apps. Changes take effect on next sign-in.
        </p>

        {/* Add user — tabbed */}
        <div style={{ background: "#fff", border: "1px solid #E5E1D8", borderRadius: 14, marginBottom: 24, overflow: "hidden" }}>

          {/* Tab bar */}
          <div style={{ display: "flex", borderBottom: "1px solid #E5E1D8" }}>
            {[["single", "Add user"], ["bulk", "Bulk add"]].map(([key, label]) => (
              <button key={key} onClick={() => { setTab(key); setError(""); setSuccess(""); setBulkResult(null); }} style={{
                padding: "13px 22px", fontSize: 13, fontWeight: tab === key ? 700 : 500,
                color: tab === key ? "#D94F0A" : "#9C978D",
                background: "none", border: "none", cursor: "pointer", fontFamily: "inherit",
                borderBottom: tab === key ? "2px solid #D94F0A" : "2px solid transparent",
                transition: "all .15s", marginBottom: -1,
              }}>{label}</button>
            ))}
          </div>

          <div style={{ padding: "24px" }}>
            {/* ── Single user ── */}
            {tab === "single" && (() => {
              const existingTiers = groups[email.trim().toLowerCase()];
              const isExisting = Array.isArray(existingTiers);
              return (
              <form onSubmit={handleAdd} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <input
                  type="email"
                  placeholder="name@testsigma.com or @speargrowth.com"
                  value={email}
                  onChange={e => {
                    const next = e.target.value;
                    setEmail(next);
                    setError("");
                    // Pre-fill existing tiers so admins MERGE rather than overwrite.
                    // Without this, re-saving a user with a different tier wipes their previous access.
                    const found = groups[next.trim().toLowerCase()];
                    if (Array.isArray(found)) setTiers(found);
                    else setTiers([]);
                  }}
                  style={{ padding: "10px 13px", border: "1.5px solid #E5E1D8", borderRadius: 8, fontSize: 14, fontFamily: "inherit", outline: "none", color: "#1A1916" }}
                />
                {isExisting && (
                  <div style={{ fontSize: 12, color: "#B45309", background: "#FFFBEB", border: "1px solid #FDE68A", padding: "8px 12px", borderRadius: 8 }}>
                    Editing existing user — current tiers loaded. Saving will replace them with whatever is selected below.
                  </div>
                )}
                <div style={{ display: "flex", gap: 8 }}>
                  {TIER_OPTIONS.map(t => {
                    const tc = TIER_COLORS[t];
                    const on = tiers.includes(t);
                    return (
                      <button key={t} type="button" onClick={() => toggleTier(t)} style={{
                        padding: "6px 14px", borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: "pointer",
                        border: `1.5px solid ${on ? tc.border : "#E5E1D8"}`,
                        background: on ? tc.bg : "transparent",
                        color: on ? tc.color : "#9C978D",
                        transition: "all .15s", fontFamily: "inherit",
                      }}>{t}</button>
                    );
                  })}
                </div>
                {error   && <div style={{ fontSize: 12, color: "#DC2626" }}>{error}</div>}
                {success && <div style={{ fontSize: 12, color: "#059669" }}>{success}</div>}
                <button type="submit" disabled={saving} style={{
                  alignSelf: "flex-start", padding: "9px 20px", borderRadius: 8, border: "none",
                  background: "#D94F0A", color: "#fff", fontSize: 13, fontWeight: 700,
                  cursor: saving ? "not-allowed" : "pointer", opacity: saving ? .6 : 1, fontFamily: "inherit",
                }}>
                  {saving ? "Saving…" : isExisting ? "Update →" : "Add →"}
                </button>
              </form>
              );
            })()}

            {/* ── Bulk add ── */}
            {tab === "bulk" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ fontSize: 12, color: "#9C978D" }}>
                  Paste emails one per line (or comma-separated). All will get the same tier.
                </div>
                <textarea
                  value={bulkText}
                  onChange={e => { setBulkText(e.target.value); setError(""); setBulkResult(null); }}
                  placeholder={`john@testsigma.com\nsarah@testsigma.com\nmike@testsigma.com`}
                  rows={6}
                  style={{
                    padding: "10px 13px", border: "1.5px solid #E5E1D8", borderRadius: 8,
                    fontSize: 13, fontFamily: "inherit", outline: "none", color: "#1A1916",
                    lineHeight: 1.7, resize: "vertical",
                  }}
                />

                {/* Tier picker — single select for bulk */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#9C978D", marginBottom: 8, textTransform: "uppercase", letterSpacing: ".5px" }}>Assign tier</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {TIER_OPTIONS.map(t => {
                      const tc = TIER_COLORS[t];
                      const on = bulkTier === t;
                      return (
                        <button key={t} type="button" onClick={() => { setBulkTier(t); setError(""); }} style={{
                          padding: "6px 14px", borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: "pointer",
                          border: `1.5px solid ${on ? tc.border : "#E5E1D8"}`,
                          background: on ? tc.bg : "transparent",
                          color: on ? tc.color : "#9C978D",
                          transition: "all .15s", fontFamily: "inherit",
                        }}>{t}</button>
                      );
                    })}
                  </div>
                </div>

                {error && <div style={{ fontSize: 12, color: "#DC2626" }}>{error}</div>}

                {bulkResult && (
                  <div style={{
                    fontSize: 12, padding: "10px 14px", borderRadius: 8,
                    background: bulkResult.added > 0 ? "#F0FDF4" : "#FEF2F2",
                    border: `1px solid ${bulkResult.added > 0 ? "#BBF7D0" : "#FECACA"}`,
                    color: bulkResult.added > 0 ? "#059669" : "#DC2626",
                  }}>
                    {bulkResult.added > 0 && `✓ ${bulkResult.added} user${bulkResult.added !== 1 ? "s" : ""} added as ${bulkTier}.`}
                    {bulkResult.skipped > 0 && ` ${bulkResult.skipped} skipped (invalid domain).`}
                  </div>
                )}

                <button
                  onClick={handleBulkAdd}
                  disabled={bulkSaving || !bulkText.trim() || !bulkTier}
                  style={{
                    alignSelf: "flex-start", padding: "9px 20px", borderRadius: 8, border: "none",
                    background: bulkSaving || !bulkText.trim() || !bulkTier ? "#E5E1D8" : "#D94F0A",
                    color: bulkSaving || !bulkText.trim() || !bulkTier ? "#9C978D" : "#fff",
                    fontSize: 13, fontWeight: 700,
                    cursor: bulkSaving || !bulkText.trim() || !bulkTier ? "not-allowed" : "pointer",
                    fontFamily: "inherit", transition: "all .15s",
                  }}
                >
                  {bulkSaving ? "Adding…" : `Add all →`}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* User list */}
        <div style={{ background: "#fff", border: "1px solid #E5E1D8", borderRadius: 14, overflow: "hidden" }}>
          <div style={{ padding: "16px 24px", borderBottom: "1px solid #F5F2EE", fontSize: 11, fontWeight: 800, color: "#9C978D", letterSpacing: ".5px", textTransform: "uppercase" }}>
            {entries.length} user{entries.length !== 1 ? "s" : ""}
          </div>
          {loading ? (
            <div style={{ padding: 32, textAlign: "center", color: "#9C978D", fontSize: 13 }}>Loading…</div>
          ) : entries.length === 0 ? (
            <div style={{ padding: 32, textAlign: "center", color: "#9C978D", fontSize: 13 }}>No users yet. Add one above.</div>
          ) : (
            entries.map(([em, userTiers]) => (
              <div key={em} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 24px", borderBottom: "1px solid #F5F2EE" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "#1A1916" }}>{em}</div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  {(userTiers || []).map(t => {
                    const tc = TIER_COLORS[t] || TIER_COLORS.sales;
                    return (
                      <span key={t} style={{ padding: "2px 9px", borderRadius: 20, fontSize: 11, fontWeight: 700, background: tc.bg, color: tc.color, border: `1px solid ${tc.border}` }}>
                        {t}
                      </span>
                    );
                  })}
                </div>
                <button
                  onClick={() => {
                    setSpoofSession(em, userTiers || []);
                    navigate("/");
                    window.location.reload();
                  }}
                  title={`Spoof as ${em}`}
                  style={{
                    padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                    border: "1px solid #E5E1D8", background: "#F9F7F4", color: "#9C978D",
                    cursor: "pointer", fontFamily: "inherit", transition: "all .15s",
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = "#FBBF24"; e.currentTarget.style.color = "#92400E"; e.currentTarget.style.background = "#FFFBEB"; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = "#E5E1D8"; e.currentTarget.style.color = "#9C978D"; e.currentTarget.style.background = "#F9F7F4"; }}
                >
                  👁 Spoof
                </button>
                <button onClick={() => handleRemove(em)} style={{
                  background: "none", border: "none", cursor: "pointer", color: "#9C978D",
                  fontSize: 16, padding: "2px 6px", borderRadius: 6, transition: "color .15s",
                }} onMouseEnter={e => e.currentTarget.style.color = "#DC2626"}
                   onMouseLeave={e => e.currentTarget.style.color = "#9C978D"}>
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
