# Deploying ECHOS to Vercel

## Steps to Publish
1. Push this project to a **GitHub** repository (or download/upload it via the Vercel CLI).
2. In **Vercel**, click **Add New → Project** and import your repository.
3. Vercel automatically reads `vercel.json`:
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **API Routes**: `/api/*` is served by the serverless function at `api/index.ts` (using shared routes in `api/_lib/handler.ts`)
   - **SPA Routing**: All client routes (`/dashboard`, `/map`, `/report`, `/issues`, `/admin`, etc.) rewrite cleanly to `/index.html`
4. Open **Project Settings → Environment Variables** and add:
   - **`GEMINI_API_KEY`** = your *fresh* Gemini API key (rotate any key that was pasted into chat)
   - *(Optional)* **`GEMINI_MODEL`** = model ID override if needed
   - Apply it to **Production** (and **Preview** if you want AI features on preview subdomains too).
5. Click **Deploy** (or **Redeploy** if you added the env var after the first deploy).

## Required Firebase Setup for Your Vercel Subdomain
1. Open **Firebase Console → Project `gen-lang-client-0415024485` → Build → Authentication → Settings → Authorized domains**.
2. Add your Vercel domain (e.g., `your-project.vercel.app`) and any custom subdomain so Google Sign-In works.
3. If citizens upload report photos, make sure `storage.rules` is published in **Firebase Console → Build → Storage → Rules**.

## Quick Verification After Deploy
- Visit `https://<your-vercel-domain>/api/health` — it should return `{"ok":true,...,"hasGeminiKey":true}`.
- Open `/report`, `/map`, and `/dashboard` directly and refresh to confirm SPA routing and AI features work.
