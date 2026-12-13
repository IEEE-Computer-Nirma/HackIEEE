# Hackathon Team Portal: Build Prompt

For Priyansh Patel · 13 December 2026

Paste this whole document into your coding agent. Lines marked **(default)** are decisions filled in for you, so change any you disagree with first.

## Role and goal

You are a senior full-stack engineer and product designer. Build a participant portal where registered hackathon participants log in, form teams of 1 to 4, and choose a track. It must be obvious to a first-time user on a phone.

## Stack and ground rules

- React with Vite, TypeScript, Tailwind and shadcn/ui **(default)**. Keep the existing framework if the repo already has one.
- Supabase for auth and Postgres **(default)**. A public teams table already exists: inspect the schema first and propose migrations before changing anything.
- Only registered participants with a verified email can log in.
- Structure: `src/services`, `src/routes`, `src/middleware`, `src/dao`, with `db/` outside `src` and `tests/unit` plus `tests/integration`.

## User experience map

```mermaid
flowchart TD
  A[Log in] --> B{In a team?}
  B -- No --> C[Skippable tutorial on first visit]
  C --> D{Choose}
  D --> E[Create team]
  D --> F[Join a team]
  D --> G[Answer an invite]
  F --> H[Send request with message]
  H --> I{Leader decides}
  I -- Accept --> J[Team dashboard]
  I -- Reject --> F
  E --> J
  G --> J
  B -- Yes --> J
  J --> K[Members]
  J --> L[Track and Kaggle ID]
  J --> M[Requests and invites, leader only]
```

## Screens

1. **Login.** Email used at registration. Clear message if that email is not registered.
2. **Onboarding.** Two large cards, Create a team and Join a team, plus a banner for pending invites. Say that going solo means creating a team of one.
3. **Create team.** Team name (unique, ignoring case), short description, and an "Open to join requests" switch.
4. **Join a team.** Searchable list of open teams showing name, description, track and seats left. Request dialog with a required message of up to 300 characters. Show request status and allow withdrawal.
5. **Team dashboard.** Member slots (x of 4), track, deadline countdown, and a checklist of what is still missing.
6. **Leader panel.** Incoming requests with name and message, Accept and Reject. Invite by registration email, with pending invites listed and cancellable.
7. **Track selection.** One card per track, read from the database. Changeable until the deadline.

## Business rules

- A participant belongs to at most one team. A team has 1 to 4 members and exactly one leader.
- Invites need the invitee to accept. Nobody is added without consent.
- A participant may have up to 3 pending requests **(default)**. Joining a team cancels their other requests and invites.
- A full team stops receiving requests.
- A leader must transfer leadership before leaving. A sole member who leaves deletes the team.
- Tracks have a `requires_kaggle` flag. On such a track, every member, leader included, must add a Kaggle username. Until then the team shows as **Incomplete** and names who is missing it.
- Track and roster lock at 2 January 2027, 23:59 IST **(default)**. Store the deadline in the database and enforce it on the server.

## Security (not optional)

- Enable Row Level Security on every table in the public schema. No anonymous reads or writes.
- Emails and Kaggle usernames are visible only to their owner and teammates.
- Create, invite, request, accept, leave and track change run as Postgres functions that lock the rows and recheck every rule in one transaction. Two simultaneous accepts must never produce a fifth member.
- The invite form returns the same response whether or not an email is registered.
- Rate limit invites and requests.

## UX quality

- Mobile first, light and dark mode, keyboard accessible, visible focus.
- shadcn components: Card, Button, Dialog, Form, Input, Textarea, Switch, Tabs, Badge, Avatar, AlertDialog, Progress, Skeleton, Sonner.
- Every list and form has loading, empty, error and success states.
- Confirm destructive actions. Disabled buttons explain why.
- Tutorial: 3 short steps, Skip on each, never shown again once dismissed, replayable from a help button.
- Subtle transitions that respect reduced motion. Define colour and type tokens before building screens.

## Build order

Stop after each phase, show what works, and wait for approval.

1. Inspect the repo and database. Propose schema, access policies and routes.
2. Migrations, policies and database functions, with integration tests.
3. Auth and route guards.
4. Design tokens and shared components.
5. Onboarding, create and join.
6. Dashboard and leader panel.
7. Tracks, Kaggle usernames and deadline lock.
8. Tutorial, accessibility and mobile pass.

## Done when

- Tests prove: no fifth member, no second team, no change after the deadline, and no reading another team's requests or emails.
- A new participant can create or request a team in under a minute without help.
