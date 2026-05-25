// api/nlp-search.js — NLP / addon search with dummy data (ESM)

// ── Dropdown type → application_type mapping ─────────────────────────────────
const TYPE_MAP = {
  "web":               "WEB_APPLICATION",
  "mobile":            "ANDROID_NATIVE",
  "mobile web":        "MOBILE_WEB",
  "salesforce":        "SALESFORCE",
  "windows advanced":  "WINDOWS_NATIVE",
  "data generator":    "DATA_GENERATOR",
};

// ── Dummy plugins ─────────────────────────────────────────────────────────────
const PLUGINS = [
  {
    id: 14,
    title: "PDF Actions",
    description: "Automate various PDF actions like reading text, clicking links, and filling form fields inside PDF documents embedded in the browser.",
    status: "PUBLISHED",
    rating: 3.8,
    staff_picked: true,
    has_web_nlps: true,
    has_salesforce_nlps: true,
    author_email: "pratheep@testsigma.com",
    latest_version_name: "1.0.10",
  },
  {
    id: 15,
    title: "Broken Link Finder",
    description: "Make sure your app has no broken links. Scans all anchor tags on the current page and reports any that return a non-200 HTTP status.",
    status: "PUBLISHED",
    rating: 4.4,
    staff_picked: true,
    has_web_nlps: true,
    has_salesforce_nlps: false,
    author_email: "pratheep@testsigma.com",
    latest_version_name: "1.0.10",
  },
  {
    id: 16,
    title: "Mobile Gestures",
    description: "Perform native mobile gestures — swipe, pinch, zoom, long press — on Android and iOS applications with a single NLP step.",
    status: "PUBLISHED",
    rating: 4.7,
    staff_picked: true,
    has_web_nlps: false,
    has_mobile_nlps: true,
    author_email: "sakthi@testsigma.com",
    latest_version_name: "2.1.3",
  },
  {
    id: 17,
    title: "Salesforce Object Actions",
    description: "Create, update, and delete Salesforce objects (Leads, Contacts, Opportunities) directly from your test steps without writing Apex code.",
    status: "PUBLISHED",
    rating: 4.1,
    staff_picked: false,
    has_web_nlps: false,
    has_salesforce_nlps: true,
    author_email: "vijay@testsigma.com",
    latest_version_name: "1.3.0",
  },
  {
    id: 18,
    title: "Random Data Generator",
    description: "Generate realistic test data on the fly — names, emails, phone numbers, addresses, credit cards — and store them in test data profiles.",
    status: "PUBLISHED",
    rating: 4.9,
    staff_picked: true,
    has_web_nlps: false,
    has_data_generator_nlps: true,
    author_email: "anand@testsigma.com",
    latest_version_name: "3.0.1",
  },
];

