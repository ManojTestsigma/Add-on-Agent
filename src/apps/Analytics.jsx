import { useState, useEffect } from "react";

const CSS = `
  @keyframes spin { to { transform: rotate(360deg) } }
  .an-spin { width:16px; height:16px; border:2px solid #E5E1D8; border-top-color:#7C3AED; border-radius:50%; animation:spin .7s linear infinite; display:inline-block; }
  @keyframes fadeup { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:translateY(0) } }
  .an-fade { animation: fadeup .25s ease both; }
  .an-table { width:100%; border-collapse:collapse; }
  .an-th { padding:10px 14px; text-align:left; font-size:10px; font-weight:700; letter-spacing:.8px; text-transform:uppercase; color:#9C978D; background:#FAFAF8; border-bottom:1px solid #E5E1D8; white-space:nowrap; }
  .an-td { padding:10px 14px; font-size:13px; color:#3E3C38; border-bottom:1px solid #F0EDE8; vertical-align:middle; }
  .an-tr:last-child .an-td { border-bottom:none; }
  .an-tr:hover .an-td { background:#FAFAF8; }
  .an-card { background:#fff; border:1px solid #E5E1D8; border-radius:12px; overflow:hidden; }
  .an-badge { display:inline-block; padding:3px 9px; border-radius:20px; font-size:11px; font-weight:600; background:rgba(124,58,237,0.1); color:#7C3AED; }
  .an-app-row { cursor:pointer; }
  .an-app-row:hover .an-td { background:#F5F0FF; }
  .an-medal { display:inline-flex; align-items:center; justify-content:center; width:22px; height:22px; border-radius:50%; font-size:12px; font-weight:700; flex-shrink:0; }
`;

function fmtTime(ts) {
  if (!ts) return "—";
  try { return new Date(ts).toLocaleString("en-IN", { day:"2-digit", month:"short", hour:"2-digit", minute:"2-digit" }); }
  catch { return ts; }
}

function Bar({ pct, color="#7C3AED" }) {
  return (
    <div style={{ background:"#F0EDE8", borderRadius:4, height:6, overflow:"hidden", minWidth:80 }}>
      <div style={{ width:`${pct}%`, background:color, height:"100%", borderRadius:4, transition:"width .4s" }} />
    </div>
  );
}

function StatCard({ label, value, sub }) {
  return (
    <div style={{ background:"#fff", border:"1px solid #E5E1D8", borderRadius:12, padding:"18px 20px" }}>
      <div style={{ fontSize:26, fontWeight:700, color:"#7C3AED" }}>{value}</div>
      <div style={{ fontSize:13, fontWeight:600, color:"#3E3C38", marginTop:2 }}>{label}</div>
      {sub && <div style={{ fontSize:11, color:"#9C978D", marginTop:3 }}>{sub}</div>}
    </div>
  );
}

function TabBtn({ active, onClick, children }) {
  return (
    <button onClick={onClick} style={{
      padding:"7px 16px", borderRadius:8, border:"1px solid",
      borderColor: active ? "#7C3AED" : "#E5E1D8",
      background:  active ? "rgba(124,58,237,0.08)" : "#fff",
      color:       active ? "#7C3AED" : "#5A5650",
      fontSize:13, fontWeight: active ? 600 : 500, cursor:"pointer", transition:"all .12s",
    }}>{children}</button>
  );
}

function Empty({ msg="No data yet." }) {
  return <div style={{ padding:"40px 24px", textAlign:"center", color:"#9C978D", fontSize:13 }}>{msg}</div>;
}

// ── Medal colour helper ───────────────────────────────────────────────────────
function Medal({ rank }) {
  const styles = [
    { bg:"#FEF08A", color:"#854D0E" },
    { bg:"#E2E8F0", color:"#334155" },
    { bg:"#FED7AA", color:"#9A3412" },
  ];
  const s = styles[rank] || { bg:"#F0EDE8", color:"#6B6560" };
  return (
    <span className="an-medal" style={{ background:s.bg, color:s.color, fontSize:11 }}>
      {rank < 3 ? ["🥇","🥈","🥉"][rank] : rank + 1}
    </span>
  );
}

