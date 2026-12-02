# HackIEEE 2027: Participant Login Portal & Team Formation Blueprint

> **Document Type:** Master Implementation Reference & Engineering Proposal  
> **Target Routes:** `/login`, `/forgot-password`, `/reset-password`, `/portal`  
> **Scale Target:** 400+ Participants (~100–150 Teams)  
> **Design Theme:** HackIEEE Dune Obsidian (`#0b0906`, `#140e0a`, sand gold `#f8cf96`, spice `#e2822f`)

---

## 1. Goal Description
Build a secure, low-cost, high-concurrency **Participant Login Portal (`/portal`)** for HackIEEE 2027 that lets registered attendees:
1. **Authenticate securely** using their registered **Email + Password** (stored in Supabase `auth.users` via cryptographic JWT sessions), or via **Google / GitHub OAuth** fallback, plus a **Forgot Password / Set Password** recovery flow.
2. **Form & Manage Teams**: Create a team (name, description, track, recruiting toggle), invite teammates by email, receive instant in-portal `"You have been invited"` notifications, and browse cached **Available Teams & Leaders**.
3. **Scale cleanly to 400+ participants** with strict security (zero username-only login, zero PII leakage, atomic race-condition locks) and minimal API/email costs.

---

## 2. Critical Codebase Findings (Bugs & Gaps Discovered)

> **Critical Bug Found in Registration Password Field (`app/components/registration/Step1Personal.tsx`)**  
> Inspection of `Step1Personal.tsx` (lines 34–35 and 176–206) shows that the registration form **already displays a Password input** (`"Requires at least 8 symbols"`), **but it only writes to local React state `passwordValue` (`useState("")`)**.
> - It is **not** part of `RegistrationFormData` in `app/lib/registration-schema.ts`.
> - It is **not** sent to `app/api/register/route.ts`, and **no `auth.users` record is created** during registration.
> - **Impact**: Both existing registrants (IDs 1–25+) and new registrants currently cannot sign in with their password on `/login`. Fixing this wiring + providing a **"Forgot / Set Password"** flow for existing registrants is mandatory.

Other codebase findings:
- **`app/login/page.tsx`** already calls `supabase.auth.signInWithPassword` and `signInWithOAuth` (`google`, `github`), currently redirecting to `/` because `/portal` does not exist yet.
- **`app/flags.ts`** already automates post-24h registration cutoff by downgrading `AUTH_NAV_MODE` from `"both"` → `"login_only"`, naturally keeping `/login` and `/portal` accessible after registrations close.
- **`AGENTS.md` constraint**: `public.registrations` columns/types **must never be altered**, and all SQL scripts must reside strictly inside `supabase/`.

---

## 3. Tech Stack & Cache Tags Reference

| Layer | Technology / Service | Purpose |
| :--- | :--- | :--- |
| **Framework & UI** | **Next.js 16 (App Router, Turbopack)**, **React 19**, **TypeScript 5**, **Tailwind CSS v4**, **Lucide Icons** | Server-gated layouts, API routes, responsive Dune UI |
| **Validation** | **Zod v4** | Strict runtime schema validation for auth, team creation, invites |
| **Auth & Sessions** | **Supabase Auth + `@supabase/ssr`** (Cryptographic **JWT** in `httpOnly` cookies) | Email/Password, Google OAuth, GitHub OAuth, Password Recovery |
| **Database** | **Supabase PostgreSQL** + **Row Level Security (RLS)** + **PL/pgSQL RPCs** | Relational data, triggers (`member_count`), atomic locks (`FOR UPDATE`) |
| **Live Notifications** | **Supabase Realtime (WebSockets)** | Instant `"You have been invited"` updates without API polling |
| **Distributed Cache & Rate Limiter** | **Upstash Redis** (`@upstash/redis`, `@upstash/ratelimit`) + **Next.js `unstable_cache`** | Shared cross-lambda directory cache + brute-force & invite spam protection |
| **Transactional Email** | **Nodemailer** (via SMTP relay: **Google Workspace / Gmail SMTP**, **Brevo SMTP**, or **AWS SES SMTP**) + Supabase Custom SMTP | Registration receipts, Password Resets, and Team Invite emails |

### Cache Keys & Next.js Cache Tags Used
- **Redis Keys**:
  - `hackieee:teams:directory:v1` — Serialized JSON of open teams (`TTL: 120s`, immediately deleted/refreshed on team mutations)
  - `hackieee:rl:login:<ip>` — Login rate limit (`10 attempts / 15 min`)
  - `hackieee:rl:reset:<email>` — Forgot-password email rate limit (`3 requests / hour`)
  - `hackieee:rl:invite:<team_id>` — Invite send rate limit (`10 invites / hour / team`)
