# HackIEEE 2027: Participant Login & Team Portal — Implementation Reference

This document details every module implemented for the **Participant Login Portal (`/login`, `/forgot-password`, `/reset-password`, `/portal`)** and its security, caching, email, and database architecture.

---

## 1. Security & JWT Session Architecture

- **No Username-Only Login**: Authentication strictly requires either a verified password (`supabase.auth.signInWithPassword`) or a verified Google/GitHub PKCE OAuth exchange (`/auth/callback`).
- **Cryptographic JWT Verification (`app/lib/portal-auth.ts`)**:
  - `requireVerifiedParticipant(req)` calls `await supabase.auth.getUser()` against Supabase Auth (via `@supabase/ssr` `httpOnly` cookies or `Authorization: Bearer <jwt>`). It never trusts unverified client cookies or email/ID fields in request bodies.
  - Matches `user.email` against `public.registrations.email` OR `public.registrations.college_email`. Unregistered OAuth users receive `403 NOT_REGISTERED`.
  - Lazily links `public.participant_accounts` so Supabase RLS and Realtime work seamlessly.
- **Open-Redirect Protection (`app/auth/callback/route.ts`)**:
  - `safeNextPath()` enforces relative internal routes (`next.startsWith("/") && !next.startsWith("//")`) and verifies `AUTH_NAV_MODE` feature flags before redirecting.
- **Registration Password Persistence Fix**:
  - Fixed `app/components/registration/Step1Personal.tsx` and `app/lib/registration-schema.ts` so the password field persists into `formData.password` (`8–72` chars).
  - `app/api/register/route.ts` strips `password` before storing `public.registrations.data` or `.data/registrations.json`, then provisions `auth.users` via `supabase.auth.admin.createUser({ email, password, email_confirm: true })`.
- **Password Recovery (`app/api/auth/forgot-password/route.ts`, `/forgot-password`, `/reset-password`)**:
  - Bridges legacy registrants (who registered before `auth.users` provisioning) by ensuring an `auth.users` row exists if their email matches `public.registrations`, generating a single-use recovery token (`admin.generateLink({ type: "recovery" })`), and sending it via the Resend HTTPS API (zero SMTP). Participants can also sign in directly via Google OAuth and update their password inside `/portal`. Always returns a generic `200 OK` response to prevent email enumeration.

---

## 2. Low-Latency Caching & Rate Limiting (`app/lib/db-cache.ts`, `app/lib/redis.ts`)

Designed for **400+ concurrent participants** with multi-tier read-through caching (Upstash Redis primary + Next.js `unstable_cache` fallback + single-flight stampede deduplication) and immediate `{ expire: 0 }` tag invalidation:
- **Available Teams Directory Cache**:
  - `getCachedAvailableTeams()` reads `hackieee:teams:directory:v1` (`TTL: 120s`, tag `"teams-directory"`).
  - Mutations (`POST /api/teams`, `PATCH /api/teams/[id]`, `POST /api/teams/[id]/leave`, `POST /api/invites/[id]/respond`) call `invalidateTeamsDirectoryCache()`.
- **Per-Team Bundle & Participant Portal Caches**:
  - `getCachedTeamBundle(teamId)` (`hackieee:team:bundle:v1:<teamId>`, `TTL: 120s`, tag `"team:<teamId>"`) collapses `teams`, `team_members`, and pending `team_invites` queries into one cached read shared across all team members.
  - `getCachedParticipantMembership(regId)` (`hackieee:member:v1:<regId>`, `TTL: 120s`) and `getCachedParticipantInvites(regId, emails)` (`hackieee:pinvites:v1:<regId>`, `TTL: 60s`) serve `/api/portal/me` with immediate invalidation on team/invite/join-request mutations.
