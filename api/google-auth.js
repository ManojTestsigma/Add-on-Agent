// api/google-auth.js — shared Google service account JWT helper
// Used by gmail.js and google-calendar.js. Not an HTTP handler.

import crypto from "crypto";

export async function getGoogleAccessToken(serviceAccountKey, scope, impersonateEmail) {
  const sa = JSON.parse(
    typeof serviceAccountKey === "string" ? serviceAccountKey : JSON.stringify(serviceAccountKey)
  );
  const privateKeyPem = sa.private_key.replace(/\\n/g, "\n");

  const now    = Math.floor(Date.now() / 1000);
  const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");

  const header  = b64url({ alg: "RS256", typ: "JWT" });
  const payload = b64url({
    iss:   sa.client_email,
    sub:   impersonateEmail,
    scope: Array.isArray(scope) ? scope.join(" ") : scope,
    aud:   "https://oauth2.googleapis.com/token",
    iat:   now,
    exp:   now + 3600,
  });

  const privateKey = crypto.createPrivateKey(privateKeyPem);
  const sig = crypto.sign("sha256", Buffer.from(`${header}.${payload}`), {
    key:     privateKey,
    padding: crypto.constants.RSA_PKCS1_PADDING,
  });

  const jwt = `${header}.${payload}.${sig.toString("base64url")}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method:  "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body:    new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion:  jwt,
    }).toString(),
  });

  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    throw new Error(`Google auth failed: ${tokenData.error_description || tokenData.error || "unknown"}`);
  }

  return tokenData.access_token;
}