- **Next.js `revalidateTag` / `unstable_cache` Tags**:
  - `"teams-directory"` — Invalidated whenever any team is created, updated, joined, left, or disbanded.
  - `"team:<team_id>"` — Per-team roster cache tag invalidated on member/invite state changes.

---

## 4. Deep Architectural Decisions & Trade-offs

### A. Why Redis (Upstash) + Postgres + Realtime Works Best for 400 Participants
1. **Throughput Reality Check**: For 400 participants (~80–150 teams, ~35 KB JSON payload), Next.js `unstable_cache` alone handles basic reads. **However**, Vercel's `unstable_cache` is regional and cannot rate-limit mutations.
2. **Why Upstash Redis (HTTP Serverless Redis — Free Tier: 500k commands/month) is worth adding**:
   - **Shared Single-Source Cache**: Every Vercel Serverless Function reads `hackieee:teams:directory:v1` in `<10 ms`, reducing Supabase team-directory queries by **~95%+**.
   - **Rate Limiting (`@upstash/ratelimit`)**: Protects `/login`, `/api/auth/forgot-password`, and `/api/invites` from brute-force guesses and spam that would burn your daily email quota.
   - **Zero Connection Overhead**: Uses HTTPS REST (`@upstash/redis`), avoiding TCP connection exhaustion in serverless functions.
3. **Combined with Postgres Triggers & Supabase Realtime**:
   - Triggers on `team_members` auto-maintain `member_count` on `teams` (so listing teams requires **zero joins**).
   - **Supabase Realtime** pushes `"You have been invited"` notifications over WebSockets, eliminating expensive 5-second polling loops.

### B. Transactional Email Architecture: Nodemailer + SMTP Relay
Resend's Free Tier caps at **100 emails/day** (3,000/month), and **Supabase's built-in default SMTP caps at ~2–4 emails/hour**—both will bottleneck 400 participants during registration, password resets, and team invites.

Using **Nodemailer** (`nodemailer` + `@types/nodemailer`) solves this cleanly with **$0 library cost** and zero vendor lock-in, as long as it is paired with an SMTP relay that supports your volume:

| SMTP Relay Behind Nodemailer | Daily / Cost Limit | Trade-offs for 400 Participants |
| :--- | :--- | :--- |
| **Brevo SMTP (`smtp-relay.brevo.com:587`)** *(Recommended Free)* | **300 emails/day free** (9,000/month) | Custom domain (`noreply@ieeenirma.org`) via SPF/DKIM; zero Gmail burst-blocking risk; doubles as **Supabase Custom SMTP** for password resets. |
| **Google Workspace SMTP (`smtp.gmail.com:465`)** | **Up to 2,000/day** (included if `@ieeenirma.org` has Workspace) | Great deliverability from official domain without extra signup. |
| **Gmail SMTP (`smtp.gmail.com:465` + App Password)** | **500 emails/day** (free `@gmail.com`) | Easy to configure quickly, but `From` uses `@gmail.com` and sudden bursts of identical HTML invites can trigger temporary Gmail spam throttles. |
| **AWS SES SMTP** | **$0.10 / 1,000 emails** (200/day in Sandbox; high limits in Prod) | Best high-burst scale (< $0.50 total for the hackathon) once Production access is approved. |

**Vercel Serverless Safeguards for Nodemailer**:
- **Node.js Runtime Only**: Nodemailer uses Node `net`/`tls` sockets, so routes calling `services/email.ts` must never set `runtime = "edge"`.
- **Short Timeouts & No Long-Lived Pools**: Set `connectionTimeout: 5000` and `greetingTimeout: 5000` (no `pool: true` in ephemeral Vercel Lambdas) and keep **Resend** as an automatic fallback if SMTP env vars (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) fail or are unset.
- **Supabase Custom SMTP Sync**: Plug the exact same SMTP relay credentials into **Supabase Dashboard → Authentication → SMTP Settings** so Forgot Password emails bypass Supabase's 2–4/hour limit.
- **Primary In-Portal Alerts**: Keep **Supabase Realtime** as the primary real-time invite alert inside `/portal`, saving SMTP quota for registrations, password resets, and key invite notifications.

### C. Strict JWT Session & Anti-Spoofing Security Model
To guarantee **no one can log into another account simply by entering an email/username**:
1. **Cryptographic Verification Only**:
   - Email + Password calls `supabase.auth.signInWithPassword({ email, password })`.
   - OAuth calls `supabase.auth.signInWithOAuth({ provider: "google" | "github" })` via PKCE in `/auth/callback`.
   - Forgot Password sends a signed, time-limited single-use recovery token (`resetPasswordForEmail`) to the verified inbox before `updateUser({ password })` is permitted.
   - Entering a bare email or `HI27-...` registration ID **never** creates a session.
