// api/snowflake.js — Snowflake SQL REST API v2 proxy (key-pair JWT auth)
// POST { query, warehouse?, database?, schema? } → Snowflake SQL API response
//
// SNOWFLAKE_PRIVATE_KEY: RSA private key in PKCS#8 PEM format.
//   Generate: openssl genrsa 2048 | openssl pkcs8 -topk8 -inform PEM -nocrypt -out rsa_key.p8
//   Register public key in Snowflake: ALTER USER <user> SET RSA_PUBLIC_KEY='<pub_key>';
//   In Netlify env var, replace actual newlines with \n (or paste as-is if the UI preserves newlines).
//
// SNOWFLAKE_ACCOUNT: account locator only (e.g. "xy12345"), not the org.account format.

import crypto from "crypto";

function buildJWT(account, username, pemKey) {
  const privateKey  = crypto.createPrivateKey(pemKey);
  const publicKey   = crypto.createPublicKey(privateKey);
  const pubDer      = publicKey.export({ type: "spki", format: "der" });
  const fingerprint = "SHA256:" + crypto.createHash("sha256").update(pubDer).digest("base64");

  const acc  = account.toUpperCase().split(".")[0];
  const user = username.toUpperCase();
  const now  = Math.floor(Date.now() / 1000);

  const b64url  = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const header  = b64url({ alg: "RS256", typ: "JWT" });
  const payload = b64url({
    iss: `${acc}.${user}.${fingerprint}`,
    sub: `${acc}.${user}`,
    iat: now,
    exp: now + 3600,
  });

  const sig = crypto.sign("sha256", Buffer.from(`${header}.${payload}`), {
    key:     privateKey,
    padding: crypto.constants.RSA_PKCS1_PADDING,
  });

  return `${header}.${payload}.${sig.toString("base64url")}`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const account    = process.env.SNOWFLAKE_ACCOUNT;
  const username   = process.env.SNOWFLAKE_USERNAME;
  const privateKey = process.env.SNOWFLAKE_PRIVATE_KEY;
  const warehouse  = process.env.SNOWFLAKE_WAREHOUSE;
  const database   = process.env.SNOWFLAKE_DATABASE;
  const schema     = "PUBLIC";

  if (!account || !username || !privateKey) {
    return res.status(500).json({ error: "Snowflake not configured. Set SNOWFLAKE_ACCOUNT, SNOWFLAKE_USERNAME, SNOWFLAKE_PRIVATE_KEY." });
  }

  const { query, warehouse: qWh, database: qDb, schema: qSc } = req.body || {};
  if (!query) return res.status(400).json({ error: "query required" });

  try {
    const pemKey = privateKey.replace(/\\n/g, "\n");
    const jwt    = buildJWT(account, username, pemKey);

    const body = {
      statement: query,
      timeout:   60,
      schema:    qSc || schema,
    };
    if (qWh || warehouse) body.warehouse = qWh || warehouse;
    if (qDb || database)  body.database  = qDb || database;

    const r = await fetch(`https://${account}.snowflakecomputing.com/api/v2/statements`, {
      method:  "POST",
      headers: {
        "Content-Type":  "application/json",
        Accept:          "application/json",
        Authorization:   `Bearer ${jwt}`,
        "X-Snowflake-Authorization-Token-Type": "KEYPAIR_JWT",
      },
      body: JSON.stringify(body),
    });

    return res.json(await r.json());
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
