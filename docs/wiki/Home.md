# HackIEEE 2027 Engineering Wiki

Welcome to the **HackIEEE 2027** engineering and architecture wiki for the **IEEE Computer Society Student Branch Chapter, Nirma University**.

## Wiki Navigation

- **[Project Overview & Significance](Project-Overview-and-Significance)** — What we are building, why HackIEEE 2027 matters, and core technical goals.
- **[Registration System Architecture](Registration-System-Architecture)** — Everything completed in the 5-step registration portal, ID cipher generation, feature flags, Cypher timer, and transactional emails.
- **[Participant Portal & Team Formation](Participant-Portal-and-Team-Formation)** — Complete blueprint for Email/Password + Google OAuth login, editable participant profile, team formation, ML/SWE tracks, and project submissions.
- **[Feature Flags & Lifecycle Playbook](Feature-Flags-and-Lifecycle-Playbook)** — Complete developer & organizer guide to Vercel feature flags, internal resolution logic (`Hidden`, `Staged`, `Unlocked`, `Locked`), do's & don'ts, and phase rollout recipes.
- **[Admin Dashboard Blueprint](../admin-dashboard-plan.md)** — Live organizer analytics, search, and multi-format export suite (`/admin`).

---

## Quick Architecture Summary

| Module | Route(s) | Core Stack |
| :--- | :--- | :--- |
| **Landing & Cypher Tracks** | `/` | Next.js 16 App Router, Three.js / WebGL, Hairline, Dynamic Cypher Timer |
| **Participant Registration** | `/register`, `/registration`, `/api/register` | 5-Step Dune UI, Zod Validation, `HI27-XXYY-ZZZZ` Cipher IDs, Supabase Auth + Postgres |
| **Participant Login & Recovery** | `/login`, `/forgot-password`, `/reset-password`, `/auth/callback` | Supabase JWT (`@supabase/ssr`), Google & GitHub OAuth, Resend API + Direct Google Recovery |
| **Team & Invite Portal** | `/portal`, `/api/portal/*`, `/api/teams/*`, `/api/invites/*` | `shadcn/ui`, Upstash Redis + Rate Limiting, Supabase Realtime WebSockets, Atomic Postgres RPCs |
| **Organizer Admin Suite** | `/admin`, `/api/admin/registrations` | Recharts, D3 Sankey & Sunburst, `.xlsx` / CSV / PDF Exports |
