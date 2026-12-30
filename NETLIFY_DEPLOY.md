# Deploying ECHOS to Netlify

## Option 1 (Recommended): Deploy via GitHub (Full App + AI Features)
1. Push this project to a GitHub repository.
2. In **Netlify**, click **Add new site → Import an existing project** and select the repo.
3. Netlify automatically reads `netlify.toml`:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Functions directory**: `netlify/functions` (serves `/api/*`)
4. Add environment variable under **Site configuration → Environment variables**:
   - `GEMINI_API_KEY` = your Gemini API key (required for `/api/ai/*` endpoints)
   - *(Optional)* `GEMINI_MODEL` = model override if your API key uses a specific model ID
5. Deploy the site.

## Option 2: Manual Static Deploy (Drag & Drop `dist/`)
1. Run `npm install && npm run build` locally.
2. Upload the generated `dist/` folder in **Netlify Drop** (`app.netlify.com/drop`).
   - `public/_redirects` is already copied into `dist/_redirects`, so all React routes (`/dashboard`, `/map`, `/report`, `/issues`, etc.) work on refresh.
   - Note: Static drag-and-drop deploys do not run serverless functions, so Gemini AI endpoints (`/api/ai/*`) require Option 1.

## Required Firebase Setup for Your Netlify Domain
1. Open **Firebase Console → Project `gen-lang-client-0415024485` → Build → Authentication → Settings → Authorized domains**.
2. Add your Netlify domain (e.g., `your-site.netlify.app`) so Google Sign-In works properly.
3. Make sure **Storage rules** from `storage.rules` are published in **Firebase Console → Build → Storage → Rules** if citizens will upload report photos.
