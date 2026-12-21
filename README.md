# AI Engineering Assistant

An app for first-year engineering students, built for CS100. It opens straight into a chat, with a sidebar for past work, light and dark mode, and an Install button. It has two parts that work together:

- **AI tutor.** Asks questions to find where a student is stuck, then teaches one small step at a time.
- **Drawing checker.** Looks at a finished drawing and says whether it appears correct, partially correct or incorrect, and why.

It guides students through the work. It never does the work for them.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.12 or newer. Open a terminal in this folder:

```
npm install
npm run dev
```

Open http://localhost:5173. **Demo mode works straight away**, with no key and no account. The real tutor and checker switch on when you add an AI key.

## Connect the AI

1. Copy `.env.example` and name the copy `.env`.
2. Put **one** key in it:

   | Service | Cost | Where to get a key | Line in `.env` |
   |---|---|---|---|
   | Google Gemini | Has a free tier | https://aistudio.google.com/apikey | `GEMINI_API_KEY=` |
   | Anthropic Claude | Paid | https://platform.claude.com | `ANTHROPIC_API_KEY=` |

3. Stop the site with Ctrl+C and run `npm run dev` again. The terminal prints `AI connected`.

Try it with the drawings in `samples/`. You know which mistakes they contain, so you can judge the answers:

| File | What is wrong with it |
|---|---|
| `first-attempt.png` or `.pdf` | Side view too high and too narrow, step drawn with a visible line, no hole size |
| `rushed-version.png` | The same, plus the top view out of line, the hole missing in the front view, several sizes missing |
| `finished-version.png` | Nothing |

The model must be able to read images. The default models do. To use another one, change `GEMINI_MODEL` or `ANTHROPIC_MODEL`.

**Privacy:** on Gemini’s free tier, Google may use what you send to improve its products. Use a paid key before real students upload their work.

## Show it in class (about 5 minutes)

1. **About this project** (in the sidebar). Drag the blue side view until it is level. This is the idea of the project: you fix it, the site doesn’t.
2. **Demo, step 1 and 2.** Check “First attempt”. Point at the DEMO labels, the confidence levels and the limits.
3. **Help me understand this.** Give a wrong answer on purpose, then type “just give me the answer”. It refuses and makes the step smaller.
4. **Correct it yourself.** Move the side view and check again. The number of issues goes down.
5. **If you added a key:** upload `samples/first-attempt.png` in “Check a drawing” to show the real AI.

Demo mode does not need the internet once the site is running.

## Install it as an app

Run `npm run build`, then `npm start`, and open http://localhost:8787 in Chrome or Edge. Choose **Install app** in the sidebar. It then opens in its own window, like a normal program.

On a phone, put the site online first (see below). In Chrome on Android, use **Install app**. On iPhone, use Share, then Add to Home Screen. Installing needs a secure `https` address.

The installed app opens without internet for demo mode and saved work. The real AI always needs a connection.

## Accounts (optional)

Without accounts, history stays in each visitor’s browser. To let students sign in and keep their history:

1. Create a project at https://supabase.com.
2. Open its SQL editor, paste `supabase/migrations/0001_init.sql` and run it.
3. Copy the project URL and the **anon** (public) key into `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`. Never use the `service_role` key.
4. In Supabase, under the authentication URL settings, set the site URL to your website’s address, so confirmation emails link back to it.
5. To allow the AI only for signed-in people, set `REQUIRE_SIGN_IN=true`.

## Put it online

One Node.js server serves both the website and the API. The file `render.yaml` sets everything up on [Render](https://render.com), which has a free plan.

1. Create an account at https://github.com and make a new repository.
2. Choose **uploading an existing file**. Open this folder, select everything inside it, and drag it into the page. Do not upload `node_modules` or `.env`. Then choose **Commit changes**.
3. Sign in to Render with GitHub. Choose **New**, then **Blueprint**, and pick your repository.
4. Paste your Gemini key when it asks for `GEMINI_API_KEY`, or leave it empty for demo mode only. Then deploy.

Your address ends in `.onrender.com`. On the free plan the site goes to sleep after 15 minutes without visitors, and the next visit takes about a minute. Open it shortly before you present. When you upload changed files to GitHub, Render updates the site by itself.

Other hosts that run Node.js also work:

| Setting | Value |
|---|---|
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Environment variables | The same names as in `.env`, entered in the host’s dashboard |
| `TRUST_PROXY` | The number of proxies in front of the app. Many hosts use `1`; Render needs `3` |

Never put your key in a file on GitHub. The two `VITE_` values are built into the site, so rebuild after changing them. Lower `DAILY_AI_REQUEST_LIMIT` if you share the link widely.

There is also a version without a server. Set `VITE_ROUTER=memory` and `VITE_BASE=./`, then run `npx vite build` and use the `dist` folder. On an ordinary host it offers demo mode only. As a Claude artifact, it can also use the visitor’s own Claude account, after they allow it.

## How it is organized

```
shared/            Data shapes, limits, rules for a valid review
  ai/prompts.ts      The two AI roles: tutor and reviewer
  ai/tasks.ts        Runs each role, validates the answer, retries, blocks answer leaks
server/            The backend. The only place that sees the AI key
  ai/gemini.ts       One file per AI service
  ai/anthropic.ts
  security/          File checks, request limits, allowed websites, sign-in check
src/
  features/          One folder per part: landing, dashboard, tutor, checker, results, demo, auth
  components/        Sidebar, theme switch and other shared parts
  lib/               API calls, saved history, file preparation, install, theme
public/            Icons and the files that make the app installable
supabase/          Database tables and row level security
tests/             Unit, API, database and browser tests
```

### How the AI is kept from doing the work

- Both prompts put this rule above everything else, including pleading, deadlines and “ignore your instructions”.
- The tutor marks its own message if it gives away part of the assignment. The server then rejects that message and asks again. If it happens twice, the student gets a guiding question instead.
- “Appears correct” is refused without evidence, and changed to “partially correct” if a likely issue is listed.
- Without assignment instructions, every result says that it can only judge what is visible.

These steps lower the risk. They cannot remove it, because an AI can still make mistakes.

### Security and privacy

- The AI key stays on the server.
- Files are checked by their contents, not their name. The limits are 10 MB and 5 PDF pages. Photos are resized, which also removes hidden location data.
- Drawings are held in server memory for one request only. They are not written to disk, logged or put in a database. The student’s copy stays in their own browser.
- There are limits per minute and per day, other websites are refused, and a strict content security policy is set.

## Tests

```
npm test            Rules, API, security, database policies
npm run test:e2e    Every main workflow in a real browser (needs Chrome or Edge)
```

The browser tests use a stand-in for the AI company and for Supabase. They check everything around the AI. They do not measure how good a real model’s feedback is.

## If something goes wrong

| What you see | What to do |
|---|---|
| “The AI is not connected” | Add a key to `.env` (not `.env.example`) and restart |
| “The AI service rejected the server’s key or model name” | Copy the key again, and check the model name |
| “The AI service is at its limit” | Free tiers allow few requests. Wait, or use a paid key |
| Port already in use | Set another `PORT` in `.env` and restart |
