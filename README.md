<p align="center">
  <img src="public/HackIEEE-Typography.png" alt="HackIEEE Logo" width="120" />
</p>

<h1 align="center">HackIEEE</h1>

<p align="center">
  <strong>The Dune-themed hackathon by IEEE Computer Society, Nirma University</strong>
</p>

<p align="center">
  <a href="https://github.com/IEEE-Computer-Nirma/HackIEEE">
    <img src="https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs" alt="Next.js" />
  </a>
  <a href="https://github.com/IEEE-Computer-Nirma/HackIEEE">
    <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react" alt="React" />
  </a>
  <a href="https://github.com/IEEE-Computer-Nirma/HackIEEE">
    <img src="https://img.shields.io/badge/TailwindCSS-4-06B6D4?logo=tailwindcss" alt="Tailwind CSS" />
  </a>
  <a href="https://github.com/IEEE-Computer-Nirma/HackIEEE">
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript" alt="TypeScript" />
  </a>
</p>

---

## 🏜️ About

**HackIEEE 2027** is a free 48-hour online hackathon on January 2–4, 2027, organised by the **IEEE Computer Society Student Branch Chapter at Nirma University** in Ahmedabad, India, and co-hosted by **IEEE Computer Society Students and Young Professionals (IEEE CS SYP)** under its TechX initiative.

