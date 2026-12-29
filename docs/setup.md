# HackIEEE 2027 — Login & Participant Portal Setup Guide (`setup.md`)

Complete engineering setup and architecture guide for configuring **Supabase**, **Upstash Redis**, **Resend HTTPS Email**, **Authentication (JWT + Google OAuth + Recovery)**, **Backend APIs**, and the **`shadcn/ui` Frontend Portal**.

---

## 1. Prerequisites & Dependencies

The Login & Participant Portal relies on the following installed packages (see `package.json`):
- **Core Framework**: `next` (`16.4.3`), `react` (`19.2.8`), `typescript`, `zod` (`^4.6.7`)
- **Supabase Auth & DB**: `@supabase/supabase-js`, `@supabase/ssr`
- **Caching & Rate Limiting**: `@upstash/redis`, `@upstash/ratelimit`
- **Transactional Email**: `resend` (HTTPS REST API — zero SMTP)
- **UI Primitives (`shadcn/ui` + Radix)**: `@radix-ui/react-avatar`, `react-label`, `react-select`, `react-separator`, `react-switch`, `react-tabs`, `lucide-react`, `tailwindcss` v4

Install dependencies locally with:
```bash
npm install
```

---

## 2. Environment Variables Setup (`.env.local` & Vercel)

Copy `.env.local.example` to `.env.local` and configure every section below. Never commit `.env.local` to Git.

```env
# ── 1. Supabase (Required) ──
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # Server-only secret! Never prefix with NEXT_PUBLIC_

# ── 2. Upstash Redis Cache & Rate Limiter (Recommended for Prod / 400+ Scale) ──
UPSTASH_REDIS_REST_URL=https://your-redis-instance.upstash.io
UPSTASH_REDIS_REST_TOKEN=your_upstash_rest_token_here

# ── 3. Transactional Email (Resend HTTPS API — Zero SMTP) ──
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=HackIEEE <noreply@ieeenirma.org>
RESEND_REPLY_TO=deep@computer.org

# ── 4. Google OAuth 2.0 ──
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...

# ── 5. Feature Flags & Portal Controls ──
AUTH_NAV_MODE=both                 # "both" | "registration_only" | "login_only" | "none"
IS_REGISTRATION_ACTIVE=true
NEXT_PUBLIC_PROBLEM_STATEMENT_DATE=2026-12-20T00:00:00+05:30
# NEXT_PUBLIC_TEAM_LOCK_DATE=2026-12-21T00:00:00+05:30
# TEAM_MIN_SIZE=1
# TEAM_MAX_SIZE=4
```

> **Important Flag Behavior (`app/flags.ts`)**:
> `/login`, `/forgot-password`, `/reset-password`, and `/portal` all return **custom 404 Not Found** whenever `AUTH_NAV_MODE` is `"registration_only"` or `"none"`. To test or run the Login & Participant Portal live, set `AUTH_NAV_MODE=both` (while registrations are open) or `AUTH_NAV_MODE=login_only` (after registration closes).

---

## 3. Everything You Must Configure in Supabase

### 3.1 Execute Database Schemas (In Order)
Open **Supabase Dashboard → SQL Editor → New Query** and run:
1. `supabase/schema.sql` — Creates `public.registrations`, indexes, and base policies *(already executed for existing projects; do not alter its columns or types)*.
2. `supabase/admin-schema.sql` — Creates `public.admin_users` whitelist & enables Realtime for `registrations`.
3. `supabase/teams-schema.sql` — Creates the Portal & Team Formation tables, triggers, atomic RPCs, RLS policies, and Realtime setup:
   - **Tables**:
     - `public.participant_accounts` (`auth_user_id` PK ↔ `registration_row_id` UNIQUE ↔ `registration_id`)
     - `public.teams` (`team_code`, `name` case-insensitive unique index, `description`, `track_preference`, `leader_registration_row_id`, denormalized `leader_name`, `leader_university`, `member_count`, `max_members`, `is_recruiting`, `is_locked`)
     - `public.team_members` (`team_id`, `registration_row_id` UNIQUE enforcing 1 team per user, `role` in `'leader' | 'member'`)
     - `public.team_invites` (`team_id`, `inviter_registration_row_id`, `invitee_email`, `invitee_registration_row_id`, `direction` in `'invite' | 'request'`, `status` in `'pending' | 'accepted' | 'declined' | 'revoked' | 'expired'`, partial unique index preventing duplicate pending rows)
   - **Trigger**: `trg_sync_team_member_count` (`sync_team_member_count()`) automatically recalculates `teams.member_count` on `INSERT`/`DELETE` in `team_members`.
   - **Atomic `SECURITY DEFINER` RPCs**:
     - `create_team_with_leader(...)`
     - `accept_team_invite(...)` (uses `SELECT ... FOR UPDATE` row locks to eliminate race conditions on the 4th slot)
     - `leave_or_disband_team(...)` (handles leaving, kicking, leader auto-promotion, and team disbanding)

