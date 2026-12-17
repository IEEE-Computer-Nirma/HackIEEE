# Feature Flags & Portal Lifecycle Playbook

This guide explains **every Vercel Feature Flag & environment toggle** in HackIEEE 2027 for **developers and organizers** — **the exact resolution logic** driving sidebar visibility and route gates, **step-by-step phase playbooks**, and **common mistakes to avoid**. (Note: Internal flag names and lock/unlock matrices are strictly for developers and never exposed on participant dashboards.)

> **Rule of thumb:** Manage all stage transitions and schedule dates in **Vercel Environment Variables** (or **Vercel Flags** via `/.well-known/vercel/flags`). **Never** modify Supabase database schemas (`supabase/teams-schema.sql`) just to extend, delay, open, or lock a hackathon phase.

---

## 1. The Four Developer Lifecycle States (How Routes & Sidebar Behave)

Every modular portal feature maps cleanly to one of four internal lifecycle states across the sidebar (`PortalShell.tsx`) and route guards (`layout.tsx` / API):

| Internal State | Sidebar Item | Direct URL Route (`/portal/...`) | Participant Visibility | API Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Hidden / Closed (Flag OFF)** | Removed | Returns HTTP **404 (`notFound()`)** | Invisible to participants | Returns `403` / closed |
| **Staged / Pending Window** | Removed | Returns HTTP **404 (`notFound()`)** | Hidden until launched | Returns `403` |
| **Unlocked (Live)** | Visible (normal / count badge) | Full interactive workspace | Active feature tab | Allowed |
| **Locked (Frozen)** | Visible with `Locked` badge | Read-only view (forms disabled, receipts visible) | Clear read-only lock banner | Mutations blocked (`403`) |

---

## 2. Exact Resolution Logic

### A. Route & Navigation Flags

Implemented across [`app/flags.ts`](../../app/flags.ts), [`src/middleware/portal-guards.ts`](../../src/middleware/portal-guards.ts), [`app/components/portal/PortalShell.tsx`](../../app/components/portal/PortalShell.tsx), and route `layout.tsx` files:

```ts
// 1. Master Navigation & Auth Gate (app/flags.ts)
//    "both"              -> /login, /register, /portal all open
//    "registration_only" -> /register open; /login & /portal return 404
//    "login_only"        -> /login & /portal open; /register returns 404
//    "none"              -> /login, /register, /portal all return 404 (Navbar -> Contact Us)
//    Note: Auto-cuts off registration 24h after NEXT_PUBLIC_PROBLEM_STATEMENT_DATE unless
//          NEXT_PUBLIC_FORCE_REGISTRATION_OPEN="true".

// 2. Portal Team & Track Visibility Logic
isTeamLocked = TEAM_LOCK_ACTIVE || isPortalDeadlinePassed(effectiveLockDate) || team.is_locked

// Sidebar + Route Gates:
Create a Team (/portal/create) : visible & open  <=>  TEAM_CREATION_OPEN && !isTeamLocked  (else 404 if !TEAM_CREATION_OPEN)
Join a Team   (/portal/join)   : visible & open  <=>  TEAM_JOINING_OPEN  && !isTeamLocked  (else 404 if !TEAM_JOINING_OPEN)
Tracks        (/portal/tracks) : visible & open  <=>  TRACK_SELECTION_OPEN                 (when !TRACK_SELECTION_OPEN && !isTeamLocked -> hidden in sidebar + 404)
                               : read-only lock  <=>  isTeamLocked
```

### B. Track & Kaggle Logic

- **`SWE` Track (`requires_kaggle = false`):** All Kaggle UI inputs, sidebar text, roster table columns, and submission Kaggle fields are **completely hidden**.
- **`ML` Track (`requires_kaggle = true`):** Team Leader Kaggle ID is **compulsory** (prompts via popup on track selection or team creation); teammate Kaggle IDs are **optional**.

### C. Project Submissions State Machine

Implemented in `resolveSubmissionWindowState()` inside [`app/lib/timeline-config.ts`](../../app/lib/timeline-config.ts):

```ts
// Evaluation priority order (highest to lowest):
1. if (SUBMISSION_LOCK_ACTIVE === true)
     -> mode = "locked"              // Sidebar + /portal/submissions open READ-ONLY (receipts preserved, edits blocked)

2. if (SUBMISSION_SCHEDULE_ENABLED === true) {
     if (now > SUBMISSION_WINDOW_END)
       -> mode = "locked"            // Auto-locked after end window; edits blocked, receipt stays visible
     else if (now >= SUBMISSION_WINDOW_START && now <= SUBMISSION_WINDOW_END)
       -> mode = "open"              // Submission form + GitHub/YouTube ping live
     else if (SUBMISSION_WINDOW_OPEN === true)
       -> mode = "open"              // Early manual organizer override
     else
       -> mode = "scheduled_upcoming"// Sidebar hidden + /portal/submissions 404 (not exposed to participants until open)
   }

3. // Schedule disabled (default — 100% manual organizer control):
   if (SUBMISSION_WINDOW_OPEN === true)
     -> mode = "open"                // Submission form + GitHub/YouTube ping live
   else
     -> mode = "closed"              // Completely hidden everywhere (no sidebar item, 404 route, omitted on Overview)
```