Website: [hack.ieeenirma.org](https://hack.ieeenirma.org) · [FAQ](https://hack.ieeenirma.org/faq) · [Tracks](https://hack.ieeenirma.org/wiki) · [Terms](https://hack.ieeenirma.org/terms)

This repository contains the landing page — a fully immersive, Dune-inspired web experience built to capture the spirit of the event: innovation under pressure, collaboration across the sands, and the will to build something extraordinary.

The site features cinematic hero sections, a 3D title reveal, GSAP-powered animations, ambient soundscapes and light/dark Dune-themed palettes.

---

## ✨ Features

- 🎬 **Cinematic Hero** — Full-screen Dune-themed hero with particle effects and parallax
- 🎨 **Dual Theme** — Light (desert) and dark (night) Arrakis-inspired palettes
- 🔊 **Ambient Sound** — Toggle-able soundscapes using Howler.js
- ⏳ **Interactive Timeline** — GSAP-animated event timeline
- 📱 **Fully Responsive** — Mobile-first design with smooth page transitions
- 📊 **Analytics** — Vercel Analytics and Speed Insights baked in

---

## 🛠️ Tech Stack

| Layer         | Technology                                              |
| ------------- | ------------------------------------------------------- |
| Framework     | [Next.js 16](https://nextjs.org) (App Router, Turbopack)|
| Language      | TypeScript 5                                            |
| Styling       | Tailwind CSS 4                                          |
| Animations    | GSAP 3                                                 |
| 3D / WebGL    | three.js                                                |
| Audio         | Howler.js                                               |
| Icons         | Lucide React                                            |
| Analytics     | Vercel Analytics · Vercel Speed Insights                |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **npm**, **yarn**, **pnpm**, or **bun**

### Installation & Setup

```bash
# 1. Clone the repository
git clone https://github.com/IEEE-Computer-Nirma/HackIEEE.git
cd HackIEEE

# 2. Install dependencies
npm install

# 3. Create your local environment file
cp .env.local.example .env.local

# 4. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the site locally.

---

## ⚙️ Environment Variables & Feature Flags

All configurable keys and flags are defined in `.env.local.example`. To customize behavior locally or in production, configure the following:

### 1. Core Services

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase Project URL for user authentication and team registration tables |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase Anonymous public API key |
| `RESEND_API_KEY` | Yes | Resend API key for automated registration confirmation emails |

### 2. Feature Flags

Feature flags control site functionality without code changes. Set them in `.env.local`, or on Vercel under **Environment Variables**. On Vercel, a changed value goes live only after a redeploy.

| Flag / Environment Variable | Default | Description |
|---|---|---|
| `AUTH_NAV_MODE` | `"both"` | Master navigation & auth mode flag: `"both"`, `"registration_only"`, `"login_only"`, or `"none"`. |
| `IS_REGISTRATION_ACTIVE` | `true` | Backward-compatible toggle (`true` ➔ `"both"`, `false` ➔ `"none"`). |
| `PORTAL_STAGE` | `"team_formation"` | Portal lifecycle stage: `"team_formation"` (create/join teams and pick tracks; Submissions shows what to prepare but does not accept entries), `"submissions"` (submissions open; teams and tracks locked), `"locked"` (everything read-only), or `"none"` (all portal actions closed). Locking follows this flag only; the 2 Jan date is shown as the planned schedule and locks nothing by itself. |
| `SUBMISSION_SCHEDULE_ENABLED` | `false` | When `true`, enforces `SUBMISSION_WINDOW_START`–`SUBMISSION_WINDOW_END` (2–3 Jan 2027 IST). |

> [!IMPORTANT]
> `PORTAL_STAGE` replaces the legacy `TEAM_CREATION_OPEN`, `TEAM_JOINING_OPEN`, `TEAM_LOCK_ACTIVE`, `TRACK_SELECTION_OPEN`, `SUBMISSION_WINDOW_OPEN` and `SUBMISSION_LOCK_ACTIVE` variables. They are only read when `PORTAL_STAGE` is unset, and then `SUBMISSION_WINDOW_OPEN=true` forces the `"submissions"` stage. Set `PORTAL_STAGE` explicitly (on Vercel as well as in `.env.local`) and delete the legacy variables.

> [!TIP]
> For what each stage opens and locks, the steps for running the event, and common mistakes, see **[docs/wiki/Feature-Flags-and-Lifecycle-Playbook.md](docs/wiki/Feature-Flags-and-Lifecycle-Playbook.md)**.

#### Navigation & Auth Flag Modes (`AUTH_NAV_MODE`)

- **`"both"` (Default Live Mode)**:
  - **Navbar**: Displays **Login** on left side and **Register** CTA on right corner.
  - **Hero**: Shows the **Register for HackIEEE** call-to-action button.
  - **Routes & API**: `/register`, `/login`, and `POST /api/register` are unlocked and active.
- **`"registration_only"`**:
  - **Navbar**: Displays **Register** CTA on the right corner.
- **`"login_only"`**:
  - **Navbar**: Displays **Login** button on the right corner.
  - **Routes & API**: `/register` shows the "registrations closed" page; `POST /api/register` returns `404`.
- **`"none"` (Pre-launch / Closed)**:
  - **Navbar**: Displays the **Contact Us** button.
  - **Hero**: Shows **Tracks & Challenges** and **Timeline** action buttons.
  - **Routes & API**: `/register` shows the "registrations closed" page; `POST /api/register` returns `404`.

---

## ☁️ Configuring Flags in Vercel

When deploying to Vercel, teammates can toggle the registration system in seconds without touching code:

### Environment Variables (Vercel Dashboard)
1. Navigate to your project on the [Vercel Dashboard](https://vercel.com).
2. Go to **Settings** → **Environment Variables**.
3. Add or edit `AUTH_NAV_MODE` (`"both"`, `"registration_only"`, `"login_only"`, or `"none"`) and `PORTAL_STAGE` (`"team_formation"`, `"submissions"`, `"locked"`, or `"none"`).
   - **Target Environments**: Select **Production**, **Preview**, and **Development**.
4. Redeploy or promote your deployment to apply changes.


---

## 📁 Project Structure

```
hackieee/
├── app/
│   ├── components/      # All UI components (Hero, Navbar, Tracks, etc.)
│   ├── data/            # Static data and content
│   ├── fonts/           # Custom typefaces
│   ├── globals.css      # Design tokens and global styles
│   ├── layout.tsx       # Root layout with metadata and providers
│   └── page.tsx         # Home page composition
├── public/              # Static assets (images, audio, SVGs)
├── docs/                # Architecture plans and project documentation
├── supabase/            # Database schemas, RLS policies, migrations & SQL queries
└── next.config.ts       # Next.js configuration
```

> [!IMPORTANT]
> **Database Schema Location Rule:**  
> All Supabase schemas, SQL migrations, RLS policies, and query scripts **must strictly remain in the `supabase/` directory**, never in `docs/`.
> - [`supabase/schema.sql`](supabase/schema.sql): Base table definitions (`registrations`), indexes, and RLS policies.
> - [`supabase/admin-schema.sql`](supabase/admin-schema.sql): Admin access control table (`admin_users`) and Supabase Realtime publication setup.
> - [`supabase/kaggle-schema.sql`](supabase/kaggle-schema.sql): `kaggle_links`, the Kaggle IDs participants have proven are theirs. Run it once before the ML leaderboard goes live.
> - [`supabase/kiro-schema.sql`](supabase/kiro-schema.sql): `kiro_links`, the Kiro credit links and who claimed each one. Run it once, then load the links with query 9 in `queries.sql`. Claiming opens on its own on 2 January 2027 (query 11 changes that) and closes on its own when 9 January ends in India (`KIRO_CLOSES_AT` in `app/data/event.ts`). Never save real links in the repository.
> - [`supabase/queries.sql`](supabase/queries.sql): Ready-to-run participant inspection, count, and analytics queries for the Supabase SQL Editor.
>
> The organizer dashboard validates access against active `admin_users` records. Its Realtime subscriptions also rely on matching active-admin `SELECT` policies and publication entries for registrations, teams, members, invitations, and project submissions.
> Portal `SECURITY DEFINER` RPCs are restricted to the server `service_role`; participant routes must authenticate and authorize users before invoking them. Participant team invitations are delivered only in the portal and do not use Resend.

---

## 🏆 ML Leaderboard & Verified Kaggle IDs

> **Hidden for now.** `SHOW_ML_LEADERBOARD` in `app/lib/leaderboard-view.ts` is `false`, so participants do not see the leaderboard anywhere. The code stays; set it to `true` to bring it back. Kaggle ID verification is still on.

ML teams submit on Kaggle, so `/portal/leaderboard` replaces the Submissions page for them. The tab appears for every member once the team is on the ML track; other teams do not see it.

- **Verification:** each participant enters their own Kaggle ID on Tracks, puts a one-time code in their Kaggle bio, and the server reads the public profile to confirm it. One Kaggle account can belong to one participant only.
- **Who is ranked:** a Kaggle team counts when every account in it is a verified member of the same HackIEEE team, and that team is on the ML track right now. Everyone else on Kaggle is left out and ranks are renumbered from 1.
- **Filters:** continent, country, Indian state, city, team size and a team or university search. Different spellings of a city count as one.
- **Sync:** the server downloads the standings at most once a minute with `KAGGLE_API_TOKEN` (server-only; also set it on Vercel) and keeps the last good copy when Kaggle is down.

---

## 📝 Commit Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/). Every commit message should use this format:

```
<type>(optional scope): short description
```

| Type         | Purpose                        | Example                                      |
| ------------ | ------------------------------ | -------------------------------------------- |
| `feat:`      | New feature                    | `feat(hero): add spice-drift particle layer` |
| `fix:`       | Bug fix                        | `fix(navbar): close menu on route change`    |
| `docs:`      | Documentation                  | `docs(readme): add setup instructions`       |
| `style:`     | Code style / visual changes    | `style(tracks): swap palette to arrakis`     |
| `refactor:`  | Code restructuring             | `refactor(form): extract validation logic`   |
| `test:`      | Tests                          | `test(api): add sponsor endpoint tests`      |
| `chore:`     | Build, config, or dependency   | `chore(deps): bump next to 16.3.4`          |

> **Rules:** imperative mood · lowercase subject · no trailing period · keep it small and honest.

---

## 🤝 Contributing

We'd love your contributions! Please read our full **[CONTRIBUTING.md](CONTRIBUTING.md)** before getting started.

**The TL;DR:**

1. **Branch** off `main` — never commit directly to it.
2. **Name your branch** with a prefix: `feat/`, `fix/`, `style/`, `chore/`, `docs/`
3. **Commit** using the convention above.
4. **Push your branch** and open a **Pull Request**.
5. **Get a review** — at least one approval required.
6. **Squash and merge** — then delete the branch.

> ⚠️ **Force-pushing is banned.** No `--force`, no `-f`, no exceptions. Use `git revert` to undo mistakes.

---

## 🧑‍💻 Useful Commands

```bash
npm run dev       # Start dev server (Turbopack)
npm run build     # Production build
npm run start     # Serve production build
npm run lint      # Run ESLint
```

---

## 📧 Sending the Reminder Emails

The reminder emails go out in batches of 100 a day. Steps, commands and schedule: **[docs/email-sending-plan.md](docs/email-sending-plan.md)**.

| Command | What it does |
| :--- | :--- |
| `npm run mail:plan` | Shows who would get an email now. Sends nothing |
| `npm run mail:test you@example.com` | Sends the four samples to one inbox |
| `npm run mail:send` | Sends the next batch to real participants |

---

## 📄 License

This project is maintained by **IEEE CS**, **IEEE ITSS**, and **IEEE SPS** — student chapters at [Nirma University](https://github.com/IEEE-Computer-Nirma).

---

<p align="center">
  <em>"The mystery of life isn't a problem to solve, but a reality to experience."</em><br />
  — Frank Herbert, <strong>Dune</strong>
</p>
