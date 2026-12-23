# Participant Portal & Team Formation

How login, teams, tracks, verification and submissions work in `/portal`.

> **Status:** this page describes the `priyansh` branch ([PR #33](https://github.com/IEEE-Computer-Nirma/HackIEEE/pull/33)). The live site matches it once that is merged into `main`.

## 1. Signing in

- **Email and password** at `/login`, through Supabase Auth.
- **Google sign-in**, returning through `/auth/callback`. The Google email must match the `email` or `college_email` of a registration. Anyone else is refused.
- **Forgotten or first-time password:** sign in with Google, then set a password in **Profile Settings**. There is no separate reset page.
- Every portal API checks the session with Supabase Auth on the server. Emails or IDs sent by the browser are never trusted. A checked session is remembered for up to 10 minutes to save requests.

## 2. Portal pages

| Page | What it does |
| :--- | :--- |
| **Overview** `/portal` | Team status and a "Your next steps" list built from what each person still has to do |
| **Create a Team** `/portal/create` | Name, description, track and SWE theme, and optional invites |
| **Join a Team** `/portal/join` | Teams that are recruiting, with a request to join |
| **My Team** `/portal/team` | Roster and roles, plus leaving or disbanding |
| **Tracks** `/portal/tracks` | Pick ML or SWE, and verify a Kaggle ID |
| **Submissions** `/portal/submissions` | The project form for SWE teams, and a pointer to Kaggle for ML teams |
| **Leader Console** `/portal/leader` | Invites, join requests, roster changes and leadership transfer |
| **Profile Settings** `/portal/profile` | Personal details and password |

What is open at each moment depends on `PORTAL_STAGE`. See the [Feature Flags & Lifecycle Playbook](Feature-Flags-and-Lifecycle-Playbook).

## 3. Teams

- 1 to 4 members per team, and one team per participant. The database enforces both, so two people accepting at the same moment cannot overfill a team.
- Invites and join requests show up live inside the portal. They are not emailed.
- The team directory never shows emails, phone numbers or Kaggle IDs.
- Teams lock only when `PORTAL_STAGE` says so. The date in the portal header is information, not a lock.

## 4. Tracks

| Track | Themes | Where the project goes |
| :--- | :--- | :--- |
| **ML** | One challenge | Kaggle |
| **SWE** | Healthcare, Sustainability or FinTech (one is required) | The Submissions page |

SWE teams see no Kaggle fields at all.

## 5. Discord verification

Every participant links Discord. The portal gives a one-time code that lasts 10 minutes, and the participant sends it with `/verify` in the HackIEEE server. The bot then gives them the right roles: participant, team leader and track. One Discord account can be linked to one registration.

Database table: `supabase/discord-schema.sql`.

## 6. Kaggle ID verification (ML track)

The team leader must verify a Kaggle ID. Teammates need to verify theirs only if they are part of the team's Kaggle entry.

1. Enter the Kaggle ID on the Tracks page and get a code such as `HACKIEEE-XXXXXXXX`. It lasts 1 hour.
2. Paste the code into the bio on Kaggle.
3. Press verify. The server reads the public Kaggle profile and looks for the code.
4. Once verified, the code can be removed from the bio.

One Kaggle account can belong to one participant only.

**Setup:** run `supabase/kaggle-schema.sql` once in the Supabase SQL Editor. Until then the portal does not ask anyone to verify.

## 7. ML leaderboard (hidden for now)

A live leaderboard for ML teams is built but **hidden**. Participants see no menu item or links to it, and `/portal/leaderboard` shows a closed notice.

- **To bring it back:** set `SHOW_ML_LEADERBOARD` to `true` in `app/lib/leaderboard-view.ts` and deploy. The server also needs `KAGGLE_API_TOKEN`, which must never get a `NEXT_PUBLIC_` prefix.
- **Do not delete its code.** It is kept on purpose.
- **Who gets ranked:** only HackIEEE teams on the ML track where every account in the Kaggle entry is a verified member of that team. Everyone else on Kaggle is left out, and ranks start again from 1.
- **Who can see it when it is on:** members of teams that are on the ML track at that moment.
- **Filters:** continent, country, Indian state, city and team size.

## 8. Project submissions (SWE)

- Any team member can submit or edit while submissions are open. It takes a public GitHub repo, a YouTube demo and a project overview. A live link is optional.
- Every save is recorded with who saved it, when, and what changed (`public.project_submission_revisions`).
- Before submissions open, the page lists what teams will need. After they lock, the saved project stays visible.

## 9. Speed and safety

- **Upstash Redis** and short in-memory caches keep database reads low, and are cleared when a team changes. A change made through another server can take up to 2 minutes to show.
- **Supabase Realtime** refreshes the portal a few seconds after teams, members, invites or submissions change.
- **Rate limits** cover team creation, invites, join requests, Kaggle checks, password changes and submissions.
- Changes to teams go through database functions that only the server can call.

Database code: `supabase/teams-schema.sql`.