// ── App drill-down view ───────────────────────────────────────────────────────
function AppDrillDown({ appName, logs, onBack }) {
  const appLogs = logs.filter(l => l.app === appName).sort((a,b)=>new Date(b._ts)-new Date(a._ts));

  const userCounts = {};
  appLogs.forEach(l => { const u = l.User||"Unknown"; userCounts[u]=(userCounts[u]||0)+1; });
  const leaderboard = Object.entries(userCounts).sort((a,b)=>b[1]-a[1]);
  const topUser = leaderboard[0]?.[0] || "—";

  const totalToday = appLogs.filter(l => {
    try { return new Date(l._ts).toDateString() === new Date().toDateString(); } catch { return false; }
  }).length;

  return (
    <div className="an-fade">
      {/* Back + title */}
      <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:24 }}>
        <button onClick={onBack} style={{
          padding:"6px 14px", borderRadius:8, border:"1px solid #E5E1D8",
          background:"#fff", color:"#5A5650", fontSize:13, fontWeight:500, cursor:"pointer",
        }}>← Back</button>
        <div>
          <div style={{ fontSize:18, fontWeight:700, color:"#1A1916" }}>
            <span className="an-badge" style={{ fontSize:13, padding:"4px 12px", marginRight:10 }}>{appName}</span>
            Usage Breakdown
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))", gap:14, marginBottom:24 }}>
        <StatCard label="Total Uses"    value={appLogs.length}      sub="all time" />
        <StatCard label="Today"         value={totalToday}          sub={new Date().toLocaleDateString("en-IN",{day:"2-digit",month:"short"})} />
        <StatCard label="Unique Users"  value={leaderboard.length}  sub="distinct users" />
        <StatCard label="Top User"      value={topUser}             sub={`${userCounts[topUser]||0} uses`} />
      </div>

      {/* Two columns: leaderboard + recent queries */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1.6fr", gap:16, alignItems:"start" }}>

        {/* Leaderboard */}
        <div>
          <div style={{ fontSize:12, fontWeight:700, letterSpacing:".6px", textTransform:"uppercase", color:"#9C978D", marginBottom:10 }}>
            🏆 Leaderboard
          </div>
          <div className="an-card">
            {leaderboard.length === 0 ? <Empty /> : (
              <table className="an-table">
                <thead><tr>
                  <th className="an-th">#</th>
                  <th className="an-th">User</th>
                  <th className="an-th">Uses</th>
                  <th className="an-th"></th>
                </tr></thead>
                <tbody>
                  {leaderboard.map(([user, count], i) => {
                    const pct = Math.round((count / appLogs.length) * 100);
                    return (
                      <tr key={user} className="an-tr">
                        <td className="an-td" style={{ width:32 }}><Medal rank={i} /></td>
                        <td className="an-td" style={{ fontWeight:600 }}>{user}</td>
                        <td className="an-td" style={{ fontWeight:700, color:"#7C3AED", whiteSpace:"nowrap" }}>{count} <span style={{ fontWeight:400, color:"#9C978D", fontSize:11 }}>({pct}%)</span></td>
                        <td className="an-td" style={{ width:100 }}><Bar pct={pct} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Recent queries */}
        <div>
          <div style={{ fontSize:12, fontWeight:700, letterSpacing:".6px", textTransform:"uppercase", color:"#9C978D", marginBottom:10 }}>
            🕐 Recent Queries
          </div>
          <div className="an-card">
            {appLogs.length === 0 ? <Empty /> : (
              <table className="an-table">
                <thead><tr>
                  <th className="an-th">Time</th>
                  <th className="an-th">User</th>
                  <th className="an-th">Query</th>
                </tr></thead>
                <tbody>
                  {appLogs.slice(0, 50).map((l, i) => (
                    <tr key={i} className="an-tr">
                      <td className="an-td" style={{ whiteSpace:"nowrap", color:"#9C978D", fontSize:12 }}>{fmtTime(l._ts)}</td>
                      <td className="an-td" style={{ fontWeight:500, whiteSpace:"nowrap" }}>{l.User||"—"}</td>
                      <td className="an-td" style={{ color:"#6B6560", maxWidth:280, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                        {l.Input||l.Query||l.Account||l.Company||"—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

// ── Users whose activity should be excluded from metrics by default ───────────
// Add name fragments or email prefixes (case-insensitive match on the User field)
const ADMIN_FRAGMENTS = ["narain", "sathyanarain"];

function isAdminLog(log) {
  const user = (log.User || "").toLowerCase();
  return ADMIN_FRAGMENTS.some(f => user.includes(f));
}

// ── Main Analytics page ───────────────────────────────────────────────────────
export default function Analytics() {
  const [logs,           setLogs]           = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState(null);
  const [tab,            setTab]            = useState("apps");
  const [drillApp,       setDrillApp]       = useState(null);
  const [hideAdmins,     setHideAdmins]     = useState(true);

  useEffect(() => {
    fetch("/api/analytics")
      .then(r => r.json())
      .then(d => { setLogs(d.logs || []); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  const filteredLogs = hideAdmins ? logs.filter(l => !isAdminLog(l)) : logs;
  const adminCount   = logs.filter(isAdminLog).length;

  const appCounts  = {};
  const userCounts = {};
  filteredLogs.forEach(l => {
    const app  = l.app  || "Unknown";
    const user = l.User || "Unknown";
    appCounts[app]   = (appCounts[app]   || 0) + 1;
    userCounts[user] = (userCounts[user] || 0) + 1;
  });
  const topApps  = Object.entries(appCounts).sort((a,b)=>b[1]-a[1]);
  const topUsers = Object.entries(userCounts).sort((a,b)=>b[1]-a[1]);
  const totalToday = filteredLogs.filter(l => {
    try { return new Date(l._ts).toDateString() === new Date().toDateString(); } catch { return false; }
  }).length;

  return (
    <div style={{ minHeight:"100vh", background:"#F5F2EE", fontFamily:"Inter,sans-serif" }}>
      <style>{CSS}</style>

      <div style={{ maxWidth:1200, margin:"0 auto", padding:"32px 24px" }}>

        {/* Header */}
        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:28, gap:16 }}>
          <div>
            <h1 style={{ fontSize:22, fontWeight:700, color:"#1A1916", margin:0 }}>📈 Analytics</h1>
            <p style={{ fontSize:13, color:"#9C978D", marginTop:4, marginBottom:0 }}>
              Usage across all Testsigma Intelligence apps
            </p>
          </div>
          <button
            onClick={() => setHideAdmins(h => !h)}
            style={{
              display:"flex", alignItems:"center", gap:7, flexShrink:0,
              padding:"7px 14px", borderRadius:8, fontSize:12, fontWeight:600, cursor:"pointer",
              border:"1px solid", fontFamily:"inherit", transition:"all .15s",
              borderColor: hideAdmins ? "#E5E1D8" : "#FDE68A",
              background:  hideAdmins ? "#fff"    : "#FFFBEB",
              color:       hideAdmins ? "#9C978D" : "#92400E",
            }}
          >
            <span>{hideAdmins ? "🙈" : "👁"}</span>
            {hideAdmins
              ? `Hiding ${adminCount} admin uses`
              : "Showing all incl. admins"}
          </button>
        </div>

        {loading && (
          <div style={{ display:"flex", alignItems:"center", gap:10, color:"#9C978D", fontSize:13 }}>
            <div className="an-spin" /> Loading analytics…
          </div>
        )}

        {error && (
          <div style={{ background:"#FEF2F2", border:"1px solid #FECACA", borderRadius:8, padding:"12px 16px", fontSize:13, color:"#DC2626" }}>
            Failed to load: {error}
          </div>
        )}

        {!loading && !error && (
          <div className="an-fade">

            {/* Drill-down view */}
            {drillApp ? (
              <AppDrillDown appName={drillApp} logs={filteredLogs} onBack={() => setDrillApp(null)} />
            ) : (
              <>
                {/* Stat cards */}
                <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))", gap:16, marginBottom:28 }}>
                  <StatCard label="Total Uses"   value={filteredLogs.length} sub="all time" />
                  <StatCard label="Today"        value={totalToday}          sub={new Date().toLocaleDateString("en-IN",{day:"2-digit",month:"short"})} />
                  <StatCard label="Active Apps"  value={topApps.length}      sub="with usage" />
                  <StatCard label="Active Users" value={topUsers.length}     sub="unique users" />
                </div>

                {/* Tabs */}
                <div style={{ display:"flex", gap:6, marginBottom:16 }}>
                  {[{id:"apps",label:"By App"},{id:"users",label:"By User"},{id:"activity",label:"Recent Activity"}].map(t => (
                    <TabBtn key={t.id} active={tab===t.id} onClick={()=>setTab(t.id)}>{t.label}</TabBtn>
                  ))}
                </div>

                {/* By App — click to drill down */}
                {tab === "apps" && (
                  <div className="an-card">
                    {topApps.length === 0 ? <Empty msg="No app usage logged yet." /> : (
                      <>
                        <div style={{ padding:"12px 16px 8px", fontSize:11, color:"#9C978D" }}>
                          Click any app to see its leaderboard and recent queries →
                        </div>
                        <table className="an-table">
                          <thead><tr>
                            <th className="an-th">App</th>
                            <th className="an-th">Total Uses</th>
                            <th className="an-th">Share</th>
                            <th className="an-th"></th>
                            <th className="an-th">Top User</th>
                          </tr></thead>
                          <tbody>
                            {topApps.map(([app, count]) => {
                              const pct      = Math.round((count / filteredLogs.length) * 100);
                              const appLogs  = filteredLogs.filter(l => l.app === app);
                              const uCounts  = {};
                              appLogs.forEach(l => { const u=l.User||"Unknown"; uCounts[u]=(uCounts[u]||0)+1; });
                              const topUser  = Object.entries(uCounts).sort((a,b)=>b[1]-a[1])[0];
                              return (
                                <tr key={app} className="an-app-row" onClick={() => { setDrillApp(app); }}>
                                  <td className="an-td"><span className="an-badge">{app}</span></td>
                                  <td className="an-td" style={{ fontWeight:700, color:"#7C3AED" }}>{count}</td>
                                  <td className="an-td" style={{ color:"#9C978D" }}>{pct}%</td>
                                  <td className="an-td" style={{ width:160 }}><Bar pct={pct} /></td>
                                  <td className="an-td" style={{ color:"#5A5650" }}>
                                    {topUser ? <><span style={{fontWeight:600}}>{topUser[0]}</span> <span style={{color:"#9C978D",fontSize:11}}>({topUser[1]} uses)</span></> : "—"}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </>
                    )}
                  </div>
                )}

                {/* By User */}
                {tab === "users" && (
                  <div className="an-card">
                    {topUsers.length === 0 ? <Empty /> : (
                      <table className="an-table">
                        <thead><tr>
                          <th className="an-th">#</th>
                          <th className="an-th">User</th>
                          <th className="an-th">Total Uses</th>
                          <th className="an-th">Share</th>
                          <th className="an-th"></th>
                          <th className="an-th">Apps Used</th>
                        </tr></thead>
                        <tbody>
                          {topUsers.map(([user, count], i) => {
                            const pct      = Math.round((count / filteredLogs.length) * 100);
                            const appsUsed = [...new Set(filteredLogs.filter(l=>(l.User||"Unknown")===user).map(l=>l.app||"Unknown"))];
                            return (
                              <tr key={user} className="an-tr">
                                <td className="an-td" style={{ width:32 }}><Medal rank={i} /></td>
                                <td className="an-td" style={{ fontWeight:600 }}>{user}</td>
                                <td className="an-td" style={{ fontWeight:700, color:"#7C3AED" }}>{count}</td>
                                <td className="an-td" style={{ color:"#9C978D" }}>{pct}%</td>
                                <td className="an-td" style={{ width:140 }}><Bar pct={pct} /></td>
                                <td className="an-td">
                                  <div style={{ display:"flex", gap:4, flexWrap:"wrap" }}>
                                    {appsUsed.map(a => <span key={a} className="an-badge" style={{ fontSize:10, padding:"2px 7px" }}>{a}</span>)}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}

                {/* Recent Activity */}
                {tab === "activity" && (
                  <div className="an-card">
                    {logs.length === 0 ? <Empty msg="No activity logged yet." /> : (
                      <table className="an-table">
                        <thead><tr>
                          {["Time","User","App","Query"].map(h => <th key={h} className="an-th">{h}</th>)}
                        </tr></thead>
                        <tbody>
                          {filteredLogs.slice(0,100).map((l,i) => (
                            <tr key={i} className="an-tr">
                              <td className="an-td" style={{ whiteSpace:"nowrap", color:"#9C978D", fontSize:12 }}>{fmtTime(l._ts)}</td>
                              <td className="an-td" style={{ fontWeight:500 }}>{l.User||"—"}</td>
                              <td className="an-td">
                                <span className="an-badge" style={{ cursor:"pointer" }} onClick={() => setDrillApp(l.app)}>
                                  {l.app||"—"}
                                </span>
                              </td>
                              <td className="an-td" style={{ color:"#6B6560", maxWidth:360, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                                {l.Input||l.Query||l.Account||l.Company||"—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </>
            )}

          </div>
        )}
      </div>
    </div>
  );
}
