# Building a Hackathon App — 2 Steps

This is for the Testsigma Intelligence Hub hackathon. Follow these steps to build and deploy your own app.

---

## Before you start

Make sure you have:
- [ ] GitHub Desktop installed and signed in
- [ ] Claude Code running
- [ ] Your app idea written in one sentence

---

## Step 1 — Build your app

Open Claude Code and say:

> "Build me a hackathon app that [your idea]. Use the [API name] API."

Claude Code will:
1. Create your app file in `src/apps/hackathon/YourApp.jsx`
2. Register it in `src/hackathon-apps.js`

That's it — Claude Code handles everything.

---

## Step 2 — Push and deploy

In GitHub Desktop:
1. Make sure you're on the `main` branch
2. You'll see your changed files on the left
3. Type a summary: `"Add [Your App Name] hackathon app"`
4. Click **Commit to main**
5. Click **Push origin**

Wait 60 seconds, then visit:
```
https://battlecard-nine.vercel.app?hackathon=true
```

Your app will appear in the **Hackathon** section on the home screen.

---

## How it works (you don't need to know this)

- Your app lives in `src/apps/hackathon/YourApp.jsx` — one file, all your code
- `src/hackathon-apps.js` is a registry — one line per app, that's how the home screen finds it
- The `?hackathon=true` URL parameter shows the Hackathon section (hidden for regular users)
- You never need to edit Home.jsx, App.jsx, or any other shared file

---

## Getting help

- **Stuck on code:** open Claude Code and describe what you want
- **Stuck on setup:** find Narain
- **API reference:** Claude Code reads `CLAUDE.md` automatically and knows all APIs

---

## Rules

1. Everything lives in one file: `src/apps/hackathon/YourApp.jsx`
2. Don't edit files outside of `src/apps/hackathon/` and `src/hackathon-apps.js`
3. Don't create new API files — use the existing ones in `api/`
4. Always log usage with `/api/analytics` (Claude Code knows the pattern)