2. **Server-Side JWT Enforcement (`middleware.ts` + API routes)**:
   - Every `/portal` load and `/api/portal/*`, `/api/teams/*`, `/api/invites/*` request calls `await supabase.auth.getUser()` via `@supabase/ssr` `httpOnly` cookies. *(Never rely on `getSession()` on the server, as `getSession()` does not cryptographically re-verify the JWT with Supabase Auth.)*
   - The server extracts `user.id` and `user.email` **solely from the verified JWT**, never from request headers, query params, or JSON bodies.
3. **Bridging to `public.registrations`**:
   - On portal access, the backend verifies that the JWT's `user.email` matches `registrations.email` OR `registrations.college_email` (case-insensitive) before unlocking team features. Unregistered OAuth users are blocked from creating/joining teams and guided to `/register` (if open).

---

## 5. Open Questions (Organizer Policy Decisions)

1. **Team Size Limits**: What are the **min** and **max** members per team (e.g., Min 2 / Max 4, or 1–4 allowing solo hackers)?
2. **Member Names Input vs. Verified Invite**: When creating a team, should leaders **invite members by email** (where verified full names appear automatically once accepted) rather than typing unverified text names?
3. **Inviting Unregistered Emails**: Can leaders invite an email not yet in `public.registrations` (held as pending until they register), or only already-registered participants?
4. **Two-Way Joining on "Available Teams"**: Should solo participants browsing **Available Teams** be able to click **"Request to Join"** (sending a notification to the leader to Approve/Decline), or only receive invites?
5. **Team Formation Lock Deadline**: Should team changes lock at the exact **24h post-problem-statement cutoff** (`timeline-config.ts`), or remain editable longer?
6. **OAuth Dual-Email Matching**: Should Google/GitHub OAuth match **either** `personalEmail` or `college_email` in `public.registrations`?

---

## 6. Architecture Diagrams

### Authentication, Forgot Password & Registration Bridge
```mermaid
flowchart TD
    A[Participant visits /register] -->|Enters details + Password| B[POST /api/register]
    B --> C[Insert public.registrations without password]
    B --> D[auth.admin.createUser with email & password]

    E[Participant visits /login] --> F{Method}
    F -->|Email + Password| G[signInWithPassword -> Verified JWT Cookie]
    F -->|Forgot / First-Time Password| H[POST /api/auth/forgot-password]
    H --> I[Verify email exists in registrations -> Send Recovery Link via Custom SMTP]
    I --> J[/auth/callback -> /reset-password -> updateUser password]
    F -->|Google / GitHub OAuth| K[PKCE OAuth -> /auth/callback?next=/portal]

    G & J & K --> L[Middleware & API: supabase.auth.getUser verifies JWT]
    L --> M{Matches registrations.email OR college_email?}
    M -->|Yes| N[Bind participant_accounts & Open /portal]
    M -->|No| O[Deny Team Access -> Route to /register if open]
```

### Redis-Cached Team Directory & Realtime Invite Flow
```mermaid
sequenceDiagram
    participant U as Participant (/portal)
    participant API as Next.js API Route
    participant Redis as Upstash Redis
    participant DB as Supabase Postgres
    participant RT as Supabase Realtime

    U->>API: GET /api/teams
    API->>Redis: GET hackieee:teams:directory:v1
    alt Cache Hit (95%+ requests)
        Redis-->>API: Cached Open Teams JSON (<10ms)
        API-->>U: 200 OK (0 DB queries)
    else Cache Miss
        API->>DB: SELECT * FROM teams WHERE is_recruiting = true
        DB-->>API: Flat rows (trigger-maintained member_count)
        API->>Redis: SET hackieee:teams:directory:v1 (TTL 120s)
        API-->>U: 200 OK
    end

    Note over U,RT: Invite Notification Flow
    U->>API: POST /api/invites (Leader invites teammate email)
    API->>Redis: Check rate limit (rl:invite:teamId)
    API->>DB: Insert team_invites (status: pending)
    DB-->>RT: Broadcast INSERT over WebSocket
    RT-->>U: Invitee sees "You have been invited" live
    U->>API: POST /api/invites/[id]/respond (Accept)
    API->>DB: RPC accept_team_invite() with FOR UPDATE lock
    API->>Redis: DEL hackieee:teams:directory:v1 + revalidateTag
```

---

## 7. Proposed Implementation Phases

