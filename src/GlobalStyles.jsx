// ─── GLOBAL CSS VARIABLES ─────────────────────────────────────────────────────
// Inject once at the root so all apps can use var(--orange), var(--bg), etc.

const GLOBAL_VARS = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

:root {
  --bg: #F4F2EE;
  --white: #FFFFFF;
  --border: #E5E1D8;
  --border2: #D4CFC4;
  --text: #18160F;
  --text2: #5A5650;
  --text3: #9C978D;
  --orange: #D94F0A;
  --orange-bg: #FEF3EE;
  --orange-bdr: #F5C9B3;
  --blue: #2952CC;
  --blue-bg: #EEF2FE;
  --blue-bdr: #BACAF8;
  --amber: #A85C07;
  --amber-bg: #FFFAEB;
  --amber-bdr: #F6D88A;
  --dark: #080810;
  --dark2: #0d0d1a;
  --dark-border: #1a1a28;
  --dark-text: #e2e2f0;
  --dark-muted: #555;
  --dark-card: #111120;
  --purple: #6366f1;
  --purple2: #8b5cf6;
  --purple-bg: #13132a;
  --sans: 'Plus Jakarta Sans', sans-serif;
  --mono: 'JetBrains Mono', monospace;
}

html, body, #root { height: 100%; }
body {
  font-family: var(--sans);
  background: var(--bg);
  color: var(--text);
  font-size: 13px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

@keyframes spin { to { transform: rotate(360deg); } }
@keyframes fadeup { from { opacity:0; transform:translateY(5px); } to { opacity:1; transform:translateY(0); } }
@keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
@keyframes slideUp { from { transform:translateY(20px); opacity:0; } to { transform:translateY(0); opacity:1; } }
@keyframes livepulse { 0%,100%{opacity:1} 50%{opacity:.3} }
`;

export default function GlobalStyles() {
  return <style>{GLOBAL_VARS}</style>;
}