**Quick SQL Verification Check** (run in SQL Editor after executing `supabase/teams-schema.sql`):
```sql
SELECT schemaname, tablename
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime';
-- Expected: includes `registrations` and `team_invites`
```

### 3.2 Authentication URL Configuration
Go to **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL**: `https://hack.ieeenirma.org` (or your Vercel production domain)
- **Redirect URLs** (add all environments):
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/auth/callback?next=/portal`
  - `http://localhost:3000/auth/callback?next=/reset-password`
  - `https://hack.ieeenirma.org/auth/callback`
  - `https://*.vercel.app/auth/callback` (optional, for preview branches)

### 3.3 Authentication Providers
Go to **Supabase Dashboard → Authentication → Sign In / Providers**:
1. **Email Provider**:
   - Ensure **Email** is **Enabled**.
   - Password creation during `/register` (`supabase.auth.admin.createUser`) sets `email_confirm: true` automatically so verified registrants can log in immediately.
2. **Google OAuth Provider**:
   - In **Google Cloud Console → APIs & Services → Credentials**, create an **OAuth 2.0 Web Client**:
     - Authorized JavaScript origins: `http://localhost:3000`, `https://hack.ieeenirma.org`
     - Authorized redirect URI: `https://<your-project-id>.supabase.co/auth/v1/callback`
   - Paste the **Client ID** and **Client Secret** into **Supabase → Authentication → Providers → Google** and toggle **Enabled**.
3. **GitHub OAuth Provider** *(optional, already wired in `/login`)*:
   - Create a GitHub OAuth App with Authorization callback URL `https://<your-project-id>.supabase.co/auth/v1/callback` and paste Client ID & Secret into **Supabase → Providers → GitHub**.

### 3.4 Zero-SMTP Password Recovery & Google OAuth
`/api/auth/forgot-password` generates recovery tokens using `supabaseAdmin.auth.admin.generateLink({ type: "recovery" })` and dispatches them over HTTPS via **Resend** (`services/email.ts`), bypassing SMTP entirely. In addition, participants can sign in directly with **Google OAuth** on `/forgot-password` or `/login` and set a password inside `/portal` (`Change Password`) without needing any email.

---

## 4. How Upstash Redis Cache & Rate Limiting Is Integrated

Configured in **`app/lib/redis.ts`** using `@upstash/redis` (HTTP REST — zero TCP connection pooling overhead in Vercel Serverless functions) and `@upstash/ratelimit`.

