// api/sf-test.js — Verifies Salesforce client credentials flow
// DELETE this file after confirming the connection works

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");

  const { SALESFORCE_CONSUMER_KEY, SALESFORCE_CONSUMER_SECRET, SALESFORCE_INSTANCE_URL } = process.env;

  if (!SALESFORCE_CONSUMER_KEY || !SALESFORCE_CONSUMER_SECRET || !SALESFORCE_INSTANCE_URL) {
    return res.status(500).json({
      ok: false,
      error: "Missing env vars",
      missing: [
        !SALESFORCE_CONSUMER_KEY    && "SALESFORCE_CONSUMER_KEY",
        !SALESFORCE_CONSUMER_SECRET && "SALESFORCE_CONSUMER_SECRET",
        !SALESFORCE_INSTANCE_URL    && "SALESFORCE_INSTANCE_URL",
      ].filter(Boolean),
    });
  }

  // Step 1: Get access token via client credentials flow
  let accessToken;
  try {
    const tokenRes = await fetch(`${SALESFORCE_INSTANCE_URL}/services/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type:    "client_credentials",
        client_id:     SALESFORCE_CONSUMER_KEY,
        client_secret: SALESFORCE_CONSUMER_SECRET,
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.status(401).json({ ok: false, error: "Auth failed", details: tokenData });
    }
    accessToken = tokenData.access_token;
  } catch (e) {
    return res.status(500).json({ ok: false, error: "Token request failed", details: e.message });
  }

  // Step 2: Hit a simple query to confirm API access
  try {
    const queryRes = await fetch(
      `${SALESFORCE_INSTANCE_URL}/services/data/v59.0/query?q=SELECT+Id,Name+FROM+Organization+LIMIT+1`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const queryData = await queryRes.json();
    return res.status(200).json({
      ok: true,
      message: "Salesforce connection successful",
      org: queryData.records?.[0] || queryData,
    });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "Query failed", details: e.message });
  }
}
