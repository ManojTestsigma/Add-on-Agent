// api/feedback.js
// Receives field feedback from reps, emails PMM, and appends to knowledge-base.md via GitHub API

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { competitor, sdrName, ts, missingPoints, customerWins, uncoveredObjs, generalNotes } = req.body || {};
  if (!competitor) return res.status(400).json({ error: "Missing competitor" });

  const results = { email: false, github: false };

  // ── 1. EMAIL via Resend ────────────────────────────────────────────────────
  const RESEND_KEY   = process.env.RESEND_API_KEY;
  const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL || "narain@testsigma.com";

  if (RESEND_KEY) {
    try {
      const fields = [
        missingPoints && `**Missing competitive points:**\n${missingPoints}`,
        customerWins  && `**Customer win to add:**\n${customerWins}`,
        uncoveredObjs && `**Uncovered objection:**\n${uncoveredObjs}`,
        generalNotes  && `**General notes:**\n${generalNotes}`,
      ].filter(Boolean).join("\n\n");

      const emailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Testsigma Intel <feedback@testsigma.com>",
          to: [NOTIFY_EMAIL],
          subject: `[Field Intel] ${sdrName || "A rep"} added intel on ${competitor}`,
          text: `New field feedback submitted via Testsigma Intelligence\n\nCompetitor: ${competitor}\nSubmitted by: ${sdrName || "Unknown"}\nTime: ${new Date(ts).toLocaleString("en-GB")}\n\n${fields}\n\n---\nReview and add to KB at: https://github.com/narain-testsigma/sdr-navigator/blob/main/knowledge-base.md`,
        }),
      });
      results.email = emailRes.ok;
    } catch (e) {
      console.error("Email error:", e);
    }
  }

  // ── 2. APPEND TO GITHUB KB ─────────────────────────────────────────────────
  const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
  const GITHUB_REPO  = process.env.GITHUB_REPO || "narain-testsigma/sdr-navigator";
  const KB_PATH      = "knowledge-base.md";

  if (GITHUB_TOKEN) {
    try {
      // Get current file + SHA
      const fileRes = await fetch(
        `https://api.github.com/repos/${GITHUB_REPO}/contents/${KB_PATH}`,
        { headers: { "Authorization": `Bearer ${GITHUB_TOKEN}`, "Accept": "application/vnd.github.v3+json" } }
      );
      const fileData = await fileRes.json();
      const currentContent = Buffer.from(fileData.content, "base64").toString("utf8");
      const sha = fileData.sha;

      // Build the appended section
      const dateStr = new Date(ts).toLocaleDateString("en-GB", { day:"numeric", month:"short", year:"numeric" });
      const fields = [
        missingPoints && `- **Missing points:** ${missingPoints}`,
        customerWins  && `- **Customer win:** ${customerWins}`,
        uncoveredObjs && `- **Objection gap:** ${uncoveredObjs}`,
        generalNotes  && `- **Notes:** ${generalNotes}`,
      ].filter(Boolean).join("\n");

      const appendBlock = `

---
## Field Submission — ${competitor} (${dateStr})
Submitted by: ${sdrName || "Unknown"}

${fields}
`;

      // Check if a Field Submissions section already exists
      let newContent;
      if (currentContent.includes("## Field Submission")) {
        // Append before end of file
        newContent = currentContent.trimEnd() + "\n" + appendBlock;
      } else {
        newContent = currentContent.trimEnd() + "\n\n---\n# FIELD SUBMISSIONS\n" + appendBlock;
      }

      // Push update
      const updateRes = await fetch(
        `https://api.github.com/repos/${GITHUB_REPO}/contents/${KB_PATH}`,
        {
          method: "PUT",
          headers: { "Authorization": `Bearer ${GITHUB_TOKEN}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `Field intel: ${sdrName || "Rep"} added notes on ${competitor}`,
            content: Buffer.from(newContent).toString("base64"),
            sha,
          }),
        }
      );
      results.github = updateRes.ok;
    } catch (e) {
      console.error("GitHub error:", e);
    }
  }

  return res.status(200).json({ ok: true, ...results });
}