### Phase 1: Database Schema & Atomic Locks (`supabase/teams-schema.sql`)
- `public.participant_accounts` (`auth_user_id UUID PK`, `registration_row_id BIGINT UNIQUE`, `primary_email TEXT`)
- `public.teams` (`id`, `team_code`, `name` case-insensitive unique, `description`, `track_preference`, `leader_registration_row_id UNIQUE`, denormalized `leader_name`, `leader_university`, trigger-maintained `member_count`, `max_members`, `is_recruiting`, `is_locked`)
- `public.team_members` (`team_id`, `registration_row_id UNIQUE` enforcing 1-team-per-user, `role`)
- `public.team_invites` (`team_id`, `inviter_registration_row_id`, `invitee_email`, `invitee_registration_row_id`, `direction`, `status`, partial unique index on pending invites)
- PL/pgSQL trigger `sync_team_member_count()` + atomic `accept_team_invite(...)` RPC using `SELECT ... FOR UPDATE`.
- Strict RLS policies + `ALTER PUBLICATION supabase_realtime ADD TABLE public.team_invites;`.

### Phase 2: Registration Password Persistence & Forgot Password Flow
- Update `app/lib/registration-schema.ts` & `app/components/registration/Step1Personal.tsx` so the password field persists into `formData.password` (never stored in `public.registrations.data`).
- Update `app/api/register/route.ts` to provision `auth.users` via `supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true })`.
- Add `app/api/auth/forgot-password/route.ts`, `app/forgot-password/page.tsx`, and `app/reset-password/page.tsx`.
- Update `app/login/page.tsx` and `app/auth/callback/route.ts` to route authenticated users to `/portal`.

### Phase 3: Redis Cache, Email Adapter & Auth Helpers
- Create `app/lib/redis.ts` (Upstash Redis client + sliding-window rate limiters + `getCachedAvailableTeams()` / `invalidateTeamsDirectoryCache()`).
- Create `app/lib/portal-auth.ts` calling `supabase.auth.getUser()` (strict JWT check) and resolving the verified `public.registrations` row.
- Refactor `services/email.ts` to use **Nodemailer SMTP** (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) with Resend fallback, and add `services/templates/team-invite.ts`.
- Update `app/lib/timeline-config.ts` & `app/flags.ts` with `isTeamFormationLocked()`.

### Phase 4: Team & Invite APIs (`app/api/`)
- `GET /api/portal/me` — Verified participant profile, current team + members, outgoing invites, incoming `"You have been invited"` notifications.
- `GET /api/teams` & `POST /api/teams` — Cached directory read + team creation + cache bust.
- `PATCH /api/teams/[id]`, `POST /api/teams/[id]/leave`, `POST /api/teams/[id]/join-request` — Team management + cache bust.
- `POST /api/invites` & `POST /api/invites/[id]/respond` — Rate-limited invite dispatch + atomic RPC accept/decline + cache bust.

### Phase 5: Participant Portal UI (`app/portal/`)
- `app/portal/layout.tsx` & `app/portal/page.tsx` — Server-gated portal dashboard.
- `app/components/portal/InviteNotifications.tsx` — Realtime `"You have been invited"` banner & inbox.
- `app/components/portal/MyTeamPanel.tsx` — Create Team, Verified Roster, Invite Teammate by email, Leave/Disband controls.
- `app/components/portal/AvailableTeamsDirectory.tsx` — Searchable cached directory of open teams, leaders, tracks, and member slots.
- Update `app/components/Navbar.tsx` to surface `/portal`.

---

## 8. Verification Plan
1. **Build & Type Check**: `npm run build` exits 0 with zero TypeScript/ESLint errors.
2. **JWT & Auth Security Tests**:
   - Confirm submitting an email without password/OAuth cannot obtain a session or access `/api/portal/me` (`401`).
   - Confirm spoofing `email` in `POST /api/invites` or `POST /api/teams` is ignored; server derives identity strictly from verified JWT (`getUser()`).
   - Confirm unregistered Google OAuth accounts cannot create/join teams (`403`).
3. **Concurrency & Registration Password Flow**:
   - Register a new test user with a password in `Step1Personal` → verify password is NOT saved in `public.registrations.data` → sign in cleanly on `/login`.
   - Test `/forgot-password` on an existing registrant without a prior `auth.users` record → set new password → sign in.
   - Test two concurrent `Promise.all` accepts for the final slot of a 4-member team → verify exactly 1 succeeds and `member_count` stays `4`.
4. **Redis Cache & Load Sanity Check (400-User Scale)**:
   - Verify consecutive `GET /api/teams` requests hit `hackieee:teams:directory:v1` in Redis (`0` Postgres queries) and bust immediately on `POST /api/teams` or `POST /api/invites/[id]/respond`.
   - Verify Upstash rate limits block excessive `/api/auth/forgot-password` or `/api/invites` spam (`429`).