```mermaid
flowchart TD
    A["Request / Portal Render"] --> B{"SUBMISSION_LOCK_ACTIVE?"}
    B -- "true" --> LOCKED["LOCKED (Read-Only Receipt)"]
    B -- "false" --> C{"SUBMISSION_SCHEDULE_ENABLED?"}
    C -- "false" --> D{"SUBMISSION_WINDOW_OPEN?"}
    D -- "true" --> OPEN["UNLOCKED (Submissions Live + Ping)"]
    D -- "false" --> HIDDEN["HIDDEN (No Sidebar Item, 404 Route)"]
    C -- "true" --> E{"Compare now vs START..END"}
    E -- "After END" --> LOCKED
    E -- "Inside START..END" --> OPEN
    E -- "Before START & OPEN=true" --> OPEN
    E -- "Before START & OPEN=false" --> UPCOMING["PENDING WINDOW (Hidden Sidebar, Route 404)"]
```

---

## 3. Complete Flag Reference

### Auth, Registration & Brand Flags

| Flag / Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `AUTH_NAV_MODE` | String | `"registration_only"` | `"both"` · `"registration_only"` · `"login_only"` · `"none"`. Controls `/login`, `/register`, and `/portal`. |
| `IS_REGISTRATION_ACTIVE` | Boolean | `true` | Legacy compatibility flag (`"false"` forces `AUTH_NAV_MODE="none"`). |
| `NEXT_PUBLIC_PROBLEM_STATEMENT_DATE` | ISO Date | `"2026-12-20T00:00:00+05:30"` | Vault reveal time + triggers 24h post-launch registration cutoff. |
| `NEXT_PUBLIC_FORCE_REGISTRATION_OPEN` | Boolean | `false` | Local/emergency bypass preventing automatic 24h registration cutoff. |
| `SHOW_KIRO_COLLABORATION` | Boolean | `true` | Master toggle for KIRO supporter branding. |
| `SHOW_KIRO_IN_NAV` / `_HERO` / `_ABOUT` | Boolean | `true` / `false` / `false` | Individual placement trials for KIRO supporter badge. |

### Participant Portal Lifecycle Flags

| Flag / Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `TEAM_CREATION_OPEN` | Boolean | `true` | Opens/closes `/portal/create` and `POST /api/teams`. |
| `TEAM_JOINING_OPEN` | Boolean | `true` | Opens/closes `/portal/join`, join requests, invites, and invite acceptances. |
| `TEAM_LOCK_ACTIVE` | Boolean | `false` | Master freeze: locks rosters, edits, leaves, disbands, leadership transfer, Kaggle edits, and track changes. |
| `NEXT_PUBLIC_TEAM_LOCK_DATE` | ISO Date | Unset | Optional timestamp override for team lock (otherwise uses DB `portal_config.lock_at`). |
| `TRACK_SELECTION_OPEN` | Boolean | `true` | Controls ML/SWE track selection (`/portal/tracks`). When `false` pre-lock, teams form cleanly first while Tracks shows under **To Be Unlocked**. |
| `SUBMISSION_WINDOW_OPEN` | Boolean | **`false`** | Master toggle opening `/portal/submissions`, `GET/PUT /api/submissions`, and `POST /api/submissions/ping`. |
| `SUBMISSION_LOCK_ACTIVE` | Boolean | `false` | Freezes submissions read-only while keeping submitted project receipts visible. |
| `SUBMISSION_SCHEDULE_ENABLED` | Boolean | `false` | Enables time-window evaluation using `SUBMISSION_WINDOW_START` & `SUBMISSION_WINDOW_END`. |
| `SUBMISSION_WINDOW_START` | ISO Date | `"2027-01-02T00:00:00+05:30"` | Schedule start timestamp (only active when `SUBMISSION_SCHEDULE_ENABLED=true`). |
| `SUBMISSION_WINDOW_END` | ISO Date | `"2027-01-03T23:59:59+05:30"` | Schedule end timestamp; automatically transitions to `"locked"` once passed. |

---

## 4. Phase-by-Phase Organizer Playbook (How to Use)

### Stage 1: Registration Only (No Portal Yet)
```env
AUTH_NAV_MODE=registration_only
IS_REGISTRATION_ACTIVE=true
```
- Only `/register` is open. `/login` and `/portal` return 404.

