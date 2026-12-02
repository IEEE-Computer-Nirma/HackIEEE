# Project Overview & Significance

## What We Are Doing in This Project
**HackIEEE 2027** is building a unified, production-grade digital platform for a **National 48-Hour Online Hackathon** organised by the **IEEE Computer Society Student Branch Chapter at Nirma University**.

Rather than relying on fragmented third-party forms, spreadsheets, and manual Discord/WhatsApp coordination, we are engineering a single end-to-end platform that covers:
1. **High-Craft Event Landing Experience (`/`)**: Dune-inspired obsidian/sand design system, WebGL Horizon visuals, interactive Hairline technical illustrations, live **Cypher Countdown Timer**, and SEO structured data (`48-hour online hackathon`, teams of `1–4 members`).
2. **Self-Hosted Multi-Step Registration Engine (`/register`)**: Captures verified personal, academic (pan-India university autocomplete), IEEE/CS membership, and social profile records, assigning each attendee a unique cryptographic registration ID (`HI27-XXYY-ZZZZ`).
3. **Organizer Analytics & Operations Console (`/admin`)**: Database-whitelisted admin console with real-time Supabase listeners, interactive charts (Velocity, Demographics, Sankey, Sunburst), and one-click `.xlsx`/CSV/PDF exports.
4. **Authenticated Participant & Team Portal (`/login`, `/portal`)**: Secure JWT-backed attendee portal where 400+ participants authenticate, form 1–4 member inter-college teams, send/accept real-time team invitations, and discover open recruiting teams.

---

## Why This Is Significant
Building our own integrated platform matters for four concrete engineering and event-operations reasons:

1. **Zero Data Fragmentation & Source-of-Truth Integrity**  
   Every attendee record (`public.registrations`), authentication identity (`auth.users`), and team roster (`public.teams`, `public.team_members`) lives in one relational PostgreSQL database with strict foreign keys and row-level security. Organizers never have to reconcile CSV exports across Google Forms, Unstop/Devfolio, and Excel sheets.
2. **Enforced Hackathon Policy Compliance at the Database & Edge Level**  
   - **Automatic 24-Hour Post-Launch Cutoff**: Registrations stay open until the Problem Statement launches (`NEXT_PUBLIC_PROBLEM_STATEMENT_DATE`) plus exactly **24 hours**, then automatically seal (`/register` and `/api/register` return custom `404 Not Found`).
   - **Strict Team Constraints**: Maximum **4 members per team** and **1 team per participant** are enforced inside atomic PostgreSQL `FOR UPDATE` transactions—eliminating race conditions or duplicate memberships.
3. **Security & Privacy First**  
   Cryptographic JWT sessions (`supabase.auth.getUser()`), rate-limited auth/invite endpoints via **Upstash Redis**, and zero PII leakage in the public team directory protect 400+ students' personal emails, college emails, and phone numbers.
4. **Cost-Efficient High Performance (~400+ Participants at Near-\$0 Infra Cost)**  
   By combining **Upstash Redis** directory caching, denormalized trigger-maintained member counts, **Supabase Realtime** WebSocket invite alerts (zero polling), and **Nodemailer SMTP** transport (bypassing restrictive 100/day email caps), the platform handles burst traffic reliably on serverless infrastructure.