// ── Dummy NLPs ────────────────────────────────────────────────────────────────
const NLPS = [
  // PDF Actions (plugin 14) — WEB
  {
    id: 1, plugin_id: 14, application_type: "WEB_APPLICATION", deprecated: false,
    grammar: "Read text from PDF on page number test-data and store in variable",
    fully_qualified_name: "com.testsigma.addons.pdf.ReadText",
    step_action_type: "ACTION",
    description: "Reads all text content from the specified page of a PDF document.",
    parameters: [{ TEST_DATA: "test-data" }, { RUNTIME_VARIABLE: "variable" }],
  },
  {
    id: 2, plugin_id: 14, application_type: "WEB_APPLICATION", deprecated: false,
    grammar: "Verify PDF contains text test-data on any page",
    fully_qualified_name: "com.testsigma.addons.pdf.VerifyText",
    step_action_type: "VERIFY",
    description: "Asserts that the given text exists somewhere in the PDF.",
    parameters: [{ TEST_DATA: "test-data" }],
  },
  {
    id: 3, plugin_id: 14, application_type: "SALESFORCE", deprecated: false,
    grammar: "Fill PDF form field test-data with value test-data-2",
    fully_qualified_name: "com.testsigma.addons.pdf.FillField",
    step_action_type: "ACTION",
    description: "Fills a named form field inside a PDF with the provided value.",
    parameters: [{ TEST_DATA: "test-data" }, { TEST_DATA: "test-data-2" }],
  },

  // Broken Link Finder (plugin 15) — WEB
  {
    id: 4, plugin_id: 15, application_type: "WEB_APPLICATION", deprecated: false,
    grammar: "Find all broken links on the current page and store count in variable",
    fully_qualified_name: "com.testsigma.addons.brokenlinks.FindAll",
    step_action_type: "ACTION",
    description: "Checks all anchor tags on the page; stores the number of broken links.",
    parameters: [{ RUNTIME_VARIABLE: "variable" }],
  },
  {
    id: 5, plugin_id: 15, application_type: "WEB_APPLICATION", deprecated: false,
    grammar: "Verify page has no broken links",
    fully_qualified_name: "com.testsigma.addons.brokenlinks.VerifyNone",
    step_action_type: "VERIFY",
    description: "Fails the step if any link on the current page returns a non-200 status.",
    parameters: [],
  },

  // Mobile Gestures (plugin 16) — ANDROID
  {
    id: 6, plugin_id: 16, application_type: "ANDROID_NATIVE", deprecated: false,
    grammar: "Zoom on the element with using Multitouch actions",
    fully_qualified_name: "com.testsigma.addons.gestures.Zoom",
    step_action_type: "ACTION",
    description: "Performs a pinch-zoom-in gesture on the target element.",
    parameters: [{ ELEMENT: "element" }],
  },
  {
    id: 7, plugin_id: 16, application_type: "ANDROID_NATIVE", deprecated: false,
    grammar: "Do Pinch Zoom Out action on the element with percent percent(% between 0.00 to 1.00)",
    fully_qualified_name: "com.testsigma.addons.gestures.PinchOut",
    step_action_type: "ACTION",
    description: "Pinch-zooms out on the element by the specified percentage.",
    parameters: [{ ELEMENT: "element" }, { TEST_DATA: "percent" }],
  },
  {
    id: 8, plugin_id: 16, application_type: "ANDROID_NATIVE", deprecated: false,
    grammar: "Swipe on element from direction test-data",
    fully_qualified_name: "com.testsigma.addons.gestures.Swipe",
    step_action_type: "ACTION",
    description: "Swipes on the element in the given direction (UP, DOWN, LEFT, RIGHT).",
    parameters: [{ ELEMENT: "element" }, { TEST_DATA: "test-data" }],
  },

  // Salesforce Object Actions (plugin 17) — SALESFORCE
  {
    id: 9, plugin_id: 17, application_type: "SALESFORCE", deprecated: false,
    grammar: "Create Salesforce test-data record with fields test-data-2 and store Id in variable",
    fully_qualified_name: "com.testsigma.addons.sf.CreateRecord",
    step_action_type: "ACTION",
    description: "Creates a new Salesforce object record via the REST API.",
    parameters: [{ TEST_DATA: "test-data" }, { TEST_DATA: "test-data-2" }, { RUNTIME_VARIABLE: "variable" }],
  },
  {
    id: 10, plugin_id: 17, application_type: "SALESFORCE", deprecated: false,
    grammar: "Delete Salesforce test-data record with Id test-data-2",
    fully_qualified_name: "com.testsigma.addons.sf.DeleteRecord",
    step_action_type: "ACTION",
    description: "Deletes a Salesforce record by object type and Id.",
    parameters: [{ TEST_DATA: "test-data" }, { TEST_DATA: "test-data-2" }],
  },

  // Random Data Generator (plugin 18) — DATA_GENERATOR
  {
    id: 11, plugin_id: 18, application_type: "DATA_GENERATOR", deprecated: false,
    grammar: "Generate random email address and store in variable",
    fully_qualified_name: "com.testsigma.addons.datagen.Email",
    step_action_type: "ACTION",
    description: "Generates a unique random email address and saves it to a runtime variable.",
    parameters: [{ RUNTIME_VARIABLE: "variable" }],
  },
  {
    id: 12, plugin_id: 18, application_type: "DATA_GENERATOR", deprecated: false,
    grammar: "Generate random full name with locale test-data and store in variable",
    fully_qualified_name: "com.testsigma.addons.datagen.FullName",
    step_action_type: "ACTION",
    description: "Produces a localised random full name (e.g. en_US, ja_JP).",
    parameters: [{ TEST_DATA: "test-data" }, { RUNTIME_VARIABLE: "variable" }],
  },
  {
    id: 13, plugin_id: 18, application_type: "DATA_GENERATOR", deprecated: false,
    grammar: "Generate random phone number for country code test-data and store in variable",
    fully_qualified_name: "com.testsigma.addons.datagen.Phone",
    step_action_type: "ACTION",
    description: "Generates a valid random phone number for the given country code.",
    parameters: [{ TEST_DATA: "test-data" }, { RUNTIME_VARIABLE: "variable" }],
  },
];

// ── Handler ───────────────────────────────────────────────────────────────────
export default async function handler(req, res) {
  const params  = req.method === "GET" ? req.query : (req.body || {});
  const q       = (params.q || "").trim().toLowerCase();
  const typeKey = (params.type || "").trim().toLowerCase();
  const appType = TYPE_MAP[typeKey] || null;

  // Filter active NLPs by type
  let nlps = NLPS.filter(n => !n.deprecated);
  if (appType) nlps = nlps.filter(n => n.application_type === appType);

  // Collect plugin IDs that match via NLP grammar
  const pluginIdsFromNlps = new Set(
    q ? nlps.filter(n => n.grammar.toLowerCase().includes(q)).map(n => n.plugin_id)
      : nlps.map(n => n.plugin_id)
  );

  // Also match plugins by title / description
  const pluginIdsFromTitle = new Set(
    q ? PLUGINS
        .filter(p => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))
        .map(p => p.id)
      : PLUGINS.map(p => p.id)
  );

  const allIds = new Set([...pluginIdsFromNlps, ...pluginIdsFromTitle]);

  // Build results: plugin + its matching NLPs
  const results = [];
  for (const pid of allIds) {
    const plugin = PLUGINS.find(p => p.id === pid);
    if (!plugin) continue;

    let matchingNlps = NLPS.filter(n => n.plugin_id === pid && !n.deprecated);
    if (appType) matchingNlps = matchingNlps.filter(n => n.application_type === appType);
    if (q)       matchingNlps = matchingNlps.filter(n => n.grammar.toLowerCase().includes(q));

    results.push({ plugin, nlps: matchingNlps });
  }

  // Sort by plugin rating desc
  results.sort((a, b) => b.plugin.rating - a.plugin.rating);

  res.json({ results, total: results.length, query: q, type: typeKey });
}
