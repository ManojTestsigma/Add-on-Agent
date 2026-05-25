// src/auth.js — Firebase-based auth helpers

const NAME_KEY = "ts_display_name";

// Called once after sign-in to cache the name for analytics use
export function cacheUserName(user) {
  try {
    const name = user?.displayName || user?.email?.split("@")[0] || "";
    if (name) localStorage.setItem(NAME_KEY, name);
  } catch {}
}

// Used by apps for analytics logging — reads from cache, no Firebase import needed
export function getUserName() {
  try { return localStorage.getItem(NAME_KEY) || ""; } catch { return ""; }
}

// ─── Spoof helpers — lets admins impersonate a user to test tier visibility ───
const SPOOF_KEY = "ts_spoof";
export function getSpoofSession() {
  try { return JSON.parse(sessionStorage.getItem(SPOOF_KEY) || "null"); } catch { return null; }
}
export function setSpoofSession(email, tiers) {
  try { sessionStorage.setItem(SPOOF_KEY, JSON.stringify({ email, tiers })); } catch {}
}
export function clearSpoofSession() {
  try { sessionStorage.removeItem(SPOOF_KEY); } catch {}
}

// ─── Clear any legacy localStorage auth keys on load ─────────────
export function clearLegacyAuth() {
  try {
    ["ts_authed", "ts_auth", "ts_battlecard_auth", "ts-intel-auth",
     "ts_tiers", "ts_tier_sales", "ts_tier_csm", "ts_tier_admin",
     "ts_user_name"].forEach(k => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });
  } catch {}
}

// ─── Tier cache ─────────────────────────────────────────────────────
// Caches the result of fetchUserTiers in sessionStorage so repeat calls
// (e.g. Home + AppNav on the same page) don't hit the network twice,
// and page reloads are instant. Also de-dupes in-flight requests.
const TIER_CACHE_KEY = "ts_tier_cache_v1";
const _tierInflight = new Map(); // email → Promise<tiers[]>

export function getCachedTiers(email) {
  try {
    const raw = sessionStorage.getItem(TIER_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    return cached?.email === email ? cached.tiers : null;
  } catch { return null; }
}

function setCachedTiers(email, tiers) {
  try {
    sessionStorage.setItem(TIER_CACHE_KEY, JSON.stringify({ email, tiers }));
  } catch {}
}

// Fetch tiers for the signed-in user from the backend.
// Access is strictly controlled — only users in the user-groups list get in.
// No automatic access for any domain. If not in the list, returns [].
export async function fetchUserTiers(email) {
  // De-dupe concurrent calls for the same email
  if (_tierInflight.has(email)) return _tierInflight.get(email);

  const promise = (async () => {
    try {
      const r = await fetch(
        `/api/user-groups?email=${encodeURIComponent(email)}`,
        { headers: { "x-internal-token": process.env.REACT_APP_INTERNAL_API_TOKEN || "" } }
      );
      const d = await r.json();
      const assigned = d.tiers || [];
      let tiers;
      // super_admin gets EVERYTHING — including ceo_office, which admin does not auto-inherit.
      // Use this for accounts that need unrestricted access without juggling individual tier toggles.
      if (assigned.includes("super_admin"))     tiers = ["super_admin", "admin", "sales", "csm", "marketing", "manager", "ceo_office"];
      else if (assigned.includes("admin"))      tiers = ["admin", "sales", "csm", "marketing", "manager"];
      else if (assigned.includes("marketing"))  tiers = ["marketing", "sales"];
      else if (assigned.includes("manager") && assigned.includes("csm"))   tiers = ["sales", "csm", "manager"];
      else if (assigned.includes("manager") && assigned.includes("sales")) tiers = ["sales", "manager"];
      else if (assigned.includes("manager"))    tiers = ["manager"];
      else if (assigned.includes("csm"))        tiers = ["sales", "csm"];
      else if (assigned.includes("spear"))      tiers = ["spear"];
      else if (assigned.includes("sales"))      tiers = ["sales"];
      else if (assigned.includes("support"))    tiers = ["support"];
      else                                      tiers = []; // not in the list, no access

      // ceo_office is a restricted additive tier. Only users explicitly
      // assigned get it; admin does NOT inherit it. Used for sensitive apps
      // like The Feedback Loop handoff tool.
      if (assigned.includes("ceo_office") && !tiers.includes("ceo_office")) {
        tiers = [...tiers, "ceo_office"];
      }

      setCachedTiers(email, tiers);
      return tiers;
    } catch {
      return []; // API failure — deny rather than grant access
    } finally {
      _tierInflight.delete(email);
    }
  })();

  _tierInflight.set(email, promise);
  return promise;
}
