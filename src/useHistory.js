// src/useHistory.js — Shared hook for per-user history (localStorage + Blob sync)

import { useState, useEffect, useCallback } from "react";
import { getUserName } from "./auth";

function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unknown';
}

function makeId() {
  return Date.now() + '-' + Math.random().toString(16).slice(2, 6);
}

function mergeEntries(local, remote) {
  const map = new Map();
  for (const e of remote) map.set(e.id, e);
  for (const e of local) map.set(e.id, e); // local wins on conflict
  return [...map.values()].sort((a, b) => new Date(b.ts) - new Date(a.ts)).slice(0, 100);
}

function relativeTime(ts) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const LS_MAX = 50;

export function useHistory(appId) {
  const userName = getUserName();
  const slug = slugify(userName || "unknown");
  const lsKey = `ts_history_${appId}_${slug}`;
  const [entries, setEntries] = useState([]);
  const [synced, setSynced] = useState(false);

  // Load localStorage on mount
  useEffect(() => {
    try {
      const cached = localStorage.getItem(lsKey);
      if (cached) setEntries(JSON.parse(cached));
    } catch { /* ignore */ }
  }, [lsKey]);

  // Background Blob sync
  useEffect(() => {
    if (!userName) return;
    fetch(`/api/history?app=${encodeURIComponent(appId)}&user=${encodeURIComponent(userName)}`)
      .then(r => r.json())
      .then(data => {
        if (data.entries?.length) {
          setEntries(prev => {
            const merged = mergeEntries(prev, data.entries);
            try { localStorage.setItem(lsKey, JSON.stringify(merged.slice(0, LS_MAX))); } catch { /* ignore */ }
            return merged;
          });
        }
        setSynced(true);
      })
      .catch(() => setSynced(true));
  }, [appId, userName, lsKey]);

  const saveEntry = useCallback((input, output, label) => {
    const entry = {
      id: makeId(),
      ts: new Date().toISOString(),
      app: appId,
      input,
      output,
      label: (label || "").slice(0, 80),
    };

    setEntries(prev => {
      const updated = [entry, ...prev.filter(e => e.id !== entry.id)].slice(0, 100);
      try { localStorage.setItem(lsKey, JSON.stringify(updated.slice(0, LS_MAX))); } catch { /* ignore */ }
      return updated;
    });

    // Async Blob write
    fetch("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ app: appId, user: userName, entry }),
    }).catch(() => {});

    return entry;
  }, [appId, userName, lsKey]);

  const deleteEntry = useCallback((entryId) => {
    setEntries(prev => {
      const updated = prev.filter(e => e.id !== entryId);
      try { localStorage.setItem(lsKey, JSON.stringify(updated.slice(0, LS_MAX))); } catch { /* ignore */ }
      return updated;
    });

    fetch("/api/history", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ app: appId, user: userName, entryId }),
    }).catch(() => {});
  }, [appId, userName, lsKey]);

  return { entries, saveEntry, deleteEntry, synced, relativeTime };
}
