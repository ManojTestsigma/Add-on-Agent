// netlify/functions/api-router.js
// Receives every /api/* request (via netlify.toml redirect) and delegates to
// the matching Vercel-style handler, converting Netlify's event → req/res.

import account360Handler     from "../../api/account-360.js";
import amaHandler            from "../../api/ama.js";
import analyticsHandler      from "../../api/analytics.js";
import apolloHandler         from "../../api/apollo.js";
import attiveDataHandler     from "../../api/attive-data.js";
import attivePdfHandler      from "../../api/attive-pdf.js";
import attivePollHandler     from "../../api/attive-poll.js";
import attiveSyncHandler     from "../../api/attive-sync.js";
import authHandler           from "../../api/auth.js";
import chargebeeHandler      from "../../api/chargebee.js";
import coachHandler          from "../../api/coach.js";
import contentReviewHandler  from "../../api/content-review.js";
import custifyHandler        from "../../api/custify.js";
import customerHealthHandler from "../../api/customer-health.js";
import demoPrepHandler       from "../../api/demo-prep.js";
import eventPrepHandler      from "../../api/event-prep.js";
import feedbackHandler       from "../../api/feedback.js";
import g2CompetitorHandler   from "../../api/g2-competitor.js";
import g2RatingsHandler      from "../../api/g2-ratings.js";
import g2Handler             from "../../api/g2.js";
import gammaHandler          from "../../api/gamma.js";
import geminiHandler         from "../../api/gemini.js";
import gmailHandler          from "../../api/gmail.js";
import googleCalendarHandler from "../../api/google-calendar.js";
import gongCallsHandler      from "../../api/gong-calls.js";
import gongScorecardsHandler from "../../api/gong-scorecards.js";
import gongHandler           from "../../api/gong.js";
import hallOfFameHandler     from "../../api/hall-of-fame.js";
import historyHandler        from "../../api/history.js";
import jiraHandler           from "../../api/jira.js";
import jobSignalsHandler     from "../../api/job-signals.js";
import kbAdminHandler        from "../../api/kb-admin.js";
import kbIntelHandler        from "../../api/kb-intel.js";
import lushaHandler          from "../../api/lusha.js";
import narrativePptxHandler  from "../../api/narrative-pptx.js";
import nlpSearchHandler      from "../../api/nlp-search.js";
import onboardingHandler     from "../../api/onboarding.js";
import openaiHandler         from "../../api/openai.js";
import salesforceHandler     from "../../api/salesforce.js";
import searchHandler         from "../../api/search.js";
import slackDigestHandler    from "../../api/slack-digest.js";
import slackHandler          from "../../api/slack.js";
import snowflakeHandler      from "../../api/snowflake.js";
import userGroupsHandler     from "../../api/user-groups.js";

// ── Endpoint → handler map ────────────────────────────────────────────────────
const HANDLERS = {
  "account-360":     account360Handler,
  "ama":             amaHandler,
  "analytics":       analyticsHandler,
  "apollo":          apolloHandler,
  "attive-data":     attiveDataHandler,
  "attive-pdf":      attivePdfHandler,
  "attive-poll":     attivePollHandler,
  "attive-sync":     attiveSyncHandler,
  "auth":            authHandler,
  "chargebee":       chargebeeHandler,
  "coach":           coachHandler,
  "content-review":  contentReviewHandler,
  "content_review":  contentReviewHandler,
  "custify":         custifyHandler,
  "customer-health": customerHealthHandler,
  "demo-prep":       demoPrepHandler,
  "event-prep":      eventPrepHandler,
  "feedback":        feedbackHandler,
  "g2-competitor":   g2CompetitorHandler,
  "g2-ratings":      g2RatingsHandler,
  "g2":              g2Handler,
  "gamma":           gammaHandler,
  "gemini":          geminiHandler,
  "gmail":           gmailHandler,
  "google-calendar": googleCalendarHandler,
  "gong-calls":      gongCallsHandler,
  "gong-scorecards": gongScorecardsHandler,
  "gong":            gongHandler,
  "hall-of-fame":    hallOfFameHandler,
  "history":         historyHandler,
  "jira":            jiraHandler,
  "job-signals":     jobSignalsHandler,
  "kb-admin":        kbAdminHandler,
  "kb-intel":        kbIntelHandler,
  "lusha":           lushaHandler,
  "narrative-pptx":  narrativePptxHandler,
  "nlp-search":      nlpSearchHandler,
  "onboarding":      onboardingHandler,
  "openai":          openaiHandler,
  "salesforce":      salesforceHandler,
  "search":          searchHandler,
  "slack-digest":    slackDigestHandler,
  "slack":           slackHandler,
  "snowflake":       snowflakeHandler,
  "user-groups":     userGroupsHandler,
};

// ── Vercel req/res → Netlify event/response adapter ──────────────────────────
async function runHandler(vercelHandler, event) {
  // Parse body (Netlify base64-encodes binary bodies)
  let body = {};
  if (event.body) {
    try {
      const raw = event.isBase64Encoded
        ? Buffer.from(event.body, "base64").toString("utf8")
        : event.body;
      body = JSON.parse(raw);
    } catch {
      body = {};
    }
  }

  const req = {
    method:  event.httpMethod,
    body,
    query:   event.queryStringParameters || {},
    headers: event.headers || {},
  };

  let statusCode    = 200;
  let responseBody  = "";
  const resHeaders  = { "Content-Type": "application/json" };

  const res = {
    status(code)      { statusCode = code; return res; },
    json(data)        { responseBody = JSON.stringify(data); return res; },
    setHeader(k, v)   { resHeaders[k] = v; return res; },
    write(chunk)      { responseBody += String(chunk); return res; },
    end()             { return res; },
  };

  try {
    await vercelHandler(req, res);
  } catch (err) {
    return {
      statusCode: 500,
      headers:    { "Content-Type": "application/json" },
      body:       JSON.stringify({ error: err.message || "Internal server error" }),
    };
  }

  return { statusCode, headers: resHeaders, body: responseBody };
}

// ── Main Netlify handler ──────────────────────────────────────────────────────
export const handler = async (event) => {
  // CORS preflight
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin":  "*",
        "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type,Authorization",
      },
      body: "",
    };
  }

  // Extract endpoint name: /api/claude → "claude", /api/slack-digest → "slack-digest"
  const endpoint = (event.path || "")
    .replace(/^\/api\//, "")
    .replace(/\/$/, "")
    .split("?")[0];

  const vercelHandler = HANDLERS[endpoint];

  if (!vercelHandler) {
    return {
      statusCode: 404,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: `No handler for /api/${endpoint}` }),
    };
  }

  return runHandler(vercelHandler, event);
};
