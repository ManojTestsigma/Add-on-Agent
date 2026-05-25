import { useState } from "react";
import { getUserName } from "../../auth";

const PLATFORMS = ["All", "web", "mobile", "mobile web", "salesforce", "windows advanced", "data generator"];

const DUMMY_DATA = [
  { id: 1, name: "Login Flow Tests",        platform: "web",              testCases: 42, status: "Passing", lastRun: "2026-05-05" },
  { id: 2, name: "Checkout Journey",         platform: "mobile",           testCases: 18, status: "Failing", lastRun: "2026-05-04" },
  { id: 3, name: "Responsive UI Suite",      platform: "mobile web",       testCases: 31, status: "Passing", lastRun: "2026-05-06" },
  { id: 4, name: "CRM Sync Validation",      platform: "salesforce",       testCases: 9,  status: "Partial", lastRun: "2026-05-03" },
  { id: 5, name: "Desktop Regression Pack",  platform: "windows advanced", testCases: 57, status: "Passing", lastRun: "2026-05-06" },
];

const STATUS_STYLE = {
  Passing: { background: "#F0FDF4", color: "#059669", border: "1px solid #BBF7D0" },
  Failing: { background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" },
  Partial: { background: "#FFFBEB", color: "#D97706", border: "1px solid #FDE68A" },
};

export default function CoverageExplorer() {
  const userName = getUserName();
  const [search,   setSearch]   = useState("");
  const [platform, setPlatform] = useState("All");

  const filtered = DUMMY_DATA.filter(row => {
    const matchesPlatform = platform === "All" || row.platform === platform;
    const matchesSearch   = row.name.toLowerCase().includes(search.toLowerCase()) ||
                            row.platform.toLowerCase().includes(search.toLowerCase());
    return matchesPlatform && matchesSearch;
  });

  function logSearch(query) {
    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tab: "CoverageExplorer",
        row: { Timestamp: new Date().toISOString(), User: userName || "Unknown", Input: query },
      }),
    }).catch(() => {});
  }

  return (
    <div style={{ minHeight: "100vh", background: "#F4F2EE", fontFamily: "inherit", padding: "48px 24px" }}>
      <div style={{ maxWidth: 860, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", color: "#D94F0A", marginBottom: 6 }}>
            Test Automation
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: "#18160F", margin: "0 0 6px", letterSpacing: "-0.5px" }}>
            Coverage Explorer
          </h1>
          <p style={{ fontSize: 14, color: "#5A5650", margin: 0 }}>
            Browse and filter test suites by platform.
          </p>
        </div>

        {/* Controls */}
        <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
          <input
            type="text"
            placeholder="Search test suites…"
            value={search}
            onChange={e => { setSearch(e.target.value); logSearch(e.target.value); }}
            style={{
              flex: 1, minWidth: 200,
              background: "#FAFAF8", border: "1px solid #E5E1D8", borderRadius: 8,
              padding: "10px 14px", fontFamily: "inherit", fontSize: 14,
              color: "#18160F", outline: "none", boxSizing: "border-box",
            }}
          />
          <select
            value={platform}
            onChange={e => { setPlatform(e.target.value); logSearch(e.target.value); }}
            style={{
              background: "#FAFAF8", border: "1px solid #E5E1D8", borderRadius: 8,
              padding: "10px 14px", fontFamily: "inherit", fontSize: 14,
              color: "#18160F", outline: "none", cursor: "pointer",
              minWidth: 180,
            }}
          >
            {PLATFORMS.map(p => (
              <option key={p} value={p}>{p === "All" ? "All platforms" : p}</option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div style={{ background: "#fff", border: "1px solid #E5E1D8", borderRadius: 10, overflow: "hidden" }}>

          {/* Table header */}
          <div style={{
            display: "grid", gridTemplateColumns: "2fr 1.4fr 0.8fr 0.9fr 1fr",
            padding: "11px 18px", background: "#F4F2EE",
            borderBottom: "1px solid #E5E1D8",
          }}>
            {["Suite Name", "Platform", "Test Cases", "Status", "Last Run"].map(h => (
              <div key={h} style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "#9C978D" }}>
                {h}
              </div>
            ))}
          </div>

          {/* Rows */}
          {filtered.length === 0 ? (
            <div style={{ padding: "40px 18px", textAlign: "center", color: "#9C978D", fontSize: 14 }}>
              No results match your search.
            </div>
          ) : (
            filtered.map((row, i) => (
              <div
                key={row.id}
                style={{
                  display: "grid", gridTemplateColumns: "2fr 1.4fr 0.8fr 0.9fr 1fr",
                  padding: "14px 18px", alignItems: "center",
                  borderBottom: i < filtered.length - 1 ? "1px solid #F0EDE8" : "none",
                  transition: "background .1s",
                }}
                onMouseEnter={e => e.currentTarget.style.background = "#FAFAF8"}
                onMouseLeave={e => e.currentTarget.style.background = "transparent"}
              >
                <div style={{ fontSize: 14, fontWeight: 600, color: "#18160F" }}>{row.name}</div>
                <div style={{ fontSize: 13, color: "#5A5650" }}>{row.platform}</div>
                <div style={{ fontSize: 13, color: "#5A5650" }}>{row.testCases}</div>
                <div>
                  <span style={{
                    fontSize: 12, fontWeight: 600, borderRadius: 20,
                    padding: "3px 10px", ...STATUS_STYLE[row.status],
                  }}>
                    {row.status}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: "#9C978D" }}>{row.lastRun}</div>
              </div>
            ))
          )}
        </div>

        {/* Row count */}
        <div style={{ marginTop: 10, fontSize: 12, color: "#9C978D" }}>
          Showing {filtered.length} of {DUMMY_DATA.length} suites
        </div>

      </div>
    </div>
  );
}
