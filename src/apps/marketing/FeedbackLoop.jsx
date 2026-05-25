/**
 * ─── THE FEEDBACK LOOP ────────────────────────────────────────────────────
 *
 * KR's LinkedIn newsletter. This is a handoff tool: Narain commits the
 * drafts here, Heet opens this page, copies title + banner + body, and
 * pastes into the LinkedIn newsletter composer.
 *
 * No backend. No CRUD. All content is hardcoded below. To add or edit an
 * edition, edit the EDITIONS array and commit. Drop matching PNG banners
 * into public/feedback-loop-banners/ using the filename convention
 * edition-N.png.
 *
 * Gated behind the ceo_office tier. Admin does not auto-unlock.
 */

import { useState, useMemo } from "react";

// ─── EDITIONS DATA ────────────────────────────────────────────────────────
// One object per edition. Body is plain text with paragraph breaks.
// scheduledDate is ISO yyyy-mm-dd. Banner path is relative to /public.

const EDITIONS = [
  {
    number: 7,
    title: "The Gap Between Generation and Release",
    scheduledDate: "2026-04-21",
    thesis: "AI tools generate tests fast. Nothing owns the stretch between those tests and the merge. That unowned stretch is where release confidence has to be built, and it is the defining gap of the AI coding era.",
    hook: "The tests your AI tool generated this morning passed. That is the first ten percent of the work. The rest happens in a space no system currently owns.",
    bannerPath: "/feedback-loop-banners/edition-7.png",
    body: `For six editions I have been describing a loop that has stopped closing. I want to narrow in.

There is a specific moment where the loop breaks. It is not at generation. Generation works. A developer opens their terminal, describes what they want, and the tests appear. Sometimes they are thin. Usually they pass. Always they are a starting point.

The break happens after.

Between the moment a test is generated and the moment the code it tests ships, there is a stretch of work nobody has named. Somebody has to look at the generated tests and ask: do these cover the sprint, or only the lines? Somebody has to find the stories that have no tests pointing at them. Somebody has to write the missing ones. Somebody has to run them against a changing UI without the whole thing falling over. Somebody has to read the failures and tell you which ones are real. Somebody has to file the bug. Somebody has to come back and say: you are safe to ship.

In most engineering teams I talk to, the answer to "who does this" is a combination of the developer, a QA lead if there is one, a release manager if the company is big enough, and a spreadsheet. Or it is no one, and the gut call gets made in a standup. Either way, the work is happening. It is just not owned by any system.

I have come to believe this is the defining gap of the AI coding era.

When generation was hard, tooling organized itself around generation. IDEs, linters, test frameworks, mocking libraries. All of it pointed at the act of writing. The act of verifying what was written was handled by people, and the handoff between the two was close enough that it worked.

Generation is not hard anymore. The bottleneck has moved. The work that used to be a quick sanity pass after writing is now the entire job, because there is more generated code to verify, and the person verifying is often not the person who wrote it. We are in a new shape, and the tooling has not caught up.

Whatever closes this gap will look different from what came before. A few things I have come to believe are true about it.

One. It has to run where the developer already is. Not in another tab, not behind a login, not in a separate surface they have to remember to check. If the work lives somewhere else, the work does not get done.

Two. It has to be a loop, not a step. You cannot stop at "here are the gaps." The gaps have to be filled, the filled tests have to run, the runs have to survive a moving application, the failures have to be diagnosed, the bugs have to be filed. Stopping early means the developer does the rest, and the developer will not.

Three. It has to end in a decision, not a view. The output is not a chart. It is an answer. Safe to ship, not safe to ship, safe with caveats. A human still makes the call. The system is there to give them something clean to call against.

Four. It has to be honest about what it knows. The answer has to carry a confidence level. "You are safe" when only 40 percent of the relevant tests ran is a lie, and developers catch the lie fast. "You are safe, with 72 percent coverage and a low risk of regression in the payments flow" is a sentence a developer can actually use.

Faster generation does not close this gap. Faster generation widens it. Better reporting does not close it either. A developer looking at a report has already lost the moment.

For now, the thing I want to leave you with is the shape of the gap. Once you see it, you stop being able to unsee it. Every conversation I have with an engineering leader lands in the same place. Generation is easy. Release is still hard. The work in between has no owner.

Whoever builds that owner is going to matter for a long time.`,
  },

  {
    number: 8,
    title: "Why Self-Healing Was Always the Wrong Word",
    scheduledDate: "2026-04-28",
    thesis: "Self-healing implies a system that breaks and then recovers. The real requirement is a system that does not break in the first place because it carries enough context to adapt mid-flight. A small language choice with a large meaning.",
    hook: "We named something self-healing because we assumed it would break. That assumption was the problem.",
    bannerPath: "/feedback-loop-banners/edition-8.png",
    body: `The industry agreed on a name for the moment when a UI changes underneath an automated test and the test recovers itself. We called it self-healing. The word has stuck because it describes a real thing. An element selector changes, the tool updates the locator, the test keeps running. Without that, the maintenance cost of every automation suite goes vertical in a year.

I want to argue that self-healing is also the wrong word. And that the word has quietly shaped the wrong generation of tools.

Self-healing implies a sequence. The test runs. Something changes. The test would have broken. The tool intervenes and patches it. Health is restored. The metaphor is medical. You were well. You became sick. You got better.

That is not actually what happens in good software. In good software, nothing broke. The system had enough context to see a change coming and adapt before anything failed. There was no illness. There was an update, and the system absorbed it.

The difference between those two framings is not cosmetic. It points at two different engineering strategies.

Self-healing tools are reactive by design. They wait for an assertion to fail, then try to repair it. The repair is a rescue move. Sometimes it works. Often it masks the real problem: the test was never really tracking what the feature was supposed to do. It was tracking a brittle surface. The repair keeps the test green while the intent drifts further from the code.

What I think we actually want is different. Call it mid-flight recovery. The system knows what sprint it is in. It knows what the story requires, what the underlying business rule is, what the layout changes have been, what the API contract looks like, what the previous runs revealed. When the application moves, the system moves with it because it is operating with enough context to understand the move, not patch around it.

This is a vocabulary shift, but it changes what you build.

A self-healing tool focuses on selectors. A mid-flight recovery system focuses on intent. A self-healing tool optimizes for green runs. A mid-flight recovery system optimizes for correct runs. A self-healing tool can be tested by shaking the DOM and seeing if it survives. A mid-flight recovery system has to be tested against actual product intent, which is much harder to build.

I have come to believe that the maintenance problem in test automation has been framed incorrectly for a decade. The problem is not that tests break. It is that tests were never deeply connected to what the software was supposed to do. When a test is tied to intent, it moves with the product. When a test is tied to selectors, the selectors move and the test breaks. Self-healing treats the symptom. The underlying fragility is the whole story.

A second point that matters. The phrase self-healing gives engineering leaders the wrong expectation. They hear it and assume their flakiness problem is solved because the tool fixes broken tests. Then the tool ships, and the flakiness reappears in a different shape. The real flakiness is not in the selector. It is in the fact that the test had no idea what the feature was trying to do. Patching the selector patches nothing.

I think the next generation of tools in this space will stop calling what they do self-healing. They will lead with the context they carry, not the recovery they perform. A system that knows your sprint cannot be broken by a button moving across the screen. It adapts without needing to heal, because nothing ever became sick.

Words decide what gets built. Self-healing told us to build recovery. We built recovery. The better job is to build systems that do not need it.`,
  },

  {
    number: 9,
    title: "The Test Suite That Grades Its Own Exam",
    scheduledDate: "2026-05-05",
    thesis: "When one model writes both the code and the tests, the oracle problem reappears. A test suite written by the same mind that wrote the code is a mirror, not a safety net. Independent verification is the missing layer.",
    hook: "A test suite generated by the same model that wrote the code is not a safety net. It is a mirror. It can only reflect. It cannot catch.",
    bannerPath: "/feedback-loop-banners/edition-9.png",
    body: `Ask any experienced test engineer to name the oldest unsolved problem in their field and they will point at the oracle problem. It is the simplest statement of why testing is hard. To know whether a piece of software behaves correctly, you need an independent source of truth about what correct means. The code itself cannot be that source. If the code defined correctness, any bug would be, by definition, correct. Something outside the code has to say what the software was supposed to do.

For most of the history of software, the oracle has been a human. A developer reading a spec. A tester reading a story. A user describing what they expected and what happened. The independence came from the fact that at least one person in the loop was thinking about intent from a different angle than the person writing the code. That friction was where real bugs got surfaced.

Something quietly broke in the last eighteen months.

When a developer uses an AI coding tool to both generate the implementation and generate the tests for that implementation, both outputs come from a single session of a single model. The model read the prompt the same way both times. It made the same interpretations. It held the same assumptions about edge cases. It brought the same gaps in knowledge about the product that the developer shortcutted around. The tests it wrote confirm what the code does. They do not ask whether what the code does is actually what was wanted.

This is the oracle problem, but much quieter. It used to be loud. Every testing textbook opened with it. Every interview question returned to it. Then we automated enough of the process that we stopped talking about it. AI coding tools have closed the loop so tightly that the thing we stopped talking about is now the whole problem.

The visible symptom is a test suite that passes and a feature that does not work. Not catastrophically. Quietly. The payments flow handles twelve currencies and the thirteenth fails because the requirement mentioned it offhand and the model did not fully notice. The tests pass because the model that read the requirement offhand also wrote the tests offhand. One mind, one session, one set of blind spots, replicated on both sides of the verification.

The fix is not better AI test generation. A more capable model writing both sides of the loop still leaves one mind in the room. The fix is an independent verifier. Something that did not write the code, did not share the session, did not inherit the assumptions. A second perspective whose job is to ask: given what the sprint actually requires, what is missing from what the developer just generated.

Traditional QA was always this role. It just was not named this way. The value of a QA engineer was never that they were better at writing tests than the developer. It was that they were reading the requirement with different eyes. They caught what the developer missed because they were not the developer. Independence was the whole point. It is the part that gets lost first when AI closes the loop.

I think this is the most important thing to get right in the next generation of testing tools. Fast test generation is a commodity. So is fast execution. The scarce resource is independent verification. Whoever builds the system that stands outside the developer's session, understands the sprint the developer may not have fully understood, and says here is what is missing, here is what is at risk, owns the release question in a way nobody has owned it before.

A test suite that grades its own exam is not a test suite. It is a record of what one mind thought it wrote. The discipline of testing is the discipline of bringing a second mind into the room. In the AI era, that second mind is going to be a system. But it has to actually be a second mind.`,
  },

  {
    number: 10,
    title: "A Verdict, Not a View",
    scheduledDate: "2026-05-12",
    thesis: "The output of quality work should be a decision delivered where the developer already works, not a screen they have to open. Dashboards were the right output for a different era.",
    hook: "The worst design decision in modern testing tools was deciding the output should be a dashboard.",
    bannerPath: "/feedback-loop-banners/edition-10.png",
    body: `Every testing tool I have used in the last fifteen years delivers its answers through a screen the developer has to remember to open. A web application. A portal. A report that gets emailed on Monday. The output of the work is a page somewhere. The developer has to leave their work, navigate to the page, read the state of the world, and bring that state back to the task they were doing.

This is backwards.

The developer wrote some code. The question they are holding in their head at the moment they finish is a specific one. Is this safe to merge. That is the question. They are not asking for a report. They are not asking for a trend. They are asking for a decision about this change, right now.

A dashboard answers a different question. A dashboard is for someone observing a system from outside it. For a manager reviewing last week. For an auditor assembling a history. Dashboards are useful for some workflows. They are the wrong output for the person who just wrote the code and is about to push it.

What the developer actually needs is a verdict. A short, specific answer, delivered in the place where they already are, right as they finish. Not a green or red pass. A verdict that says: this change is safe to merge, here is the confidence level, here is what we did not have time to verify, here is where the risk sits. That is a decision the developer can act on. Everything else is homework they have to do in their own head.

The delivery surface matters. A verdict in a dashboard is still a verdict the developer has to go fetch. A verdict in their terminal, next to the command that just finished running, is a verdict they will actually use. The difference between opening a browser tab and reading a line of output is a difference in whether the tool gets used at all. Developers will tolerate exactly one surface shift in a workflow, and they are usually already at their budget.

I have become convinced that the future of quality tooling is a return to the command line, not away from it. Dashboards were a response to a specific problem, which was that the data behind software quality was scattered and nobody could see it. That problem is real. Collecting the data and making it analyzable still matters. But once the data is collected, the valuable move is not another screen. It is an answer where the developer works.

There is a subtler point here. A view implies the viewer is responsible for interpretation. You show someone a chart. They figure out what it means. They decide what to do. That is a reasonable design if the viewer has time to sit with the chart, and the chart is the only thing they are doing. It is the wrong design at merge time. At merge time, the developer has thirty seconds before they context-switch to the next task. Interpretation is the last thing they should be doing. They want the answer. They want to act. They want to move.

A verdict is an answer with a recommendation. Safe to merge. Not safe to merge. Safe with specific caveats. A human still makes the final call. The tool does the work of reducing the state of the world to the one sentence the developer can use.

The tools that win this space over the next three years will be the ones that internalize this. They will stop adding screens. They will start delivering decisions. They will meet developers where they are, which is in the terminal, in their editor, in their pull request, in the places they already work. The ones that keep building more dashboards will lose. Not because dashboards are wrong, but because they are the wrong last step.

Interpretation is not a feature. It is a cost. The job of a good system is to absorb that cost so the person using the system does not have to.`,
  },

  {
    number: 11,
    title: "Three Kinds of Context. Most Systems Have One.",
    scheduledDate: "2026-05-19",
    thesis: "Technical context is only one layer of three. Business intent and real user behavior are the other two. Most tools see only the first. The failures that reach production almost always live in the other two.",
    hook: "Your tests know what the code does. They rarely know why the code exists. They almost never know what real users actually do. That gap is where the failures that reach production live.",
    bannerPath: "/feedback-loop-banners/edition-11.png",
    body: `Every testing tool I have looked at recently generates tests from the same input: the code itself. The schemas, the APIs, the function signatures, the data models. That is the surface. If you point a modern tool at a codebase, it will produce tests that validate what the code appears to do.

This is useful. It is also the shallowest form of testing that can exist.

There are three kinds of context a test can be informed by, and most tools see only one of them.

The first is technical context. What the code is, what the functions take as input, what the APIs return, what the schemas allow, what the types enforce. This is the layer tools have gotten very good at. Given a function, generate a test. Given an API, generate requests. Given a schema, generate edge cases around its boundaries. The work is real. It produces coverage. It is also not where the failures come from.

The second is business context. What the feature was built to achieve. What the acceptance criteria said. What the product manager meant when they wrote the story. What the domain rules look like. Whether an order with negative quantity should error, round down, or pass silently. The code does not know any of this. The tests generated from the code do not know any of this. They know what the function does. They do not know what it was supposed to do.

Business context lives in Jira. It lives in Figma. It lives in the PRD that got written in a hurry and never fully read. It lives in the conversation the developer had with the product manager that resulted in the final decision. Tools that generate tests from code alone cannot access any of it. They produce tests that are locally correct and globally off.

The third is user behavior. What people actually do with the software once it ships. Which paths they take. Where they drop off. Which combinations of actions the team never imagined. A test suite without this layer tests what the team expected users to do. It does not test what users actually do. The gap between those two is where most production failures actually live. The team did not think of the case. The test did not cover the case. The user hit the case. The system broke.

User behavior lives in analytics. It lives in session replay. It lives in support tickets. It lives in the patterns that only emerge after the software has been in the wild for three months. It is invisible to the codebase and invisible to the requirements.

A test suite that sees only the first layer will always produce a kind of theater. The theater is coverage. The appearance is rigor. The reality is that the tests confirm the code does what the code does, which is a tautology dressed up as verification. Layer one tests are necessary and insufficient.

A test suite that reaches into the second and third layers is doing something different. It is asking: did we build what we were trying to build, and does it hold up against what real users throw at it. That is the actual job. The code layer alone cannot answer it.

I think the most important shift happening in testing right now is the slow move from one layer of context to three. It is slow because the first layer is easy to extract and the other two are not. Jira is a mess. Designs drift. Analytics is noisy. Hooking into all of that and building tests that reflect it is much harder than parsing a codebase. But it is the only path to tests that actually mean something.

The shortest version of this: your tests are only as deep as the context they can see. One layer produces coverage. Three layers produce confidence. The tools that stop at layer one will look comprehensive for another year, then quietly become the thing that ships you to production with a clean test report and a broken product.

Depth of context is the only real measure of a test suite. Everything else is decoration.`,
  },

  {
    number: 12,
    title: "The Release Decision Is the Atomic Unit of Engineering Trust",
    scheduledDate: "2026-05-26",
    thesis: "Every engineering metric is a proxy for one question: are we safe to ship. The release decision is the atomic unit everything resolves into. Whoever builds the system that answers it directly owns the most important decision in engineering.",
    hook: "Every engineering metric you track is a proxy for a single question. Are we safe to ship. Most teams still answer it with a feeling.",
    bannerPath: "/feedback-loop-banners/edition-12.png",
    body: `I want to close this stretch of the newsletter on a specific claim.

The release decision is the atomic unit of engineering trust. Everything else is a proxy for it.

Deploy frequency measures how often a team has the courage to merge. Lead time measures how fast a team can go from idea to release. Change failure rate measures how often the release decision was wrong. Mean time to recovery measures how fast you detect that the release decision was wrong. Every major engineering metric I have watched over the last decade is a number telling us something about the quality of the release decision. None of them are the decision itself.

The decision is the atomic unit. Everything above it resolves into it. Velocity is a prediction of future release decisions. Quality is a property measured across release decisions. Culture shows up in how release decisions get made. Engineering leadership, at its most honest, is the job of enabling good release decisions and being accountable when they go wrong.

And yet, in most engineering organizations, the release decision is the least instrumented thing in the whole system.

Think about what happens today in a typical mid-market team. A developer finishes a change. They look at a test report. The report is mostly green. They look at coverage. Coverage is a number that does not specifically correspond to the change. They look at the pull request. The reviewer left two comments and approved. They look at their own gut. The gut says maybe. They merge.

That last sentence is the whole system. The gut says maybe. They merge.

This pattern is almost universal. I have been collecting language for this for a while now, and the words are always the same. I believe it will work. I think we are covered. We should be fine. The release decision is made on belief, because no system has been built to give them evidence. The belief substitutes for the evidence, and engineers substitute their own judgment for what a system should be answering.

When I zoom out and look at where the next decade of engineering tools will land, this is where the biggest gap is. Everything else has tooling. Code generation has tooling. Testing has tooling. Deployment has tooling. Incident response has tooling. The release decision itself, the atomic unit, has almost nothing. It has reports adjacent to the decision. It has metrics that are proxies for the decision. It does not have a system that produces the decision.

I think that is the shape of the next category in engineering tooling. A system whose job is the release decision. Not adjacent to it. Not a report near it. The decision itself, delivered with enough evidence to be trusted, delivered in the place the developer is actually making the call.

A few properties I think this system needs to have, if it is going to earn the weight of that decision.

It has to be loop-shaped, not step-shaped. A decision is the end of a loop. Tests run, gaps get found, missing tests get generated, results come back, the loop closes. A step in a pipeline is not enough.

It has to know the sprint, not just the codebase. The decision is about this change, against this sprint, against these stories. A system that only knows the code is answering a different question.

It has to carry a confidence level. A release decision without a confidence number is a decision made with a false certainty. The honest answer is almost never yes or no. It is yes with a confidence, or no with a reason, or yes with known gaps. The number is the honesty.

It has to end in a human call. The developer still pushes the button. The engineering lead still owns the outcome. The system is there to give them a clean place to stand, not to make the decision for them.

We have been orbiting this for seven editions. The broken feedback loop. Automation that sidelined context. Feedback quality as the lesson of 2025. Authorship dissolving. The gap between generation and release. The oracle problem returning. Three layers of context.

All of it resolves into the release decision. Everything we have been describing is a property of the decision or a gap in how we currently make it.

The teams that figure this out first are going to operate at a different altitude than their peers. The tooling that answers it directly is going to compound faster than any tooling above or below it.

I will have more to say in the next edition.`,
  },
];

