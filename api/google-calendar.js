// api/google-calendar.js — Google Calendar API proxy (service account + domain-wide delegation)
//
// GET  ?action=calendars&email=...                                               → list all calendars
// GET  ?action=list&email=...&calendarId=primary&maxResults=20&timeMin=&timeMax= → list events
// GET  ?action=get&email=...&calendarId=primary&eventId=...                      → get event
// POST { action:"create", email, calendarId, summary, start, end, description, attendees, location }
// POST { action:"delete", email, calendarId, eventId }
//
// email = address to act as. Defaults to GOOGLE_CALENDAR_IMPERSONATE_EMAIL (falls back to GMAIL_IMPERSONATE_EMAIL).
// calendarId defaults to "primary". start/end can be ISO strings or { dateTime, timeZone } objects.
// attendees can be an array of emails (strings) or { email } objects.

import { getGoogleAccessToken } from "./google-auth.js";

const SCOPE = "https://www.googleapis.com/auth/calendar";
const BASE  = "https://www.googleapis.com/calendar/v3";

export default async function handler(req, res) {
  const saKey        = process.env.GMAIL_SERVICE_ACCOUNT_KEY;
  const defaultEmail = process.env.GOOGLE_CALENDAR_IMPERSONATE_EMAIL || process.env.GMAIL_IMPERSONATE_EMAIL;

  if (!saKey) {
    return res.status(500).json({ error: "Google Calendar not configured. Set GMAIL_SERVICE_ACCOUNT_KEY." });
  }

  try {
    if (req.method === "GET") {
      const { action = "list", email, calendarId = "primary", eventId, maxResults = "20", timeMin, timeMax, pageToken, q } = req.query;
      const userEmail = email || defaultEmail;
      if (!userEmail) return res.status(400).json({ error: "email required (or set GOOGLE_CALENDAR_IMPERSONATE_EMAIL)" });

      const token = await getGoogleAccessToken(saKey, SCOPE, userEmail);
      const auth  = { Authorization: `Bearer ${token}` };

      if (action === "calendars") {
        const r = await fetch(`${BASE}/users/me/calendarList`, { headers: auth });
        return res.json(await r.json());
      }

      if (action === "list") {
        const cal = encodeURIComponent(calendarId);
        let url   = `${BASE}/calendars/${cal}/events?maxResults=${maxResults}&singleEvents=true&orderBy=startTime`;
        if (timeMin)   url += `&timeMin=${encodeURIComponent(timeMin)}`;
        if (timeMax)   url += `&timeMax=${encodeURIComponent(timeMax)}`;
        if (pageToken) url += `&pageToken=${encodeURIComponent(pageToken)}`;
        if (q)         url += `&q=${encodeURIComponent(q)}`;
        const r = await fetch(url, { headers: auth });
        return res.json(await r.json());
      }

      if (action === "get") {
        if (!eventId) return res.status(400).json({ error: "eventId required" });
        const cal = encodeURIComponent(calendarId);
        const r   = await fetch(`${BASE}/calendars/${cal}/events/${eventId}`, { headers: auth });
        return res.json(await r.json());
      }

      return res.status(400).json({ error: "Unknown action. Use: calendars, list, get" });
    }

    if (req.method === "POST") {
      const { action = "create", email, calendarId = "primary", eventId, summary, description, start, end, attendees, location } = req.body || {};
      const userEmail = email || defaultEmail;
      if (!userEmail) return res.status(400).json({ error: "email required" });

      const token   = await getGoogleAccessToken(saKey, SCOPE, userEmail);
      const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
      const cal     = encodeURIComponent(calendarId);

      if (action === "create") {
        if (!summary || !start || !end) return res.status(400).json({ error: "summary, start, end required" });
        const attendeeList = attendees
          ? (Array.isArray(attendees) ? attendees : [attendees]).map((a) => (typeof a === "string" ? { email: a } : a))
          : undefined;
        const event = {
          summary,
          description,
          location,
          start: typeof start === "string" ? { dateTime: start, timeZone: "UTC" } : start,
          end:   typeof end   === "string" ? { dateTime: end,   timeZone: "UTC" } : end,
          attendees: attendeeList,
        };
        const r = await fetch(`${BASE}/calendars/${cal}/events`, {
          method: "POST",
          headers,
          body:   JSON.stringify(event),
        });
        return res.json(await r.json());
      }

      if (action === "delete") {
        if (!eventId) return res.status(400).json({ error: "eventId required" });
        const r = await fetch(`${BASE}/calendars/${cal}/events/${eventId}`, { method: "DELETE", headers });
        return res.status(r.ok ? 200 : r.status).json({ deleted: r.ok });
      }

      return res.status(400).json({ error: "Unknown action. Use: create, delete" });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
