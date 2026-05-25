export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.CUSTIFY_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "CUSTIFY_API_KEY not configured" });
  }

  const baseUrl = process.env.CUSTIFY_API_URL || "https://us.api.custify.com";

  try {
    // Paginate through all companies (max 100 per page)
    let allCompanies = [];
    let page = 1;
    let hasMore = true;

    while (hasMore) {
      const response = await fetch(
        `${baseUrl}/company/all?itemsPerPage=100&page=${page}`,
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        const err = await response.text();
        return res.status(response.status).json({ error: err });
      }

      const data = await response.json();
      const companies = data.companies || data.data || data || [];

      if (!Array.isArray(companies) || companies.length === 0) {
        hasMore = false;
      } else {
        allCompanies = allCompanies.concat(companies);
        // If fewer than 100 returned, we've reached the last page
        if (companies.length < 100) hasMore = false;
        else page++;
      }
    }

    // Normalize each company to the shape Account Intel expects
    const normalized = allCompanies.map((c) => {
      const monthlyRevenue = c.monthly_revenue || 0;
      const arr = monthlyRevenue * 12;

      // Renewal date: check common custom attribute names
      const ca = c.custom_attributes || {};
      const renewalDate =
        ca["renewal_date__c"] ||
        ca.renewal_date ||
        ca.renewalDate ||
        ca.renewal ||
        ca.contract_end_date ||
        ca.contractEndDate ||
        null;

      // CSM: owners_csm is a user-type field, Custify enhances it with _name and _email
      const csm =
        c.owners_csm_name ||
        c.owners_csm ||
        ca.csm ||
        ca.csm_name ||
        null;

      // Extract domain from website
      let domain = c.website || "";
      if (domain) {
        domain = domain
          .replace(/^https?:\/\//, "")
          .replace(/^www\./, "")
          .split("/")[0]
          .trim();
      }

      return {
        custifyId: c.id || c._id || null,
        companyId: c.company_id || null,
        name: c.name || "Unknown",
        domain,
        website: c.website || "",
        industry: c.industry || "",
        plan: c.plan || "",
        size: c.size || null,
        arr,
        arrLabel: arr > 0
          ? arr >= 1000000
            ? "$" + (arr / 1000000).toFixed(1) + "M"
            : "$" + Math.round(arr / 1000) + "K"
          : "TBC",
        monthlyRevenue,
        renewalDate: renewalDate
          ? new Date(renewalDate).toISOString().split("T")[0]
          : "TBC",
        csm: csm || "Unassigned",
        churned: c.churned === true || c.churned === 1 || c.lifecycle_stage === "churned",
        lifecycleStage: c.lifecycle_stage || c.lifecycleStage || "",
        healthScore: c.metrics?.health_scores
          ? Object.values(c.metrics.health_scores)[0] || null
          : null,
        healthScores: c.metrics?.health_scores || {},
        customAttributes: ca,
        signedUpAt: c.signed_up_at || null,
      };
    });

    // Filter out churned accounts by default
    const active = normalized.filter((c) => !c.churned);

    return res.status(200).json({
      companies: active,
      total: active.length,
      raw: allCompanies.length,
    });
  } catch (err) {
    console.error("Custify proxy error:", err);
    return res.status(500).json({ error: err.message });
  }
}
