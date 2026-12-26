# Implementation Plan: Priority-Ordered Participant & Team Notification Strategy (For Judge Allocation)

> This is the original plan. What was built, and the commands to run, are in **[email-sending-plan.md](email-sending-plan.md)**.

## Goal Description
You need accurate track and theme headcounts (`ML` vs `SWE/healthcare`, `SWE/sustainability`, `SWE/fintech`) **as soon as possible** to finalize judge panels, while staying under Resend's **100 emails/day** free-tier limit.

Based on a live read-only query of Supabase (`304` total registrations, `85` teams):

| Segment | Teams | Total Members | Leaders | Current State |
| :--- | :---: | :---: | :---: | :--- |
| **No Track Selected** | 15 | 38 | **15** | Team exists, neither ML nor SWE chosen |
| **SWE Selected, No Dev Theme** | 13 *(3 full, 2 partial, 8 solo)* | 25 | **13** | SWE chosen before themes were added; `dev_theme` is `NULL` |
| **Not in Any Team** | — | **121** | — | Registered, no team & no track |
| **Already Complete (ML or SWE + Theme)** | 57 *(29 ML + 28 SWE)* | 120 | 57 | Ready for judging |

---

## Optimized Priority Strategy (Ordered by Judging Impact)

### Key Optimization: Email Leaders First for Existing Teams
In `/portal/tracks`, **only the Team Leader** can select or change a team's track and Dev theme. Emailing the **28 leaders** of incomplete teams (instead of all 63 members) gets you **100% of your existing-team track/theme counts in 28 emails** on Day 1.

| Priority | Audience | Count | When to Send | Why This Order |
| :--- | :--- | :---: | :--- | :--- |
| **P0 (Instant, 0 quota)** | Discord `@everyone` in `#announcements` | All Discord users | **Immediately** | Zero email quota; reaches active leaders right away to pick SWE theme + run `/sync`. |
| **P1 (Highest Email ROI)** | **15 Leaders** of teams with **No Track Selected** | **15** | **Day 1 (Batch 1)** | Unknown whether they need ML (Kaggle) or SWE judges. |
| **P2 (SWE Theme Lock)** | **13 Leaders** of SWE teams with **No Dev Theme** *(ordered: 3 full → 2 partial → 8 solo)* | **13** | **Day 1 (Batch 1)** | Needed immediately to size Healthcare, Sustainability, and FinTech judge panels. Full teams first (highest completion likelihood), then partial, then solo. |
| **P3 (Un-teamed Pool — Wave 1)** | First **60** participants **Not in Any Team** *(oldest-first)* | **60** | **Day 1 (Batch 1)** | Brings Day 1 total to `15 + 13 + 60 = 88` emails (keeping ~12/day headroom for live invites/resets). |
| **P4 (Un-teamed Pool — Wave 2)** | Remaining **61** participants **Not in Any Team** | **61** | **Day 2 (Batch 2)** | Completes outreach to all 121 un-teamed participants within 24 hours. |

> [!TIP]
> **If you also want to notify non-leader teammates** of the 28 incomplete teams (`35` members), send them as **P5** on Day 2 (`61 + 35 = 96` emails) or ask them in Discord `#announcements` to nudge their Team Leader.

---

## Proposed Changes (After Approval)

### 1. Segmented Action Email Template
#### [NEW] `services/templates/track-and-team-action.ts`
Create a single clean Dune-themed template supporting 3 tailored variants based on segment:
1. **`no_track_leader`**: Urgent reminder to select **ML** (with Leader Kaggle ID) or **SWE** + one of the 3 Dev themes (**Healthcare & Accessibility**, **Sustainability & CleanTech**, **FinTech & Market Intelligence**), then run `/sync` on Discord.
2. **`swe_no_theme_leader`**: Announces the 3 SWE Dev Track themes (with tailored note for **full** teams to lock their theme, **partial** teams to lock theme + optionally fill slots, and **solo** teams to lock theme + recruit or compete solo).
3. **`no_team_participant`**: Urgent reminder to form/join a team (or create a 1-member solo team), choose a track + SWE theme, and verify on Discord.

### 2. Segmentation & Batching Script
#### [NEW] `scripts/send-segmented-reminders.mjs`
- Queries Supabase (`registrations`, `teams`, `team_members`, `tracks`) and classifies every participant into `no_track_leader`, `swe_no_theme_leader` (ordered `full` → `partial` → `solo`), or `no_team_participant`.
- Supports `--dry-run` (prints exact counts & sample), `--test-to <email>`, `--segment <all|leaders|no-team>`, and `--limit <N>` (e.g., `--limit 88` on Day 1).
- Persists sent `registration_id`s in `scripts/.sent-segmented-reminders.json` (gitignored) so Day 2 automatically resumes from the exact next person with zero duplicates.

### 3. `.gitignore` Update
#### [MODIFY] `.gitignore`
- Add `scripts/.sent-segmented-reminders.json` so local send logs are never committed.

---

## Open Questions

> [!IMPORTANT]
> Please confirm before I build the template and script:
> 1. **Leader-only vs. All-members for P1/P2:** Should P1 & P2 email **only the 28 Team Leaders** on Day 1 (recommended so we also reach 60 un-teamed participants today), or all 63 members of those teams?
> 2. **Deadline date in the email:** What exact cutoff date/time (IST) should we state in the email for locking teams, tracks, and SWE themes?

---

## Verification Plan
- **Automated:** `npm test` and `npm run build` pass with 0 errors.
- **Manual:**
  1. Run `node --env-file=.env.local scripts/send-segmented-reminders.mjs --dry-run` to confirm exact segment counts (`15` + `13` + `121`).
  2. Run `--test-to <your-email>` for each of the 3 variants to inspect rendering.
  3. Execute Day 1 (`--limit 88 --send`) and Day 2 (`--send`).