### Stage 2: Launch Team Formation First (Tracks Open Later)
```env
AUTH_NAV_MODE=both              # or "login_only" after registrations end
TEAM_CREATION_OPEN=true
TEAM_JOINING_OPEN=true
TEAM_LOCK_ACTIVE=false
TRACK_SELECTION_OPEN=false      # Teams form squads first; Tracks stays hidden until opened
SUBMISSION_WINDOW_OPEN=false    # Submissions completely hidden from sidebar & Overview (404)
SUBMISSION_LOCK_ACTIVE=false
SUBMISSION_SCHEDULE_ENABLED=false
```

### Stage 3: Open Track Selection (`ML` / `SWE`)
```env
TRACK_SELECTION_OPEN=true
```
- **Tracks** unlocks in the sidebar and `/portal/tracks`.
- `ML` prompts Team Leaders for a compulsory Kaggle ID; `SWE` hides Kaggle IDs everywhere.

### Stage 4: Freeze Team Rosters & Tracks Before Hacking Starts
```env
TEAM_LOCK_ACTIVE=true
```
- Existing teams see **My Team** and **Tracks** in read-only **Locked** mode; creation, joining, leaving, kicking, invites, and track switches return `403` and hide creation/join actions.

### Stage 5: Submissions Lifecycle (Hidden -> Teased -> Live -> Extended -> Locked)
1. **Before Event (Completely Hidden — Recommended Default):**
   ```env
   SUBMISSION_WINDOW_OPEN=false
   SUBMISSION_LOCK_ACTIVE=false
   SUBMISSION_SCHEDULE_ENABLED=false
   ```
2. **Pre-Scheduled Window (Hold Closed Until `SUBMISSION_WINDOW_START`):**
   ```env
   SUBMISSION_WINDOW_OPEN=false
   SUBMISSION_SCHEDULE_ENABLED=true
   SUBMISSION_WINDOW_START=2027-01-02T00:00:00+05:30
   SUBMISSION_WINDOW_END=2027-01-03T23:59:59+05:30
   ```
   `/portal/submissions` stays hidden from the sidebar and returns 404 until start time, then opens automatically on the configured start timestamp.
3. **Manual Testing or Instant Launch Anytime:**
   ```env
   SUBMISSION_WINDOW_OPEN=true
   ```
4. **Extend / Delay Submission Deadline by Hours:**
   Update **`SUBMISSION_WINDOW_END`** in Vercel Environment Variables (e.g., `2027-01-04T03:00:00+05:30`) and redeploy — zero SQL or code edits required!
5. **Final Freeze After Judging Cutoff:**
   ```env
   SUBMISSION_LOCK_ACTIVE=true
   ```
   All submitted GitHub / YouTube / live links remain viewable as verified receipts on `/portal/submissions`, while updates are blocked (`403`).

---

## 5. How NOT to Use These Flags (Avoid These Mistakes)

1. **Do NOT use `TEAM_CREATION_OPEN=false` when you want to freeze existing teams.**
   - *Why:* `TEAM_CREATION_OPEN=false` only stops *new* teams from being created. Existing members could still leave, join, or switch tracks unless **`TEAM_LOCK_ACTIVE=true`** is set!
   - *Correct usage:* Use `TEAM_LOCK_ACTIVE=true` whenever you want all squads, invites, and tracks frozen.
2. **Do NOT leave `SUBMISSION_WINDOW_OPEN=true` while running pre-hackathon team formation.**
   - *Why:* Teams would see an active **Submissions** tab prematurely. Keep it `false` until ready to test or launch.
3. **Do NOT put submission dates inside Supabase SQL (`portal_config`).**
   - *Why:* Schedule timestamps belong strictly in Vercel Environment Variables (`SUBMISSION_WINDOW_START`, `SUBMISSION_WINDOW_END`) so extending a deadline takes 10 seconds on Vercel without database migrations.
4. **Do NOT keep an expired `SUBMISSION_WINDOW_END` when turning `SUBMISSION_SCHEDULE_ENABLED=true`.**
   - *Why:* Because `now > end` evaluates to `"locked"`, an old end timestamp will override `SUBMISSION_WINDOW_OPEN=true` and keep submissions read-only locked.
5. **Do NOT expect `.env.local` edits to update a live browser session without restarting the server.**
   - *Why:* Next.js loads `.env.local` environment variables on server startup (and Vercel applies env changes on redeploy). Always restart `npm run dev` locally after editing `.env.local`, or use Vercel Toolbar flag overrides (`FLAGS_SECRET`) in preview deployments.
6. **Do NOT add a flag in code without mirroring it across the repository.**
   - *Why:* Per `AGENTS.md`, any new flag must be updated together in [`app/flags.ts`](../../app/flags.ts), [`.env.local.example`](../../.env.local.example), `.env.local`, [`README.md`](../../README.md), and [`AGENTS.md`](../../AGENTS.md).