### 4.1 Setting Up Upstash Redis
1. Sign in to [console.upstash.com](https://console.upstash.com) and create a **Redis Database** (Free Tier gives 500k commands/month; choose the region closest to your Vercel deployment, e.g., `ap-south-1` Mumbai or `us-east-1`).
2. Copy **UPSTASH_REDIS_REST_URL** and **UPSTASH_REDIS_REST_TOKEN** into `.env.local` and Vercel Project Environment Variables.
3. **Zero-Config Local Fallback**: If Upstash variables are unset locally, `app/lib/redis.ts` automatically falls back to Next.js `unstable_cache` (with `revalidateTag`) and an in-memory sliding-window rate limiter so local development never crashes.

### 4.2 Cache Architecture & Invalidations
```
GET /api/teams
  ├── 1. Read Redis key: `hackieee:teams:directory:v1` (TTL: 120s)
  │     └── Cache Hit -> Returns JSON in <10ms (0 Supabase DB queries)
  └── 2. Cache Miss -> Queries `public.teams WHERE is_recruiting = true AND is_locked = false`
        └── Stores result in Redis (`EX 120`) + Next.js Data Cache (`tag: "teams-directory"`)

Mutations (POST /api/teams, PATCH /api/teams/[id], POST /api/teams/[id]/leave, POST /api/invites/[id]/respond accept)
  └── Calls `invalidateTeamsDirectoryCache(teamId)`
        ├── `revalidateTag("teams-directory", "max")`
        └── `redis.del("hackieee:teams:directory:v1")`
```

### 4.3 Distributed Rate Limiters (`checkRateLimit`)
| Bucket | Scope Identifier | Limit / Window | Protected Endpoint |
| :--- | :--- | :--- | :--- |
| `reset` | `ip:<ip>` & `mail:<email>` | 10/15m (IP), 3/15m (email) | `POST /api/auth/forgot-password` |
| `team-create` | `registration_row_id` | 5 / 15m | `POST /api/teams` |
| `invite` | `team_id` | 12 / 1h | `POST /api/invites` |
| `join-request` | `registration_row_id` | 10 / 1h | `POST /api/teams/[id]/join-request` |

---

## 5. Authentication & Session Flow

### 5.1 New Registrations (`Step1Personal.tsx` → `/api/register`)
1. `Step1Personal.tsx` collects `formData.password` (`8–72` chars, validated in `app/lib/registration-schema.ts`).
2. `POST /api/register` strips `password` from `parsed.data` before writing to `.data/registrations.json` and `public.registrations.data` (no plaintext password is ever saved in Postgres or files).
3. On successful registration upsert, `supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true })` provisions the Supabase Auth user and links `public.participant_accounts`.

### 5.2 Login & OAuth (`/login` → `/auth/callback` → `/portal`)
- **Email + Password**: `supabase.auth.signInWithPassword({ email, password })` writes signed `httpOnly` JWT cookies via `@supabase/ssr`.
- **Google / GitHub OAuth**: Initiates PKCE OAuth with `redirectTo: ${origin}/auth/callback?next=/portal`.
- **`app/auth/callback/route.ts`**:
  - Sanitizes `next` via `safeNextPath()` (prevents Open Redirect attacks).
  - Exchanges `?code=` (`exchangeCodeForSession`) for OAuth logins, or verifies `?token_hash=&type=recovery` (`verifyOtp`) for password reset links.

### 5.3 Password Recovery (`/forgot-password` → `/reset-password`)
- Bridges **legacy registrants** (registered before password persistence was wired into `auth.users`) as well as anyone who forgot their password:
  1. User submits registered email on `/forgot-password`.
  2. `POST /api/auth/forgot-password` rate-limits the request, checks `public.registrations` (`email` or `college_email`), silently returns a generic `200 OK` if not found (preventing email enumeration), creates a placeholder `auth.users` row if missing, generates a recovery `hashed_token` via `supabaseAdmin.auth.admin.generateLink({ type: "recovery" })`, and dispatches the link via **Resend** (`services/email.ts`). Alternatively, participants can click **Continue Directly with Google** on `/forgot-password` to sign in without email and set a password in `/portal`.
  3. Clicking the link validates `token_hash` in `/auth/callback` and lands on `/reset-password`, which sets the new password via `supabase.auth.updateUser({ password })`.

### 5.4 Server-Side JWT Guard (`app/lib/portal-auth.ts`)
Every protected route calls `requireVerifiedParticipant(req)`:
1. Reads the JWT from `httpOnly` SSR cookies (`getSupabaseSSRClient()`) or `Authorization: Bearer <token>`.
2. Cryptographically validates the JWT with **`supabase.auth.getUser()`** (never trusts unverified cookies or body `email`/`userId` fields).
3. Matches `user.email` against `public.registrations` (`email` OR `college_email`, case-insensitive). Unregistered OAuth users receive `403 NOT_REGISTERED`.
4. Lazily syncs `public.participant_accounts` so browser-side Supabase Realtime RLS policies work seamlessly.

---

## 6. Backend API Endpoints Reference (`app/api/`)

All API routes enforce `isLoginOpen()` gating and use Node.js runtime compatibility for Supabase Admin SDK & Resend.

| Endpoint | Method | Auth | Purpose & Cache Behavior |
| :--- | :--- | :--- | :--- |
| `/api/register` | `POST` | Public (`isRegistrationOpen()`) | Validates 5-step registration, strips password before DB insert, provisions `auth.users`, sends confirmation email via Resend. |
| `/api/auth/forgot-password` | `POST` | Public (`isLoginOpen()` + Rate-Limited) | Bridges legacy registrants to `auth.users`, generates recovery token, dispatches Resend email. |
| `/api/portal/me` | `GET` | Strict JWT + Registered | Returns verified `participant`, current `team` (with verified `members`, `outgoingInvites`, `incomingJoinRequests`), `incomingInvites` (`"You Have Been Invited"`), `myJoinRequests`, and `timeline` lock status. |
| `/api/teams` | `GET` | Strict JWT + Registered | Serves Upstash Redis / Next.js cached recruiting teams (`cacheSource: "redis" \| "nextjs-cache"`), filtered in memory by `?q=` and `?track=`. |
| `/api/teams` | `POST` | Strict JWT + Unlocked + Rate-Limited | Calls `create_team_with_leader` RPC, optionally dispatches up to 3 initial `inviteEmails`, invalidates directory cache. |
| `/api/teams/[id]` | `PATCH` | Strict JWT + Leader + Unlocked | Updates team `name`, `title`, `avatar`, `description`, `track_preference`, `is_recruiting`, invalidates directory cache. |
| `/api/teams/[id]/leave` | `POST` | Strict JWT + Member/Leader + Unlocked | Calls `leave_or_disband_team` RPC (leave self, leader kick `targetRegistrationRowId`, or `disband: true`), invalidates directory cache. |
| `/api/teams/[id]/join-request` | `POST` | Strict JWT + Un-teamed + Unlocked | Sends a `direction: "request"` row to `team_invites` notifying the team leader. |
| `/api/invites` | `POST` | Strict JWT + Leader + Unlocked + Rate-Limited | Validates target email, enforces max 10 active outgoing invites, inserts `team_invites` (triggering live Realtime), optionally sends Resend email alert. |
| `/api/invites/[id]/respond` | `POST` | Strict JWT + Authorized Actor + Unlocked | `accept` runs atomic `accept_team_invite` RPC + invalidates directory cache; `decline` / `revoke` updates invite status cleanly. |

---

## 7. Frontend & Component Architecture

### 7.1 Pages & Server Gate Layouts
- **`app/login/layout.tsx` & `app/login/page.tsx`**: Gated by `isLoginOpen()`. Supports Email + Password, Google OAuth, GitHub OAuth, and links to `/forgot-password`.
- **`app/forgot-password/layout.tsx` & `app/forgot-password/page.tsx`**: Gated by `isLoginOpen()`. Requests password recovery / first-time account activation link.
- **`app/reset-password/layout.tsx` & `app/reset-password/page.tsx`**: Gated by `isLoginOpen()`. Verifies recovery session and saves new password.
- **`app/portal/layout.tsx` & `app/portal/page.tsx`**: Gated by `isLoginOpen()`. Hydrates participant profile & available teams, subscribes to **Supabase Realtime** `postgres_changes` on `public.team_invites` (zero polling), handles `NOT_REGISTERED` states, and renders 3 shadcn Tabs (`My Team`, `Available Teams`, `My Hackathon Pass`).
- **`app/components/Navbar.tsx`**: Automatically suppresses the landing header bar on `/register`, `/login`, `/forgot-password`, `/reset-password`, and `/portal`.

### 7.2 Portal Subcomponents (`app/components/portal/`)
- **`types.ts`**: Shared interfaces (`VerifiedParticipant`, `TeamMemberRow`, `OutgoingInviteRow`, `IncomingInviteRow`, `ActiveTeamDetails`, `PortalMePayload`).
- **`InviteNotifications.tsx`**: Renders live `"You Have Been Invited"` alert cards with Accept & Decline controls.
- **`MyTeamPanel.tsx`**: Renders the **Create Team** workflow when solo (with track selector, recruiting switch, and initial comma-separated invite emails) or the active **Team Workspace** (verified member `Table`, `Avatar` initials, Edit Info `Dialog`, Leave/Disband `Dialog`, Invite Teammate form, Revoke Outgoing Invites, Approve/Decline Incoming Join Requests).
- **`AvailableTeamsDirectory.tsx`**: Searchable & track-filterable directory of recruiting teams (`member_count < 4`) with Redis cache badge and `"Request to Join"` modal (`Dialog`).

### 7.3 `shadcn/ui` Components Used (`components/ui/`)
Installed via the `@shadcn` MCP registry:
- `alert.tsx`, `avatar.tsx`, `badge.tsx`, `button.tsx`, `card.tsx`, `dialog.tsx`, `input.tsx`, `label.tsx`, `select.tsx`, `separator.tsx`, `skeleton.tsx`, `switch.tsx`, `table.tsx`, `tabs.tsx`, `textarea.tsx`

### 7.4 Email Services (`services/`)
- **`services/email.ts`**: Exports `sendRegistrationConfirmationEmail`, `sendTeamInviteEmail`, `sendPasswordRecoveryEmail`, and `sendBulkEmails`. Uses the **Resend HTTPS API** (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`) with zero SMTP or Nodemailer dependencies.
- **`services/templates/team-invite.ts`**: Dune-themed HTML invite notification email linking straight to `/portal`.
- **`services/templates/password-recovery.ts`**: Dune-themed HTML recovery email with single-use `/auth/callback?token_hash=...` button.

---

## 8. Post-Setup Verification Checklist

1. **Database & Realtime**: Run `supabase/teams-schema.sql` and confirm `team_invites` appears in `supabase_realtime` publication.
2. **Build Verification**:
   ```bash
   npm run build
   ```
   Confirm `0` TypeScript/build errors and verify `/login`, `/forgot-password`, `/reset-password`, `/portal`, and all `/api/teams/*`, `/api/invites/*`, `/api/portal/me` routes appear cleanly in the build manifest.
3. **End-to-End Smoke Test**:
   - Set `AUTH_NAV_MODE=both` in `.env.local` and run `npm run dev`.
   - Register a new test participant at `/register` with a password → verify login works at `/login` → lands in `/portal`.
   - Test `/forgot-password` for an existing registrant without a prior password → confirm Resend recovery email arrives (or test direct Google Sign-In) → set new password at `/reset-password`.
   - Create a team in `/portal`, invite a second registered test email, verify `"You Have Been Invited"` pops in live on the second session without page refresh, accept invite, and confirm `GET /api/teams` updates `member_count` cleanly.
