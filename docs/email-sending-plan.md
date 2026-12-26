# Email sending plan: track and theme reminders

Goal: every team has a track (ML, or SWE with a theme) by **31 December 2026, 11:59 PM IST**, so judges can be assigned. The reasons behind the order are in [notification-and-judging-strategy-plan.md](notification-and-judging-strategy-plan.md).

**Nothing has been sent yet.**

## The limit

- Resend's free plan allows **100 emails a day**. It goes back to zero at 00:00 UTC, which is **5:30 AM IST**. A "day" below runs from 5:30 AM to 5:30 AM.
- We send at most **92** and keep 8 free for password resets and team invites.
- The script checks how much of today's 100 is already used and sends only what fits.

## Who gets what

Live numbers from 27 December 2026, 12:15 AM IST. The script counts again on every run.

| Order | Group | People | Can be emailed | The email asks them to |
| :-: | :-- | :-: | :-: | :-- |
| 1 | Leaders, no track | 15 | 15 | Choose a track |
| 2 | Leaders on SWE, no theme | 13 | 13 | Choose a theme |
| 3 | Not in a team | 121 | 117 | Create or join a team |
| 4 | Teammates, no track | 23 | 22 | Ask their leader to choose |
| 5 | Teammates on SWE, no theme | 12 | 12 | Ask their leader to choose |
| | **Total** | **184** | **179** | |

- Leaders go first because only they can choose. Inside each group, full teams come first, then the earliest registrations.
- Earlier emails to 5 people bounced. The script skips them; contact them another way.
- The 57 teams that have already chosen get nothing.

## What is personal in each email

All versions use the design of the portal launch email, with no images.

- **Name, registered email, registration ID and team name.**
- **The steps**, which differ for each of the five groups above.
- **Leaders on SWE with no theme** also get a line about their team: full, how many more teammates they can invite, or that going solo is fine.
- **Discord:** people who are already verified are only asked to run `/sync`. Everyone else gets the steps to join and verify.

## Day by day

Run it once a day, any time after 5:30 AM IST. 10 AM is a good time.

| Day | What goes out | Emails |
| :-- | :-- | :-: |
| 27 Dec | All 28 leaders, then 64 people without a team | 92 |
| 28 Dec | The other 53 people without a team, then 34 teammates | 87 |
| 29 Dec | Nothing. Gives people time to act | 0 |
| 30 Dec | Last reminder: leaders first, then people without a team | up to 92 |
| 31 Dec | Last reminder: whoever is left | up to 53 |

People who have chosen by 30 December drop out by themselves, so the last two days will be smaller. Teammates get one email only. If you start a day late, run the same command each day and the script adjusts.

## Commands

Run these from the project folder. They need `.env.local` with the live Supabase and Resend keys.

**1. Send yourself a sample of all five versions** (uses 5 of the day's 100):

```powershell
node --env-file=.env.local scripts/send-group-reminders.mjs --test-to you@example.com
```

**2. See today's plan. This sends nothing:**

```powershell
node --env-file=.env.local scripts/send-group-reminders.mjs
```

**3. Send today's share. The same command on 27, 28, 30 and 31 December:**

```powershell
node --env-file=.env.local scripts/send-group-reminders.mjs --send
```

**Send to one part only.** The daily limit still applies:

```powershell
node --env-file=.env.local scripts/send-group-reminders.mjs --send --segment leaders
```

```powershell
node --env-file=.env.local scripts/send-group-reminders.mjs --send --segment no-team
```

```powershell
node --env-file=.env.local scripts/send-group-reminders.mjs --send --segment teammates
```

Add `--limit 20` to any of these to send at most 20.

## If something goes wrong

- **It stopped halfway, or you ran it twice:** run it again. It reads Resend's own history, so nobody gets the same email twice, even from another laptop.
- **"Quota" error:** wait until 5:30 AM IST and run it again.
- **Do not change the subject lines after sending starts.** The script recognises sent emails by their subject.
- After the deadline the script refuses to send.

## Also needed

- Post the same message in Discord `#announcements` on 27 December. It costs no quota.
- The emails give a deadline, but the portal does not close by itself. If choices must stop on 31 December, someone has to change `PORTAL_STAGE` and redeploy.

## Where the code is

| File | What it does |
| :-- | :-- |
| `services/templates/track-theme-deadline-reminder.ts` | The email: design and the text for each group |
| `services/reminder-queue.ts` | Who is in which group, and in what order |
| `scripts/send-group-reminders.mjs` | Reads live data, respects the limit, sends |
| `tests/unit/reminder-queue.test.ts` | Checks the order, no repeats, and safe names |
