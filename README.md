# Vakalat AI frontend

The Next.js application lives in `frontend/`. The example configuration connects to the [deployed Vakalat API](https://vakalat-backend.onrender.com). To run the [backend](https://github.com/MayankR-Codes/Vakalat-AI) locally, set `VAKALAT_API_BASE_URL=http://127.0.0.1:8000` in `frontend/.env.local`.

## Run locally

Use Node.js 22 or 24. From the workspace root on Windows:

```powershell
Set-Location frontend
npm.cmd ci
Copy-Item .env.example .env.local
node -p "require('crypto').randomBytes(32).toString('hex')"
```

If `.env.local` already exists, edit it in place. Set `WEB_SESSION_KEY` to the generated value, `VAKALAT_API_BASE_URL` to the running backend origin, and `WEB_ORIGIN` to the exact browser origin. Use `http://localhost:3000` for the default local frontend URL. Keep model and database credentials in the backend's environment.

```powershell
npm.cmd run dev
```

Open [the local site](http://localhost:3000). The landing page and navigation are available before an API is connected. Account, analysis, tutor, mapping, quiz, and grading actions require the API.

## Integration

The web route handler forwards allowlisted requests to `VAKALAT_API_BASE_URL` under `/api/v1`. It manages the web session cookie and forwards the backend bearer token server-side. The frontend expects the response shapes in `frontend/src/lib/types.ts`. Compare those shapes and the route allowlist with your backend's OpenAPI schema when integrating.

For deployment, set `WEB_ORIGIN` to the site’s HTTPS origin and set `VAKALAT_API_BASE_URL` to the backend address reachable from Next.js. Use a fresh session key and leave `ENABLE_LOCAL_ACTIVATION=false`.

## Google sign-in through Render

Create a Web application client in Google Auth Platform. Register this exact
authorized redirect URI for the Render deployment.

```text
https://vakalat-backend.onrender.com/api/v1/auth/google/callback
```

Configure the backend service on Render with `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (the URL above) and
`GOOGLE_FRONTEND_ORIGIN=http://localhost:3000` for local development.
The frontend uses its existing `WEB_SESSION_KEY`, `WEB_ORIGIN` and
`VAKALAT_API_BASE_URL`. The backend origin setting for the frontend must
match `WEB_ORIGIN` exactly. Use the HTTPS website origin on both sides in
production. Use separate deployments for simultaneous local and production
origins. No Google secret belongs in the Next.js environment.

After deploying the backend, select Continue with Google from Sign in or
Create account. Existing password users sign in normally and choose Link
Google in Account using the same email. Google redirects to FastAPI, which
returns a single-use code to `/api/auth/google/finish` on the website.
Next.js redeems it server-side and sets the usual HttpOnly session cookie.

## Checks

From `frontend/`, run `npm run lint`, `npm run typecheck`, and `npm run build`. Run `npm test -- landing` with Next.js running and Chrome installed to test the landing page without the API. The full browser suite requires a compatible backend. Tests marked live also require `LIVE_AI=1`, a disposable test account environment, and a backend that explicitly supports local test activation.
