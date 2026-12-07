# JARVIS — Personal AI Chief of Staff

A private, AI-powered personal assistant for managing goals, freelance business, and Neolife network marketing operations.

## Features

- **Goal Management**: Hierarchical goals (yearly → quarterly → monthly → weekly → daily) with progress tracking
- **Freelance Pipeline**: 12-stage prospect pipeline, client management, project tracking, invoicing, payments
- **Neolife Operations**: Personal PV tracking (250/mo target), team member management, daily reporting
- **Gmail Integration**: Read inbox, draft emails with AI, strict approval-before-send
- **Calendar Integration**: Google Calendar sync, conflict detection, meeting prep
- **Voice Interface**: Natural speech-to-text and text-to-speech (PWA native)
- **Proactive Notifications**: Web push, in-app alerts for deadlines, follow-ups, targets
- **Dashboard**: Actionable overview with quick stats, today's focus, upcoming meetings
- **PWA**: Installable on mobile/desktop, offline-capable, push notifications

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript
- **Styling**: Tailwind CSS, Radix UI primitives
- **Database/Backend**: Supabase (PostgreSQL, Auth, Realtime, Storage)
- **Automation**: n8n (self-hosted) for workflows
- **AI**: OpenAI / Anthropic / OpenRouter / Gemini (provider-agnostic)
- **Voice**: Web Speech API (browser native) + ElevenLabs / OpenAI Realtime
- **Hosting**: Vercel (frontend) + Supabase (backend) + Render/Railway (n8n)

## Getting Started

### Prerequisites

- Node.js 20+
- Supabase account (free tier)
- pnpm or npm

### Installation

```bash
# Clone and install
cd jarvis
npm install

# Copy environment variables
cp .env.example .env.local
# Edit .env.local with your Supabase credentials

# Start Supabase locally (optional)
npx supabase start

# Run migrations
npx supabase db push

# Start development server
npm run dev
```

Open http://localhost:3000

### Supabase Setup

1. Create a new project at https://supabase.com/dashboard
2. Go to Settings → API to get your URL and anon key
3. Add them to `.env.local`
4. Run migrations: `npx supabase db push` (or apply via Supabase Dashboard SQL editor)

### Google OAuth Setup (for Gmail/Calendar)

1. Go to Google Cloud Console → APIs & Services → Credentials
2. Create OAuth 2.0 Client ID
3. Authorized redirect URIs: `http://localhost:3000/api/auth/google/callback`
4. Add Client ID and Secret to `.env.local`
5. Enable Gmail API and Calendar API

### PWA Icons

Generate icons at https://realfavicongenerator.net/ or similar:
- `/public/icon-192.png` (192x192)
- `/public/icon-512.png` (512x512)
- `/public/favicon.ico`
- `/public/apple-touch-icon.png`

## Project Structure

```
jarvis/
├── public/                 # Static assets, manifest, service worker
├── src/
│   ├── app/               # Next.js App Router pages
│   │   ├── api/           # API routes
│   │   ├── auth/          # Authentication pages
│   │   ├── goals/         # Goals management
│   │   ├── freelance/     # Freelance pipeline & projects
│   │   ├── neolife/       # Neolife tracking
│   │   ├── calendar/      # Calendar integration
│   │   └── settings/      # User preferences
│   ├── components/
│   │   ├── ui/            # Reusable UI components
│   │   ├── dashboard/     # Dashboard components
│   │   ├── goals/         # Goals components
│   │   ├── freelance/     # Freelance components
│   │   └── neolife/       # Neolife components
│   ├── lib/
│   │   ├── supabase/      # Supabase clients
│   │   └── utils.ts       # Utility functions
│   └── hooks/             # Custom React hooks
├── supabase/
│   ├── migrations/        # Database migrations
│   └── config.toml        # Local Supabase config
└── package.json
```

## Database Schema

Key tables (see `supabase/migrations/20240101000001_initial_schema.sql`):

- `user_preferences` - Timezone, notification settings, voice config
- `goals` - Hierarchical goals with progress tracking
- `tasks` - Daily/weekly actions linked to goals
- `habits` + `habit_entries` - Habit tracking with streaks
- `prospects` - 12-stage freelance pipeline
- `clients`, `projects`, `invoices`, `payments`, `expenses` - Business operations
- `neolife_personal_pv` - Monthly 250 PV target tracking
- `neolife_team_members` - Team member records
- `neolife_member_pv` - Individual member PV tracking
- `neolife_daily_reports` - Configurable daily reporting
- `email_threads`, `email_messages`, `email_drafts` - Gmail integration
- `calendar_events` - Google Calendar sync
- `notifications` - Proactive alerts
- `audit_logs` - All changes tracked

All tables have Row Level Security (RLS) - users only access their own data.

## Development

```bash
# Run dev server
npm run dev

# Type check
npm run lint

# Database operations
npm run db:push      # Push migrations to Supabase
npm run db:reset     # Reset local database
npm run db:types     # Generate TypeScript types from schema

# Build for production
npm run build
npm run start
```

## Deployment

### Vercel (Frontend)
1. Connect GitHub repo to Vercel
2. Add environment variables from `.env.example`
3. Deploy

### Supabase (Database)
1. Use hosted Supabase project
2. Run migrations via Dashboard or CLI
3. Enable Realtime for tables needing live updates

### n8n (Workflows)
1. Deploy n8n on Render/Railway/Fly.io (free tier)
2. Configure webhooks for scheduled jobs
3. Connect to Supabase via REST API

## Architecture Principles

1. **Modular AI**: Specialist modules (Goals, Freelance, Neolife, Gmail, Calendar) coordinated by AI Core
2. **Permission Levels**: Observe → Recommend/Prepare → Execute with explicit approval
3. **Deterministic Fallbacks**: Reminders, calculations, scheduled ops work without AI
4. **Data Integrity**: Structured records, audit trails, distinct actual/estimated/planned values
5. **Privacy First**: RLS, least-privilege OAuth scopes, user-controlled data

## License

Private project - not for distribution.