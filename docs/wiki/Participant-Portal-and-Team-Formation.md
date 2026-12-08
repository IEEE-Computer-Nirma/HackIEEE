# What We Plan & Built in the Login & Participant Portal

This page documents the architecture of the **Login, Password Recovery, and Team Formation Portal** designed for **400+ participants**.

## 1. Secure Authentication & JWT Session Architecture
- **Email + Password Login (`/login`)**:
  - Uses Supabase Auth (`signInWithPassword`) backed by cryptographic **JWTs stored in `httpOnly` cookies** via `@supabase/ssr`.
  - **Zero Username-Only Access**: Entering an email or `HI27-...` registration ID without cryptographic proof (password or verified OAuth token) never grants access.
  - **Strict Server Verification**: Every portal page and API route calls `await supabase.auth.getUser()` (re-verifying JWT signatures with Supabase Auth, never trusting unverified cookies or client-supplied `email` fields).
- **Google & GitHub OAuth Fallback**:
  - PKCE OAuth flow via `/auth/callback?next=/portal`.
  - Automatically matches verified OAuth `email` against **either** `public.registrations.email` or `public.registrations.college_email`. Unregistered OAuth users are blocked (`403`) from team actions.
- **Forgot Password & Legacy Account Activation (`/forgot-password`, `/reset-password`)**:
  - Earlier registrants (before password persistence was wired into `auth.users`) and users who forget passwords enter their registered email on `/forgot-password`.
  - Server checks `public.registrations`, ensures an `auth.users` identity exists via Admin API, generates a single-use Supabase recovery token (`generateLink({ type: 'recovery' })`), and dispatches a Dune-themed recovery email via **Resend HTTPS API** (rate-limited via Upstash Redis, zero SMTP). Participants can also sign in directly via **Google OAuth** on `/forgot-password` and update their password inside `/portal`.
  - Clicking the link verifies `token_hash` in `/auth/callback` and routes to `/reset-password` (`updateUser({ password })`).

## 2. Hackathon Team Formation (`/portal`)
Built with **`shadcn/ui`** components (`Card`, `Tabs`, `Dialog`, `Table`, `Badge`, `Button`, `Input`, `Textarea`, `Select`, `Switch`, `Alert`, `Avatar`, `Separator`):
- **My Team Workspace**:
  - Create a team (**Name**, **Description**, **Track Preference**, **Recruiting Toggle**, optional initial teammate invite emails).
  - View verified roster (`Full Name`, `University`, `Role` badge) populated strictly from `public.registrations`—no fake/unverified member strings.
  - Invite registered teammates by email (max 4 members per team, matching HackIEEE rules).
  - Leave team or disband team (with leader controls).
- **Live `"You Have Been Invited"` Inbox**:
  - Powered by **Supabase Realtime** WebSockets on `public.team_invites` (zero polling API calls).
  - Displays live incoming team invites and join requests with atomic **Accept** / **Decline** actions.
- **Available Teams Directory**:
  - Shows open recruiting teams (`member_count < 4`), leader name, leader university, track, and description—with **zero PII exposure** (no emails or phone numbers).
  - Solo participants can click **"Request to Join"** to send a live notification to the team leader.

## 3. Low-Latency Caching & Concurrency Guarantees (400+ Scale)
- **Upstash Redis + Next.js Cache Tags**:
  - `hackieee:teams:directory:v1` caches the public recruiting teams list across all serverless instances (`TTL 120s`, busted immediately via `DEL` + `revalidateTag("teams-directory")` on any team mutation).
  - Sliding-window rate limiters protect login (`10/15m`), forgot-password (`3/15m`), and invite sending (`10/hr/team`).
- **Atomic PostgreSQL Locks (`supabase/teams-schema.sql`)**:
  - Trigger `sync_team_member_count()` maintains `teams.member_count` with zero runtime joins.
  - `UNIQUE(registration_row_id)` on `team_members` guarantees 1 participant can belong to at most 1 team.
  - `accept_team_invite(...)` RPC uses `SELECT ... FOR UPDATE` row locking so simultaneous clicks never overflow the 4-member limit.