// ─── DESIGN TOKENS ────────────────────────────────────────────────────────
const C = {
  bg:       "#0B0A08",
  surface:  "#1C1A17",
  surfaceLift: "#221F1B",
  border:   "#2E2C28",
  borderAccent: "#B45309",
  text:     "#F0EDE6",
  muted:    "#6B6760",
  subtle:   "#9C978D",
  accent:   "#B45309",
  accentBg: "rgba(180,83,9,0.12)",
  success:  "#10B981",
  successBg: "rgba(16,185,129,0.12)",
};

// ─── DATE HELPERS ─────────────────────────────────────────────────────────
function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatDate(iso) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function editionStatus(scheduledDate, today) {
  if (scheduledDate < today) return "posted";
  if (scheduledDate === today) return "today";
  return "scheduled";
}

// ─── COPY HELPERS ─────────────────────────────────────────────────────────
function copyText(text) {
  return navigator.clipboard.writeText(text);
}

async function copyImage(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`banner not found at ${path}`);
  const blob = await response.blob();
  const item = new ClipboardItem({ [blob.type]: blob });
  await navigator.clipboard.write([item]);
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────
export default function FeedbackLoop() {
  const today = useMemo(() => todayISO(), []);

  // Sort editions by scheduledDate ascending so the queue flows chronologically
  const sorted = useMemo(
    () => [...EDITIONS].sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate)),
    []
  );

  // Find the "next up" edition: the earliest one with scheduledDate >= today
  const nextUpNumber = useMemo(() => {
    const next = sorted.find(e => e.scheduledDate >= today);
    return next ? next.number : null;
  }, [sorted, today]);

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "'Plus Jakarta Sans', sans-serif", color: C.text }}>
      <div style={{ maxWidth: 920, margin: "0 auto", padding: "40px 24px 80px" }}>

        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", color: C.accent, marginBottom: 8 }}>
            CEO's Office
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 800, margin: "0 0 8px", letterSpacing: "-0.5px" }}>
            The Feedback Loop
          </h1>
          <p style={{ fontSize: 14, color: C.subtle, margin: 0, lineHeight: 1.6 }}>
            KR's LinkedIn newsletter. Copy title, banner, and body. Paste into the LinkedIn newsletter composer. The next edition up is highlighted.
          </p>
        </div>

        {/* Queue */}
        {sorted.map(edition => (
          <EditionCard
            key={edition.number}
            edition={edition}
            isNextUp={edition.number === nextUpNumber}
            status={editionStatus(edition.scheduledDate, today)}
          />
        ))}

        {/* Footer */}
        <div style={{ marginTop: 40, padding: "16px 20px", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 12, color: C.muted, lineHeight: 1.6 }}>
          To edit an edition or add a new one, update src/apps/marketing/FeedbackLoop.jsx and push. Banner PNGs live at public/feedback-loop-banners/edition-N.png.
        </div>
      </div>
    </div>
  );
}

