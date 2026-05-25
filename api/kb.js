// api/kb.js — Shared KB fetch helper
// Fetches claude-core.md + claude-intel.md from Vercel Blob
// Caches for 5 minutes in module-level cache
// Exported: getKB(), getCoreKB(), getIntelKB()

import { list } from '@vercel/blob';

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes in ms

let cache = { core: null, intel: null, ts: 0 };

async function fetchBlob(key) {
  const token = process.env.BCBLOB_READ_WRITE_TOKEN;
  if (!token) return '';

  try {
    const { blobs } = await list({ prefix: key, token });
    const match = blobs.find(b => b.pathname === key);
    if (!match) return '';

    const r = await fetch(match.url);
    if (!r.ok) return '';
    return await r.text();
  } catch {
    return '';
  }
}

async function refreshCache() {
  const [core, intel] = await Promise.all([
    fetchBlob('kb/claude-core.md'),
    fetchBlob('kb/claude-intel.md'),
  ]);
  cache = { core, intel, ts: Date.now() };
}

function isFresh() {
  return Date.now() - cache.ts < CACHE_TTL;
}

export async function getCoreKB() {
  if (!isFresh()) await refreshCache();
  return cache.core || '';
}

export async function getIntelKB() {
  if (!isFresh()) await refreshCache();
  return cache.intel || '';
}

export async function getKB() {
  if (!isFresh()) await refreshCache();
  const parts = [cache.core, cache.intel].filter(Boolean);
  return parts.join('\n\n');
}
