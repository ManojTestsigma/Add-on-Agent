export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { password, isAdmin } = req.body || {};
  if (!password) return res.status(400).json({ ok: false, error: "No password provided" });

  if (isAdmin) {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) return res.status(500).json({ error: "ADMIN_PASSWORD not configured" });
    return res.status(200).json({ ok: password === adminPassword });
  }

  const sitePassword = process.env.SITE_PASSWORD;
  if (!sitePassword) return res.status(500).json({ error: "SITE_PASSWORD not configured" });
  const ok = password === sitePassword;
  return res.status(ok ? 200 : 401).json({ ok });
}