- **Verified Registration & Admin Dashboard Caches**:
  - `getCachedRegistrationByEmail(email)` (`hackieee:reg:email:v1:<email>`, `TTL: 1800s` positive, `30s` negative on `/api/register/check-email`) reduces `public.registrations` lookups across `portal-auth.ts`, `forgot-password`, `dispatchTeamInvites`, and `check-email`, and is invalidated immediately on `POST /api/register`.
  - `getCachedAdminUser(email)` (`TTL: 300s`) and `getCachedAdminRegistrations()` (`hackieee:admin:registrations:v1`, `TTL: 60s`, tag `"admin-registrations"`, bypassed via `?refresh=1`) prevent heavy `SELECT *` bursts across organizer browsers.
  - `shouldRunThrottledTask()` throttles `participant_accounts.last_login_at` (`1h`) and `admin_users.last_login` (`15m`) background writes via Redis `SET NX EX`.
- **Sliding-Window Rate Limiters (`@upstash/ratelimit` + local fallback)**:
  - `reset` (Forgot Password): max 10 requests / 15 min per IP, max 3 / 15 min per email.
  - `team-create`: max 5 requests / 15 min per participant.
  - `invite`: max 12 invites / hour per team (plus max 10 pending outgoing invites).
  - `join-request`: max 10 requests / hour per participant.
  - `check-email`: max 30 requests / minute per IP.
- **Zero-Polling Live Notifications**:
  - `app/portal/page.tsx` subscribes to Supabase Realtime `postgres_changes` on `public.team_invites` (debounced 250ms) instead of client-side interval polling.

---

## 3. Atomic Database Constraints (`supabase/teams-schema.sql`)

Strictly leaves `public.registrations` untouched per `AGENTS.md`:
- **`public.participant_accounts`**: Maps `auth.users.id` ↔ `public.registrations.id`.
- **`public.teams`**: Non-PII public metadata (`name` case-insensitive unique, `title`, `avatar`, `team_code`, `description`, `track_preference`, denormalized `leader_name`, `leader_university`, trigger-maintained `member_count`, `max_members = 4`).
- **`public.team_members`**: `UNIQUE(registration_row_id)` prevents any participant from belonging to multiple teams.
- **`public.team_invites`**: Supports both leader-sent `invite` rows and participant-sent join `request` rows, with a partial unique index preventing duplicate pending rows.
- **Atomic RPCs**: `create_team_with_leader`, `accept_team_invite` (uses `SELECT ... FOR UPDATE` row locking to prevent exceeding 4 members under race conditions), and `leave_or_disband_team`.

---

## 4. Transactional Email (`services/email.ts`)

- Primary and sole transport uses the **Resend HTTPS REST API** (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`, optional `RESEND_REPLY_TO`) — no SMTP or Nodemailer relays are used.
- Templates: `services/templates/registration-confirmation.ts`, `services/templates/team-invite.ts`, `services/templates/password-recovery.ts`.

---

## 5. `shadcn/ui` Portal Interface (`app/portal/`, `app/components/portal/`)

Built with installed `shadcn` components (`Card`, `Tabs`, `Table`, `Dialog`, `Badge`, `Button`, `Input`, `Textarea`, `Select`, `Switch`, `Alert`, `Avatar`, `Label`, `Separator`, `Skeleton`):
- `InviteNotifications.tsx`: Live `"You Have Been Invited"` dashboard popup modal + persistent inbox cards with Accept/Decline actions.
- `MyTeamPanel.tsx`: Two-path solo chooser (Join vs. Create Team), Create Team with avatar, name, title, description & compulsory Kaggle ID for ML track, Verified Roster table with clickable member profiles, Email Invite form with leader note, Outgoing Invites revocation, Incoming Join Requests approval, Edit/Leave/Disband modals.
- `ParticipantProfileTab.tsx` & `ParticipantProfileDialog.tsx`: Dedicated Participant Profile tab (credentials, location, academic, GitHub/LinkedIn, team status) and non-PII profile inspection modal for teammates and join applicants.
- `AvailableTeamsDirectory.tsx`: Instant client-side search & track filtering over the cached directory with `"Request to Join"` workflow requiring a short join reason.
