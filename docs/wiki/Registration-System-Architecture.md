# What We Have Done in Registrations

This page documents everything already implemented and verified in the **HackIEEE 2027 Registration System**.

## 1. 5-Step Registration Flow (`/register`, `/registration`)
Implemented in `app/register/page.tsx` with dynamic GradientASCII WebGL backdrops across 5 steps:
- **Step 1 — Personal Identity (`Step1Personal.tsx`)**: Full name, personal email + live duplicate verification (`/api/register/check-email`), password input (wired to `auth.users` provisioning), phone number with country code, city, state, and required college/student email.
- **Step 2 — Academic Profile (`Step2Academic.tsx`)**: Fast prefetched university autocomplete (`/api/universities`), degree (`Other` custom fallback), branch/department, year of study, and expected graduation year.
- **Step 3 — IEEE Membership (`Step3Membership.tsx`)**: IEEE membership flag, membership number, and IEEE Computer Society membership flag.
- **Step 4 — Additional Profile (`Step4Additional.tsx`)**: Optional LinkedIn URL, GitHub URL, and referral channel.
- **Step 5 — Review & Confirmation (`Step5Review.tsx` & `RegistrationSuccess.tsx`)**: Summary review cards with edit jump links and confirmation pass card displaying the participant's generated ID.

## 2. Unique Balanced Cipher ID (`HI27-XXYY-ZZZZ`)
Implemented in `app/api/register/route.ts`:
- `HI27`: Fixed HackIEEE 2027 prefix.
- `XXYY`: Participant initials (`XX`) + 2-digit year of study (`01`–`05`).
- `ZZZZ`: 4 distinct alphanumeric characters (`generateDistinct4CharToken()`), checked against both Supabase and local backup to guarantee **zero collisions**.

## 3. Supabase Schema & Dual Persistence
Defined in `supabase/schema.sql` (strictly immutable columns/types):
- Stores normalized fields (`registration_id`, `email`, `full_name`, `phone`, `college_email`, `university`, `degree`, `branch`, `year_of_study`, `is_ieee_member`, `is_ieee_cs_member`, `linkedin_url`, `github_url`, full `data` JSONB) with indexes on email, registration ID, university, and IEEE status.
- Server writes use `SUPABASE_SERVICE_ROLE_KEY` via `getSupabaseAdminClient()`.

## 4. Feature Flags & Launch Phases
Implemented in `app/flags.ts` and `app/lib/timeline-config.ts`:
- `AUTH_NAV_MODE` supports `"both" | "registration_only" | "login_only" | "none"`. Registration opens and closes with this flag only. The old automatic cutoff 24 hours after launch was removed.
- `getTimelinePhase()` has 2 phases, used by the Problem Statement Vault in `Tracks.tsx`:
  1. **`sealed`**: before `NEXT_PUBLIC_PROBLEM_STATEMENT_DATE`. The vault stays closed.
  2. **`unlocked`**: from that date on. The vault is open and the challenge tracks are visible.
- See the [Feature Flags & Lifecycle Playbook](Feature-Flags-and-Lifecycle-Playbook) for every flag.

## 5. Automated Transactional Email Receipts
Implemented in `services/email.ts` and `services/templates/registration-confirmation.ts`:
- Sends Dune-themed obsidian/gold HTML confirmation receipts containing the participant's `HI27-...` Official Confirmation ID, verified details, and a 1-click Google Calendar invite link for the 48-hour online hackathon.
- Dispatched via the **Resend HTTPS API** (`services/email.ts`) with zero SMTP dependencies.
