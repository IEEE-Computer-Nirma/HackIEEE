# Feature Flags & Portal Lifecycle Playbook

How to open, close and lock HackIEEE 2027 without touching code. Written for organizers and developers.

> **Status:** this page describes the `priyansh` branch ([PR #33](https://github.com/IEEE-Computer-Nirma/HackIEEE/pull/33)). Until it is merged, `main` still locks teams by itself when `portal_config.lock_at` passes, and closed portal pages still return 404.

> **Rule of thumb:** two flags run the event. `AUTH_NAV_MODE` decides who can register and sign in. `PORTAL_STAGE` decides what teams can do in the portal. Never edit the database to open, delay or lock a phase.

---

## 1. `AUTH_NAV_MODE`: registration and login

| Value | `/register`, `/registration` | `/login`, `/portal` | Navbar |
| :--- | :--- | :--- | :--- |
| `"both"` | Open | Open | Login and Register |
| `"registration_only"` (default) | Open | 404 | Register |
| `"login_only"` | "Registrations closed" page | Open | Login |
| `"none"` | "Registrations closed" page | 404 | Contact Us |

- Registration follows this flag only. There is no automatic cutoff after the problem statements launch.
- `IS_REGISTRATION_ACTIVE` is a legacy toggle. `"false"` always closes registration. `"true"` means `registration_only` when `AUTH_NAV_MODE` is unset.

---

## 2. `PORTAL_STAGE`: what teams can do

| Stage | Create and join teams | Tracks | Submissions |
| :--- | :--- | :--- | :--- |
| `"team_formation"` (default) | Open | Open | Closed. The page shows what teams will submit. |
| `"submissions"` | Locked | Locked | Open |
| `"locked"` | Locked | Locked | Read-only. Saved projects stay visible. |
| `"none"` | Closed | Closed | Closed |

- **Locking follows the flag only.** `portal_config.lock_at` and `NEXT_PUBLIC_TEAM_LOCK_DATE` are dates shown in the portal header. They lock nothing.
- A single team can also be locked on its own with `teams.is_locked`.
- The server checks the stage before every change and answers `403` when the action is closed. Hiding a button is never the only protection.

### What participants see when something is closed

Closed portal pages show a short notice inside the portal, not a 404.

| Menu item | Shown when |
| :--- | :--- |
| Overview, Profile Settings | Always |
| My Team | The person is on a team |
| Create a Team, Join a Team | The person has no team and the stage is `team_formation` |
| Tracks | Track selection is open, teams are locked, or the team already has a track |
| Submissions | Always. ML teams are pointed to Kaggle from there. |
| Leader Console | The person leads the team |

---

## 3. Submissions schedule (optional)

`SUBMISSION_SCHEDULE_ENABLED=true` lets the clock open and close submissions between `SUBMISSION_WINDOW_START` and `SUBMISSION_WINDOW_END`. It is checked in this order (`resolveSubmissionWindowState()` in [`app/lib/timeline-config.ts`](https://github.com/IEEE-Computer-Nirma/HackIEEE/blob/main/app/lib/timeline-config.ts)):

```mermaid
flowchart TD
    A["Is PORTAL_STAGE locked?"] -- "yes" --> LOCKED["Read-only"]
    A -- "no" --> B{"SUBMISSION_SCHEDULE_ENABLED?"}
    B -- "false" --> C{"PORTAL_STAGE = submissions?"}
    C -- "yes" --> OPEN["Open"]
    C -- "no" --> CLOSED["Closed"]
    B -- "true" --> D{"Time now"}
    D -- "after END" --> LOCKED
    D -- "between START and END" --> OPEN
    D -- "before START, stage = submissions" --> OPEN
    D -- "before START, any other stage" --> UPCOMING["Closed, opening date shown"]
```

The schedule only affects submissions. **It does not lock teams or tracks.** Set `PORTAL_STAGE="submissions"` for that.

---

## 4. Flag and variable reference

| Name | Type | Default | What it does |
| :--- | :--- | :--- | :--- |
| `AUTH_NAV_MODE` | String | `"registration_only"` | Registration, login and portal access |
| `PORTAL_STAGE` | String | `"team_formation"` | Teams, tracks and submissions |
| `IS_REGISTRATION_ACTIVE` | Boolean | unset | Legacy registration toggle |
| `NEXT_PUBLIC_PROBLEM_STATEMENT_DATE` | ISO date | `2026-12-20T00:00:00+05:30` | When the problem statement vault opens |
| `NEXT_PUBLIC_TEAM_LOCK_DATE` | ISO date | unset | Lock date shown in the portal. Display only. |
| `SUBMISSION_SCHEDULE_ENABLED` | Boolean | `false` | Turns the submissions schedule on |
| `SUBMISSION_WINDOW_START` | ISO date | `2027-01-02T00:00:00+05:30` | Schedule start |
| `SUBMISSION_WINDOW_END` | ISO date | `2027-01-03T23:59:59+05:30` | Schedule end |

`PORTAL_STAGE` replaced `TEAM_CREATION_OPEN`, `TEAM_JOINING_OPEN`, `TEAM_LOCK_ACTIVE`, `TRACK_SELECTION_OPEN`, `SUBMISSION_WINDOW_OPEN` and `SUBMISSION_LOCK_ACTIVE`. Those are read only when `PORTAL_STAGE` is unset. Set `PORTAL_STAGE` and delete them.

### A switch in code: `SHOW_ML_LEADERBOARD`

This is not a Vercel flag. It is a constant in `app/lib/leaderboard-view.ts`, currently `false`, that hides the ML leaderboard. To bring it back, set it to `true` and deploy. See [Participant Portal & Team Formation](Participant-Portal-and-Team-Formation).

---

## 5. Running the event, step by step

1. **Registration only:** `AUTH_NAV_MODE=registration_only`
2. **Teams form and pick tracks:** `AUTH_NAV_MODE=both` (or `login_only` once registration ends) and `PORTAL_STAGE=team_formation`
3. **Submissions open, teams freeze:** `PORTAL_STAGE=submissions`
4. **Judging, everything read-only:** `PORTAL_STAGE=locked`

**To extend the deadline:** without the schedule, stay on `submissions` for longer. With the schedule on, move `SUBMISSION_WINDOW_END` later and redeploy.

---

## 6. Common mistakes

1. **Expecting teams to lock on the published date.** They do not. Someone has to set `PORTAL_STAGE=submissions`.
2. **Leaving an old `SUBMISSION_WINDOW_END` in place.** With the schedule on, a past end date keeps submissions locked even when the stage is `submissions`.
3. **Expecting a flag change to show at once.** Each server instance remembers flag values for up to 2 minutes. Vercel Toolbar overrides skip this wait.
4. **Changing an environment variable without a redeploy.** Vercel applies it on the next deployment. Locally, restart `npm run dev`.
5. **Adding a flag in one place.** Update `app/flags.ts`, `.env.local.example`, `.env.local`, `README.md` and `AGENTS.md` together.
