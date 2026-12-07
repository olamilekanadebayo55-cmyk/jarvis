# JARVIS — Fully Hosted Deployment Guide
## Zero Local Installation Required — Everything in Your Browser

---

## 🎯 Overview

| Component | Platform | Free Tier | Purpose |
|-----------|----------|-----------|---------|
| **Frontend** | Vercel | Unlimited personal | Next.js PWA, 24/7 HTTPS |
| **Database/Auth** | Supabase | 500MB DB, 1GB bandwidth | PostgreSQL, Auth, Realtime |
| **Workflows** | Render | 750 hrs/mo | n8n automation server |
| **AI** | OpenRouter | Pay-as-you-go | Model gateway (Claude, GPT, Gemini) |

**Total monthly cost: $0** (within free tiers)

---

## 📋 Prerequisites (Browser Only)

You need accounts on:
1. **GitHub** — github.com (for code repository)
2. **Vercel** — vercel.com (import from GitHub)
3. **Supabase** — supabase.com (database + auth)
4. **Render** — render.com (n8n hosting)
5. **OpenRouter** — openrouter.ai (AI API keys)

---

## 🚀 Step-by-Step Deployment

### Step 1: Create GitHub Repository (5 min)

1. Go to **github.com/new**
2. Repository name: `jarvis`
3. **Public** or **Private** (your choice)
4. **Don't** initialize with README, .gitignore, or license
5. Click **Create repository**

### Step 2: Upload Code to GitHub (5 min)

**Option A: GitHub Web Upload (Easiest)**
1. In your new repo, click **Add file** → **Upload files**
2. Drag the entire `jarvis` folder contents (from this package) into the browser
3. Wait for upload, then **Commit changes**

**Option B: GitHub Codespaces (If you prefer)**
1. In your repo, click **Code** → **Codespaces** → **Create codespace on main**
2. In terminal: `git clone https://github.com/YOUR_USERNAME/jarvis.git .`
3. Copy files, commit, push

### Step 3: Create Supabase Project (5 min)

