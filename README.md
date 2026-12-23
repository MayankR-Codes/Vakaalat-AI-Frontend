# Vakalat AI Frontend

Vakalat AI is a web workspace for exploring Indian law and practising legal reasoning. A reader can describe an incident, compare old and new section numbers, or open a cited passage to check an answer. Students can turn a topic into a quiz and practise writing structured legal answers.

[Backend repository](https://github.com/MayankR-Codes/Vakalat-AI) · [Local setup](#run-locally) · [Vercel deployment](#deploy-on-vercel) · [Google sign-in](#google-sign-in)

![Indian law books on a library desk](frontend/public/library.webp)

## Explore the website

| Tool | What you can do | Route |
| --- | --- | --- |
| Offense Identifier | Describe a fictional incident by text or voice and review potentially relevant provisions. | `/app/offense` |
| Law Mapper | Compare selected IPC–BNS, CrPC–BNSS and IEA–BSA references in either direction. | `/app/law-map` |
| Law Tutor | Ask about an Act, follow up and inspect cited passages and PDF page references when available. | `/app/tutor` |
| Quiz Studio | Generate five practice questions, submit answers and review scores. | `/app/quiz` |
| IRAC Coach | Get feedback on Issue, Rule, Application and Conclusion. | `/app/irac` |
| History and Account | Filter past activity, revisit searches and check study access. | `/app/history`, `/app/account` |

Visitors can use Offense Identifier and Law Mapper without signing in. Law Tutor, Quiz Studio and IRAC Coach require an account with active study access. The backend controls access and source coverage. Some graded answers and feedback are stored in the current browser. See [Privacy](frontend/src/app/privacy/page.tsx) for details.

Use fictional examples and avoid confidential information. AI-generated answers can miss exceptions or cite incomplete material. Verify the applicable text on [India Code](https://www.indiacode.nic.in/) and consult a qualified lawyer for personal advice.

## How the frontend works

The application lives in **`frontend/`** and uses Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Radix UI and Lucide. The browser calls same-origin Next.js route handlers. Those handlers forward allowed requests to the separate FastAPI service and keep the backend token in an encrypted HttpOnly session cookie.

- [Pages and server routes](frontend/src/app) — public pages, workspace, API proxy and Google sign-in.
- [Components](frontend/src/components) — responsive navigation, authentication, history, recording and study tools.
- [API client and types](frontend/src/lib) — request handling, response contracts and session helpers.
- [Tests](frontend/tests) — Playwright browser and route tests.

## Run locally

Use Node.js 24 and npm. From PowerShell in the repository root, run:

```powershell
Set-Location frontend
npm.cmd ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Paste the generated value into `WEB_SESSION_KEY` in `.env.local` for a new setup. Keep an existing valid key to preserve sessions. Use `WEB_ORIGIN=http://localhost:3000` with the default command.

```powershell
npm.cmd run dev
```

Open [localhost:3000](http://localhost:3000). For port 3001, use `npm.cmd run dev -- --port 3001` and set `WEB_ORIGIN=http://localhost:3001`. Restart after changing environment variables. Use the same hostname in the browser because `localhost` and `127.0.0.1` are different origins.

The example connects to the Render API. To use a local FastAPI server, set `VAKALAT_API_BASE_URL=http://127.0.0.1:8000`. The landing page is available without the backend.

## Deploy on Vercel

1. Import [MayankR-Codes/Vakaalat-AI-Frontend](https://github.com/MayankR-Codes/Vakaalat-AI-Frontend) into Vercel. Use `main` for production.
2. Set **Root Directory** to **`frontend`**. Choose **Next.js** and Node.js **24.x**. Use `npm ci` for installation, `npm run build` for the build and the default Next.js output settings. Server routes require a server runtime.
3. Add the production variables below in Project Settings → Environment Variables. Replace the sample domain with your actual HTTPS production domain. If Vercel assigns a different domain after the first deploy, update the origin and redeploy.
4. Deploy, then configure the matching backend origin described below. Test on the canonical production domain. A preview URL needs its own matching frontend and backend configuration.

| Variable | Production value |
| --- | --- |
| `VAKALAT_API_BASE_URL` | `https://vakalat-backend.onrender.com` or your FastAPI origin, without `/api/v1` |
| `WEB_ORIGIN` | `https://your-project.vercel.app` with no path or trailing slash |
| `WEB_SESSION_KEY` | Generate a fresh 64-character hexadecimal key using the command above. Store it as a secret and keep it stable across deployments. |
| `ENABLE_LOCAL_ACTIVATION` | `false` |

Keep Google credentials, model keys and database URLs on the backend. Never commit `.env.local`. Rotating the session key signs users out.

**Uploads.** With Vercel system variables enabled, the build detects `VERCEL=1` and limits files to 4 MB to leave room for multipart data under the [default function request limit](https://vercel.com/docs/functions/limitations). Local builds allow 25 MB. Long AI requests also depend on the hosting plan's function duration and backend availability.

## Google sign-in

The Google OAuth client belongs to the backend. For the current Render service, register this exact authorized redirect URI in the Google web client:

```text
https://vakalat-backend.onrender.com/api/v1/auth/google/callback
```

On Render, set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (the callback above) and `GOOGLE_FRONTEND_ORIGIN` (the exact same value as Vercel's `WEB_ORIGIN`). Redeploy the backend after changes. Use a separate backend for concurrent local and production testing if only one frontend origin is allowed.

The frontend calls `POST /api/v1/auth/google/start` on FastAPI. Google returns to the backend callback, which redirects to `/api/auth/google/finish` on the website. Next.js redeems a single-use code via `POST /api/v1/auth/google/exchange`. Existing password users can sign in and choose **Account → Link Google** with the same email.

| Symptom | What to check |
| --- | --- |
| HTTP 400 mentioning origin before Google opens | Compare the browser origin, `WEB_ORIGIN` and `GOOGLE_FRONTEND_ORIGIN`, including scheme and port. |
| Google redirect URI mismatch | Compare the exact Render callback in Google and `GOOGLE_REDIRECT_URI`. |
| Missing Google route | Verify the deployed FastAPI version exposes start, callback and exchange. |
| Login expires immediately | Check HTTPS, the canonical domain and the session key across deployments. |

## Verification

Run from `frontend/`:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- google-route.spec.ts
npm.cmd run build
```

The route test mocks the backend. For browser tests, start the development server, install Chrome and set `$env:WEB_URL = "http://localhost:3000"` in a second PowerShell terminal to match the actual site. Run `npm.cmd test -- landing.spec.ts google.spec.ts`. Live AI tests require `LIVE_AI=1`, a disposable test environment and a compatible backend.

After deployment, check the mobile menu, a Law Mapper query, password sign-in, session persistence after refresh, Google sign-in, an attachment and sign-out. Confirm that signed-out visitors cannot access private history.