// ─── EDITION CARD ─────────────────────────────────────────────────────────
function EditionCard({ edition, isNextUp, status }) {
  const [expanded, setExpanded] = useState(isNextUp);
  const [copied, setCopied] = useState(null); // "title" | "banner" | "body" | null
  const [bannerError, setBannerError] = useState(false);

  async function handleCopy(kind) {
    try {
      if (kind === "title")  await copyText(edition.title);
      if (kind === "body")   await copyText(edition.body);
      if (kind === "banner") await copyImage(edition.bannerPath);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1800);
    } catch (e) {
      if (kind === "banner") setBannerError(true);
      console.error(e);
    }
  }

  const statusPill = {
    posted:    { label: "Posted",      bg: C.successBg,    color: C.success },
    today:     { label: "Posts today", bg: C.accentBg,     color: C.accent  },
    scheduled: { label: "Scheduled",   bg: "rgba(255,255,255,0.05)", color: C.subtle },
  }[status];

  return (
    <div
      style={{
        background: isNextUp ? C.surfaceLift : C.surface,
        border: `1px solid ${isNextUp ? C.borderAccent : C.border}`,
        borderRadius: 14,
        marginBottom: 16,
        overflow: "hidden",
        boxShadow: isNextUp ? "0 0 0 1px rgba(180,83,9,0.25)" : "none",
      }}
    >
      {/* Header row */}
      <div style={{ padding: "18px 22px", display: "flex", alignItems: "flex-start", gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: C.muted }}>
              Edition {edition.number}
            </span>
            <span style={{ fontSize: 11, color: C.muted }}>·</span>
            <span style={{ fontSize: 11, color: C.subtle }}>
              {formatDate(edition.scheduledDate)}
            </span>
            <span
              style={{
                fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20,
                background: statusPill.bg, color: statusPill.color,
                letterSpacing: "0.04em", textTransform: "uppercase",
              }}
            >
              {statusPill.label}
            </span>
            {isNextUp && (
              <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20, background: C.accent, color: "#fff", letterSpacing: "0.04em", textTransform: "uppercase" }}>
                Next up
              </span>
            )}
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, lineHeight: 1.35, color: C.text }}>
            {edition.title}
          </h2>
          <p style={{ fontSize: 13, color: C.subtle, margin: "6px 0 0", lineHeight: 1.55, fontStyle: "italic" }}>
            {edition.thesis}
          </p>
        </div>
      </div>

      {/* Copy row */}
      <div style={{ padding: "0 22px 16px", display: "flex", gap: 8, flexWrap: "wrap" }}>
        <CopyBtn label="Copy title"  state={copied === "title"  ? "done" : "idle"} onClick={() => handleCopy("title")}  />
        <CopyBtn
          label={bannerError ? "Banner missing" : "Copy banner"}
          state={copied === "banner" ? "done" : bannerError ? "error" : "idle"}
          onClick={() => { setBannerError(false); handleCopy("banner"); }}
          disabled={bannerError}
        />
        <CopyBtn label="Copy body"   state={copied === "body"   ? "done" : "idle"} onClick={() => handleCopy("body")}   />
        <button
          onClick={() => setExpanded(x => !x)}
          style={{
            marginLeft: "auto", padding: "8px 14px", border: `1px solid ${C.border}`, background: "transparent",
            borderRadius: 8, color: C.subtle, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
          }}
        >
          {expanded ? "Hide preview" : "Show preview"}
        </button>
      </div>

      {/* Expanded preview */}
      {expanded && (
        <div style={{ borderTop: `1px solid ${C.border}`, padding: "22px" }}>
          {/* Banner */}
          <div style={{ marginBottom: 22, borderRadius: 10, overflow: "hidden", background: "#000", aspectRatio: "1920 / 960", display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.border}` }}>
            <img
              src={edition.bannerPath}
              alt={`Banner for edition ${edition.number}`}
              onError={(e) => { e.currentTarget.style.display = "none"; e.currentTarget.nextSibling.style.display = "flex"; setBannerError(true); }}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            <div style={{ display: "none", color: C.muted, fontSize: 13, padding: 24, textAlign: "center" }}>
              Banner not yet uploaded. Drop <code style={{ background: C.bg, padding: "2px 6px", borderRadius: 4, color: C.subtle }}>edition-{edition.number}.png</code> into <code style={{ background: C.bg, padding: "2px 6px", borderRadius: 4, color: C.subtle }}>public/feedback-loop-banners/</code>.
            </div>
          </div>

          {/* Hook */}
          <div style={{ borderLeft: `3px solid ${C.accent}`, padding: "2px 0 2px 16px", marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>
              Hook
            </div>
            <div style={{ fontSize: 15, color: C.text, lineHeight: 1.6, fontStyle: "italic" }}>
              {edition.hook}
            </div>
          </div>

          {/* Body */}
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: C.muted, marginBottom: 10 }}>
            Body
          </div>
          <div style={{ fontSize: 14, color: C.text, lineHeight: 1.75, whiteSpace: "pre-wrap" }}>
            {edition.body}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── COPY BUTTON ──────────────────────────────────────────────────────────
function CopyBtn({ label, state, onClick, disabled }) {
  const doneLabel = "Copied";
  const errorLabel = label;
  const display = state === "done" ? doneLabel : state === "error" ? errorLabel : label;

  const colors = {
    idle:  { bg: C.accent,    color: "#fff",   border: C.accent },
    done:  { bg: C.successBg, color: C.success, border: C.success },
    error: { bg: "rgba(239,68,68,0.1)", color: "#FCA5A5", border: "rgba(239,68,68,0.4)" },
  }[state];

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: "8px 14px", borderRadius: 8,
        background: colors.bg, color: colors.color, border: `1px solid ${colors.border}`,
        fontSize: 12, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.55 : 1, fontFamily: "inherit",
        transition: "all .15s",
      }}
    >
      {display}
    </button>
  );
}
