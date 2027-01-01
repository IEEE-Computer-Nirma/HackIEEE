<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# HackIEEE 2027: Agent Guidelines & Architecture Standards

> **Notice to AI Agents & Developers:**  
> These rules document the fundamental architectural decisions for the HackIEEE codebase. Whenever an architecture, flag, or environment standard changes, update this document and `.env.local.example` immediately.

---

## 1. Feature Flags & Navigation Control Standards

- **Primary Flag: `AUTH_NAV_MODE` (String)**
  The navigation bar and authentication state are controlled via `AUTH_NAV_MODE` defined in `app/flags.ts`.
  It supports 4 distinct variants:
  - `"both"`: Both login and registration are enabled (close neither). Routes `/login`, `/register`, `/registration`, and registration APIs are open. Navbar displays `[Login]` and `[Register]`.
  - `"registration_only"`: Only registration is enabled (closes login route). Route `/login` returns custom 404 Not Found. Routes `/register` and `/registration` are open. Navbar displays `[Register]`.
  - `"login_only"`: Login is enabled (turns off registration route). Routes `/register` and `/registration` show the "registrations closed" page; backend registration APIs return 404. Route `/login` is open. Navbar displays `[Login]`.
  - `"none"`: Neither is selected (closes both login and registration routes). Route `/login` returns custom 404 Not Found, `/register` and `/registration` show the "registrations closed" page, and backend registration APIs return 404. Navbar displays `[Contact Us]`.
  - The closed page is `RegistrationClosed.tsx`, rendered by `app/register/layout.tsx`. Do not go back to `notFound()` there.

- **Problem Statement Launch Date:**
  - `NEXT_PUBLIC_PROBLEM_STATEMENT_DATE` (Date string, default: `"2026-12-20T00:00:00+05:30"`):
    Governs the Vault unlock state and challenge tracks in `Tracks.tsx`.
  - Registration availability (`/register`, `/registration`, `/api/register`) is controlled strictly by `AUTH_NAV_MODE` (and `IS_REGISTRATION_ACTIVE` fallback), with no automatic time-based cutoff.

- **Backward Compatibility: `IS_REGISTRATION_ACTIVE` (Boolean)**
  - Legacy toggle: `IS_REGISTRATION_ACTIVE="false"` automatically maps to `AUTH_NAV_MODE="none"`.
  - `IS_REGISTRATION_ACTIVE="true"` automatically maps to `AUTH_NAV_MODE="registration_only"`.

- **Permanent KIRO & TechX Collaboration UI:**
  - KIRO is an official partner, so the Hero TechX badge (`Hero.tsx`) and Navbar "Supported by KIRO" pill (`Navbar.tsx`) are rendered permanently without feature flags.

