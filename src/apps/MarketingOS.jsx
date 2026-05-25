/**
 * Marketing OS — Shell with card grid + inline sub-app rendering.
 * Lives at /marketing-os in the battlecard app.
 */

import { useState, lazy, Suspense } from 'react';
import { getUserName } from '../auth';
import { C } from './marketing/shared';

const APPS = [
  { id: 'blog',      emoji: '📝', label: 'Blog Writer',        description: 'SEO-optimized blog posts with outline-first workflow.',          component: lazy(() => import('./marketing/BlogWriter')) },
  { id: 'social',    emoji: '📣', label: 'Social Studio',       description: 'LinkedIn, X, Instagram posts and threads. Batch generation.',    component: lazy(() => import('./marketing/SocialStudio')) },
  { id: 'email',     emoji: '📧', label: 'Email Draft',         description: 'Nurture, announcement, newsletter, and sequence emails.',        component: lazy(() => import('./marketing/EmailDraft')) },
  { id: 'ads',       emoji: '🎯', label: 'Ad Copy',             description: 'LinkedIn Ads, Google Ads RSA, Meta Ads with char limits.',       component: lazy(() => import('./marketing/AdCopy')) },
  { id: 'campaign',  emoji: '📋', label: 'Campaign Planner',    description: 'Full campaign brief with calendar, metrics, and asset list.',    component: lazy(() => import('./marketing/CampaignPlanner')) },
  { id: 'repurpose', emoji: '♻️', label: 'Content Repurpose',   description: 'One asset in, 8+ formats out across all channels.',              component: lazy(() => import('./marketing/ContentRepurpose')) },
  { id: 'landing',   emoji: '🌐', label: 'Landing Page',        description: 'Product, solution, event, and trial page copy.',                 component: lazy(() => import('./marketing/LandingPage')) },
  { id: 'casestudy', emoji: '🏆', label: 'Case Study',          description: 'From interview notes, Gong calls, or HubSpot deals.',           component: lazy(() => import('./marketing/CaseStudy')) },
  { id: 'eventprep', emoji: '🎪', label: 'Event Prep',          description: 'Conference prep kits with talking points, demo flows, and follow-up templates.', component: lazy(() => import('./marketing/EventPrep')) },
];

export default function MarketingOS() {
  const [activeApp, setActiveApp] = useState(null);
  const userName = getUserName();
  const active = APPS.find(a => a.id === activeApp);

  if (active) {
    const AppComponent = active.component;
    return (
      <div style={{ minHeight: '100vh', background: C.bg, fontFamily: C.sans }}>
        {/* Back bar */}
        <div style={{ padding: '16px 32px', borderBottom: `1.5px solid ${C.border}`, background: C.white, display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={() => setActiveApp(null)}
            style={{ padding: '5px 12px', borderRadius: 6, border: `1.5px solid ${C.border}`, background: C.white, color: C.text2, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: C.sans, transition: 'all .15s' }}
          >
            ← Back
          </button>
          <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{active.emoji} {active.label}</span>
        </div>
        <Suspense fallback={<div style={{ textAlign: 'center', padding: 60, color: C.text3, fontSize: 14 }}>Loading...</div>}>
          <AppComponent userName={userName} />
        </Suspense>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: C.bg, fontFamily: C.sans }}>
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '48px 24px' }}>
        {/* Header */}
        <div style={{ marginBottom: 36 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase', color: C.purple, marginBottom: 8 }}>
            Marketing OS
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 8px', color: C.text, letterSpacing: '-0.5px' }}>
            Content studio for the marketing team
          </h1>
          <p style={{ fontSize: 14, color: C.text3, margin: 0, lineHeight: 1.6 }}>
            Every tool auto-pulls brand voice, persona messaging, and account context. Pick a tool to start.
          </p>
        </div>

        {/* Card grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280, 1fr))', gap: 14 }}>
          {APPS.map(app => (
            <button
              key={app.id}
              onClick={() => setActiveApp(app.id)}
              style={{
                background: C.white,
                border: `1.5px solid ${C.border}`,
                borderRadius: 12,
                padding: '20px 18px',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'all .15s',
                fontFamily: C.sans,
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = C.purpleBdr; e.currentTarget.style.boxShadow = '0 2px 8px rgba(124,58,237,0.08)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.boxShadow = 'none'; }}
            >
              <div style={{ fontSize: 24, marginBottom: 8 }}>{app.emoji}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 4 }}>{app.label}</div>
              <div style={{ fontSize: 12, color: C.text3, lineHeight: 1.5 }}>{app.description}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