1. Go to **supabase.com** → **New Project**
2. Organization: your account
3. Name: `jarvis`
4. Database password: **Generate and SAVE this** (you'll need it)
5. Region: Choose closest to you (e.g., **South Africa** for Lagos/WAT)
6. Click **Create new project** (takes ~2 min)

**Get your credentials:**
1. In Supabase Dashboard → **Settings** → **API**
2. Copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (keep secret!)

**Run migrations:**
1. Go to **SQL Editor** in Supabase Dashboard
2. Click **New query**
3. Copy **entire contents** of `supabase/migrations/20240101000001_initial_schema.sql`
4. Paste and **Run** (takes ~30 sec)
5. Verify: Go to **Table Editor** — you should see 30+ tables

**Configure Auth:**
1. **Authentication** → **Settings** → **Site URL**: `https://your-app.vercel.app`
2. **Redirect URLs**: Add `https://your-app.vercel.app/auth/callback`
3. **Providers**: Enable **Google** and **GitHub** (add OAuth credentials later)

### Step 4: Deploy to Vercel (5 min)

1. Go to **vercel.com** → **Add New Project**
2. Import your GitHub `jarvis` repo
3. Framework Preset: **Next.js** (auto-detected)
4. **Environment Variables** — Add these:

| Name | Value | Environment |
|------|-------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxx.supabase.co` | Production, Preview, Development |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJ...` | Production, Preview, Development |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJ...` | Production only |
| `NEXT_PUBLIC_APP_URL` | `https://your-app.vercel.app` | Production, Preview, Development |

5. Click **Deploy** (takes ~2 min)
6. Your app is live at `https://jarvis-xxx.vercel.app`

**Update Supabase with Vercel URL:**
1. Copy your Vercel deployment URL
2. In Supabase → **Authentication** → **Settings**
3. Update **Site URL** and **Redirect URLs** with your actual Vercel URL

### Step 5: Deploy n8n on Render (10 min)

1. Go to **render.com** → **New** → **Web Service**
2. Connect GitHub (or use **Public Git Repository**): `https://github.com/n8n-io/n8n`
3. Settings:
   - **Name**: `jarvis-n8n`
   - **Region**: Same as Supabase (e.g., **Frankfurt** for Africa proximity)
   - **Branch**: `main`
   - **Runtime**: `Docker`
   - **Dockerfile Path**: `./Dockerfile`
   - **Plan**: **Free** (750 hrs/mo)

4. **Environment Variables** (Add in Render dashboard):

| Key | Value |
|-----|-------|
| `N8N_BASIC_AUTH_ACTIVE` | `true` |
| `N8N_BASIC_AUTH_USER` | `admin` (or your choice) |
| `N8N_BASIC_AUTH_PASSWORD` | `strong-password-here` |
| `N8N_HOST` | `0.0.0.0` |
| `N8N_PORT` | `5678` |
| `N8N_PROTOCOL` | `https` |
| `N8N_EDITOR_BASE_URL` | `https://jarvis-n8n.onrender.com` |
| `WEBHOOK_URL` | `https://jarvis-n8n.onrender.com` |
| `GENERIC_TIMEZONE` | `Africa/Lagos` |
| `TZ` | `Africa/Lagos` |
| `DB_TYPE` | `postgresdb` |
| `DB_POSTGRESDB_HOST` | `your-supabase-host` (from Supabase Settings → Database) |
| `DB_POSTGRESDB_PORT` | `5432` |
| `DB_POSTGRESDB_DATABASE` | `postgres` |
| `DB_POSTGRESDB_USER` | `postgres` |
| `DB_POSTGRESDB_PASSWORD` | `your-supabase-db-password` |
| `DB_POSTGRESDB_SSL_MODE` | `require` |

5. Click **Create Web Service** (takes ~5-10 min to build)
6. Your n8n is live at `https://jarvis-n8n.onrender.com`
7. Log in with your `N8N_BASIC_AUTH_USER` / `N8N_BASIC_AUTH_PASSWORD`

**Important:** Free tier spins down after 15 min inactivity. First request takes ~30 sec to wake up. For 24/7 uptime, upgrade to **Starter ($7/mo)**.

### Step 6: Get AI API Keys (5 min)

**OpenRouter (Recommended — one key for all models):**
1. Go to **openrouter.ai** → **Keys** → **Create Key**
2. Copy key → `OPENROUTER_API_KEY`

**Optional — Direct providers:**
- **Anthropic**: console.anthropic.com → API Keys
- **OpenAI**: platform.openai.com → API Keys
- **Google Gemini**: aistudio.google.com → API Keys

Add to **Vercel Environment Variables** (Production only):
| Name | Value |
|------|-------|
| `OPENROUTER_API_KEY` | `sk-or-v1-...` |
| `ANTHROPIC_API_KEY` | `sk-ant-...` (optional) |
| `OPENAI_API_KEY` | `sk-...` (optional) |
| `GEMINI_API_KEY` | `...` (optional) |

### Step 7: Google OAuth for Gmail/Calendar (Optional, 10 min)

1. **Google Cloud Console** → **New Project** → `jarvis`
2. **APIs & Services** → **Library** → Enable:
   - Gmail API
   - Google Calendar API
3. **Credentials** → **Create Credentials** → **OAuth Client ID**
   - Application type: **Web application**
   - Authorized redirect URIs:
     - `https://your-app.vercel.app/api/auth/google/callback`
4. Copy **Client ID** and **Client Secret**
5. Add to **Vercel Environment Variables**:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REDIRECT_URI=https://your-app.vercel.app/api/auth/google/callback`
6. In **Supabase** → **Authentication** → **Providers** → **Google**: Add same Client ID/Secret

### Step 8: Web Push Notifications (Optional, 5 min)

1. In browser console on your deployed app:
   ```javascript
   // Run once to generate VAPID keys
   // Or use: npx web-push generate-vapid-keys (locally)
   ```
2. Or generate at: **https://vapidkeys.com/**
3. Add to **Vercel Environment Variables**:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT=mailto:your-email@example.com`

---

## ✅ Verification Checklist

After deployment, verify each:

| Component | Test | Expected |
|-----------|------|----------|
| **Vercel App** | Visit `https://your-app.vercel.app` | Login page loads |
| **Supabase Auth** | Sign up with email | Account created, redirect to dashboard |
| **Dashboard** | After login | Stats cards, sidebar, quick actions visible |
| **Database** | Supabase Table Editor | 30+ tables with RLS enabled |
| **n8n** | Visit `https://jarvis-n8n.onrender.com` | n8n editor loads, login works |
| **Google OAuth** | Settings → Connect Google | Redirects to Google, returns to app |
| **PWA** | Chrome → Install JARVIS | Installs as app, works offline |

---

## 🔧 Ongoing Management

### Environment Variables
- **Vercel**: Project → Settings → Environment Variables
- **Render**: Service → Environment
- **Supabase**: Settings → API (keys), Auth → Providers (OAuth)

### Database Changes
1. Create new migration file in `supabase/migrations/`
2. Apply via Supabase Dashboard → SQL Editor
3. Or: `npx supabase db push` (if you install CLI later)

### n8n Workflows
1. Access `https://jarvis-n8n.onrender.com`
2. Create workflows for:
   - Daily task reminders (cron: `0 7 * * *`)
   - Weekly review prompt (cron: `0 19 * * 0`)
   - Daily report reminder (cron: `0 20 * * *`)
   - Payment overdue checks
   - PV behind target alerts

### Monitoring
- **Vercel**: Analytics, Function logs, Speed insights
- **Supabase**: Dashboard → Logs, Database → Advisors
- **Render**: Service → Logs, Metrics

---

## 💰 Cost Summary (Monthly)

| Service | Free Tier Limit | Expected Usage | Cost |
|---------|-----------------|----------------|------|
| Vercel | 100 GB bandwidth | ~5 GB | $0 |
| Supabase | 500 MB DB, 2 GB bandwidth | ~100 MB | $0 |
| Render n8n | 750 hrs/mo | 720 hrs (24/7) | $0* |
| OpenRouter | Pay per request | ~$5-10/mo | ~$5-10 |
| **Total** | | | **~$5-10/mo** |

*Render free tier spins down after inactivity. For true 24/7 without cold starts: **$7/mo Starter plan**.

---

## 🆘 Troubleshooting

| Issue | Solution |
|-------|----------|
| Vercel build fails | Check build logs → usually missing env vars |
| Supabase auth redirect error | Verify Site URL and Redirect URLs match Vercel URL exactly |
| n8n won't start | Check Render logs → usually DB connection string wrong |
| PWA not installing | Must be HTTPS (Vercel provides), manifest.json valid |
| Google OAuth blocked | Add `https://your-app.vercel.app` to authorized domains in Google Cloud |

---

## 📞 Support

- **Vercel Docs**: vercel.com/docs
- **Supabase Docs**: supabase.com/docs
- **Render Docs**: render.com/docs
- **n8n Docs**: docs.n8n.io
- **Next.js Docs**: nextjs.org/docs

---

## 🎉 You're Live!

Once all steps complete, you have:
- ✅ **JARVIS** at `https://your-app.vercel.app` (24/7, global CDN)
- ✅ **Database** at Supabase (backups, point-in-time recovery)
- ✅ **Automation** at n8n (scheduled workflows, webhooks)
- ✅ **AI** via OpenRouter (Claude, GPT-4, Gemini, all models)
- ✅ **PWA** installable on phone/desktop
- ✅ **Push notifications** via web push

**No code on your computer. No terminal. No local servers. Everything hosted.**