- **Consolidated Portal Lifecycle Flag (`PORTAL_STAGE`, String):**
  - Replaces the 7 legacy boolean flags (`TEAM_CREATION_OPEN`, `TEAM_JOINING_OPEN`, `TEAM_LOCK_ACTIVE`, `TRACK_SELECTION_OPEN`, `SUBMISSION_WINDOW_OPEN`, `SUBMISSION_LOCK_ACTIVE`, `SUBMISSION_SCHEDULE_ENABLED`) with a single environment variable:
    - `"team_formation"` (default): Team creation, joining, and track selection open; submissions closed.
    - `"submissions"`: Project submissions open (`/portal/submissions`); team rosters & tracks locked.
    - `"locked"`: All team, track, and submission actions frozen read-only (receipts & rosters viewable).
    - `"none"`: All portal team/track/submission actions closed.
  - Legacy boolean env vars remain supported as fallback derivations in `getFallbackPortalStage()` if `PORTAL_STAGE` is unset, and `SUBMISSION_SCHEDULE_ENABLED=true` can still auto-gate `SUBMISSION_WINDOW_START`..`SUBMISSION_WINDOW_END`.
  - **Locking is flag-only.** Rosters and tracks lock only when `PORTAL_STAGE` is `"submissions"` or `"locked"` (or a team's own `is_locked`). `portal_config.lock_at` / `NEXT_PUBLIC_TEAM_LOCK_DATE` are display-only schedule dates; `public.is_portal_deadline_passed()` always returns `false`. Do not reintroduce time-based locks.
  - Closed portal pages render an in-portal notice (`PortalClosedNotice`) or their own closed state, never `notFound()` (the global 404 is the animated planet page). `/portal/submissions` stays reachable in every stage and shows what teams will submit while closed.

- **ML leaderboard (hidden for now, kept on purpose):**
  - `SHOW_ML_LEADERBOARD` in `app/lib/leaderboard-view.ts` is `false`: no menu item, links or copy mention it, `/portal/leaderboard` shows a closed notice, and ML teams use Submissions, which points them to Kaggle. This is not dead code. Do not delete the page, API, helpers or tests; set the switch to `true` to bring it all back.
  - When shown, `/portal/submissions` redirects ML teams to `/portal/leaderboard`; SWE teams keep Submissions. The Leaderboard tab, page and `/api/portal/leaderboard` are open only to members of a team that is on the ML track right now (the API returns 403 otherwise). Standings come from Kaggle through `KAGGLE_API_TOKEN`, which stays server-only and is never prefixed with `NEXT_PUBLIC_`.
  - Match Kaggle rows only by verified Kaggle IDs (`buildLeaderboard` in `app/lib/kaggle-leaderboard.ts`), never by team name, and never return Kaggle usernames in leaderboard entries.
  - Cities and states are typed by hand. Group them through `normalizeCity` / `resolveIndianState` in `app/lib/regions.ts` (add new misspellings there); never rewrite `public.registrations`.

- **Prizes:**
  - Prize money and Kiro credit amounts live only in `app/data/prizes.ts`. The home page section, the FAQ, the terms, the portal's Kiro card and both `llms` files are written from it, and every total is added up from there.

- **Kiro credit links:**
  - Any registered participant can claim one link on the portal Overview, first come first served. There is no special rule for organisers; do not add one.
  - Opens on its own at `portal_config.kiro_opens_at` in Supabase (2 January 2027, 00:00 IST); `NULL` closes it. No Vercel flag. Until then the card is hidden and `claim_kiro_link` refuses claims.
  - Closes on its own when 9 January 2027 ends in India, because the links stop working then. This is `KIRO_CLOSES_AT` in `app/data/event.ts`, checked by the claim route and not by the database. People who claimed keep seeing their link.
  - Links are handed out only by the `claim_kiro_link` RPC. A link counts as used once `claimed_at` is set, so never clear it. The function locks the person, then takes a free link with `FOR UPDATE SKIP LOCKED`: do not split it into separate queries, or two people can get the same link.
  - Only the counts and opening time are cached (`loadKiroShared` in `src/dao/kiro-dao.ts`, 15 seconds). A person's own link is always read from Supabase, and the claim route checks it before saying "all claimed". Do not save a sold-out flag from the RPC's answer: it can say so while the last links are only locked.
  - Real links live only in Supabase. Never commit, log or send them to the browser, except to the person who claimed one. `/admin` shows only the last characters.

- **Group reminder emails (`scripts/send-batch-1.mjs`, `scripts/send-batch-2.mjs`):**
  - Two batches of 100, one version per group (Resend's free limit is 100 a day, reset at 5:30 AM IST). How to run it: `docs/email-sending-plan.md`.
  - It finds out who already got an email by its subject in Resend's history, so never change the subjects while the batches are being sent.
  - No images in email templates: they break in the delivered email.

- **Portal reminders:**
  - The pop-up on every portal visit (`StatusPopup.tsx`), the Notifications menu item and "Your next steps" are all written from `buildNextSteps()` in `app/components/portal/next-steps.ts`. Change a message only there. Never tell participants that we assign judges to teams; that is internal.
  - A team is locked when it is private ("Open to join requests" is off) or full, the same rule as `/admin`. Locking goes through `useTeamVisibility`; only the leader can do it, and can undo it.

- **Environment-Variable Flag Resolution (`app/flags.ts`):**
  - `getAuthNavMode()` and `getPortalStage()` resolve directly from environment variables (`getFallbackAuthNavMode()` and `getFallbackPortalStage()`) with zero Vercel Flags SDK evaluations. Do not bring the SDK back: it passed the free plan's 10,000 flag requests and Vercel paused the live site on 25 December 2026. A changed value goes live only after a redeploy.
  - Any new flag added to the system must immediately be mirrored in `app/flags.ts`, `.env.local.example`, `.env.local`, and `README.md`.

---

## 2. Environment Variables & Secret Management

- **Zero Duplication:**
  Never duplicate variables in `.env.local.example` or `.env.local`.
- **Git Security:**
  `.env.local` contains live credentials and is strictly tracked in `.gitignore`. Never commit `.env.local` to git.
- **Client vs. Server Boundary:**
  - Only variables that must be exposed to the browser may use the `NEXT_PUBLIC_` prefix (e.g., `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
  - The browser key is read only through `supabasePublicKey()` in `app/lib/supabase/public-key.ts`. Plan: `docs/supabase-publishable-key-plan.md`.
  - Sensitive server-side keys (`SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`) must **never** be prefixed with `NEXT_PUBLIC_`.

---

## 3. Database Schema & SQL Location Rule

- **Strict Folder Isolation:**
- **Database Schema & SQL Location Rule:**
  - All Supabase schemas, SQL migrations, RLS policies, and query scripts **must strictly live in the `supabase/` root directory**, never in `docs/`.
  - `supabase/schema.sql`: Base `public.registrations` table schema, indexes, and RLS policies.
  - `supabase/admin-schema.sql`: `public.admin_users` table schema, RLS policies, and Realtime publication setup.
  - `supabase/teams-schema.sql`: `public.participant_accounts`, `public.tracks`, `public.portal_config`, `public.teams`, `public.team_members`, `public.team_invites`, `public.project_submissions`, atomic RPCs, and Realtime setup.
  - `supabase/kaggle-schema.sql`: `public.kaggle_links` (verified Kaggle IDs). Server-only: RLS on, no policies, no `anon`/`authenticated` grants. `kaggle_username` is written only after the bio-code check, so non-null means verified.
  - `supabase/kiro-schema.sql`: `public.kiro_links` (one row per Kiro credit link, and who claimed it), `portal_config.kiro_opens_at` and the `claim_kiro_link` RPC. Server-only, like `kaggle_links`; the server can read the table but only the RPC changes it.
  - `supabase/queries.sql`: Pre-written analysis and inspection queries for the Supabase SQL Editor.
- **Table Immutability:**
  - The live `public.registrations` table is production-critical. Never alter its columns, types, or data schema.

---

## 4. Organizer Admin Dashboard (`/admin`) Architecture

- **Database-Driven Access Control:**
  - Admin access is validated against the `public.admin_users` table via server-side Supabase client using `SUPABASE_SERVICE_ROLE_KEY`.
  - Organizer Realtime subscriptions require matching active-admin `SELECT` policies in `supabase/admin-schema.sql` and `supabase/teams-schema.sql`; keep those policies and the table publication lists aligned with `/admin` subscriptions.
  - Portal `SECURITY DEFINER` RPCs are server-only: revoke execution from `PUBLIC`, `anon`, and `authenticated`, and grant it to `service_role`. Portal APIs must authorize the participant before calling these RPCs with server credentials.
  - Do **not** hardcode admin emails in `.env` or application source code.
- **Phased Implementation Roadmap:**
  - **Phase 1 (Top Priority):** Interactive Participant Directory Table, Multi-field Search, Filter Pills, Participant Detail Card Modal, and 1-Click Multi-Format Export Engine (Excel `.xlsx`, CSV, PDF).
  - **Phase 2:** 4 Live KPI Stat Cards, Velocity Line Chart, Donut / Demographic Comparison Chart, and Top 10 Colleges Bar Leaderboard.
  - **Phase 3:** Deep Analytics (Sankey Flow Diagram & Sunburst radial hierarchy).

---

## 5. Search & AI Visibility

- **One source for facts:** dates, organisers and the one-paragraph summary live in `app/data/event.ts`; questions and answers in `app/data/faq.ts`. The home page, `/faq`, the JSON-LD (`app/lib/structured-data.ts`), `/llms.txt` and `/llms-full.txt` (`app/lib/llms.ts`) are all written from them. Never type event facts into those files by hand.
- **Every public page** sets its metadata with `pageMetadata()` from `app/lib/seo.ts` and gets a line in `app/sitemap.ts`. Without it, the page has no share preview and no address of its own for search engines. Never set `openGraph` or `alternates` in the root layout: every page would inherit them. Update the page's date there when its content changes; never use `new Date()`.
- **Pages that need an account** (`/portal`, `/admin`) use `robots: NO_INDEX`. Do not block them in `robots.ts`: crawlers must open a page to see its `noindex`.
- Structured data may only say what the site itself shows.

---

## 6. Code Hygiene & Commit Workflow

- **No Dead Code:**
  Remove unused routes, test endpoints, and orphaned components immediately. Keep the repository lean and clean.
- **Pre-Commit Build Verification:**
  Always run `npm run build` and ensure **0 errors / 0 warnings** before committing or pushing changes to `origin main`.
- **Commit Convention:**
  Use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`).

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
