# HackIEEE 2027 Engineering Wiki

Welcome to the **HackIEEE 2027** engineering and architecture wiki for the **IEEE Computer Society Student Branch Chapter, Nirma University**.

## Wiki Navigation

- **[Project Overview & Significance](Project-Overview-and-Significance)** — What we are building, why HackIEEE 2027 matters, and core technical goals.
- **[Registration System Architecture](Registration-System-Architecture)** — Everything completed in the 5-step registration portal, ID cipher generation, feature flags, launch phases, and transactional emails.
- **[Participant Portal & Team Formation](Participant-Portal-and-Team-Formation)** — How login, teams, tracks, Discord and Kaggle verification, and project submissions work.
- **[Feature Flags & Lifecycle Playbook](Feature-Flags-and-Lifecycle-Playbook)** — How organizers open, close and lock each phase with `AUTH_NAV_MODE` and `PORTAL_STAGE`, and the mistakes to avoid.
- **[Admin Dashboard Blueprint](https://github.com/IEEE-Computer-Nirma/HackIEEE/blob/main/docs/admin-dashboard-plan.md)** — Live organizer analytics, search, and multi-format export suite (`/admin`).

---

## Quick Architecture Summary

| Module | Route(s) | Core Stack |
| :--- | :--- | :--- |
| **Landing & Tracks** | `/` | Next.js 16 App Router, Three.js / WebGL, Hairline, Dynamic Launch Phases |
| **Participant Registration** | `/register`, `/registration`, `/api/register` | 5-Step Dune UI, Zod Validation, `HI27-XXYY-ZZZZ` Cipher IDs, Supabase Auth + Postgres |
| **Participant Login & Recovery** | `/login`, `/auth/callback` | Supabase JWT (`@supabase/ssr`), Google OAuth, password set in Profile Settings |
| **Participant Portal** | `/portal`, `/api/portal/*`, `/api/teams/*`, `/api/invites/*`, `/api/submissions` | `shadcn/ui`, Upstash Redis + Rate Limiting, Supabase Realtime WebSockets, Atomic Postgres RPCs |
| **Organizer Admin Suite** | `/admin`, `/api/admin/registrations` | Recharts, D3 Sankey & Sunburst, `.xlsx` / CSV / PDF Exports |
