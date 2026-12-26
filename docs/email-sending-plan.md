# Email sending plan: tracks, themes and Discord

Two goals, both by **31 December 2026, 11:59 PM IST**:

1. Every team has a track (ML, or SWE with a theme), so judges can be assigned.
2. **Every participant** verifies and syncs on Discord. This step is compulsory and is the same in every email.

**The rule:** in a team, only the leader gets the email and passes it on. Not in a team, the person gets it.

The reasons behind the order are in [notification-and-judging-strategy-plan.md](notification-and-judging-strategy-plan.md).

## Start here (for Ridham)

There are two scripts, one for each batch. They work like last time: `--dry-run` shows, `--send` sends.

| Batch | Script | Who | Emails |
| :-: | :-- | :-- | :-: |
| **1** | [scripts/send-batch-1.mjs](../scripts/send-batch-1.mjs) | 28 leaders who must choose, then 72 people without a team | 100 |
| **2** | [scripts/send-batch-2.mjs](../scripts/send-batch-2.mjs) | The other 44 people without a team, then 56 leaders who have chosen | 100 |

You need the latest `main`, Node 22.18 or newer (`node -v`), and `.env.local` with the live Supabase and Resend keys. Ask Priyansh for the keys privately; never put them on GitHub.

### Batch 1

See who is in it. This sends nothing:

```powershell
node --env-file=.env.local scripts/send-batch-1.mjs --dry-run
```

Send it:

```powershell
node --env-file=.env.local scripts/send-batch-1.mjs --send
```

It ends with **BATCH 1 COMPLETE**.

### Batch 2, after the next 5:30 AM IST

```powershell
node --env-file=.env.local scripts/send-batch-2.mjs --dry-run
```

```powershell
node --env-file=.env.local scripts/send-batch-2.mjs --send
```

It ends with **BATCH 2 COMPLETE**.

### Which batch has been sent?

Both scripts start by showing this, taken from Resend's own history, so it is right on any laptop:

```text
Batch 1: SENT, 100 emails (finished 27 Dec 2026, 10:05 am)
Batch 2: NOT SENT yet, 100 emails waiting
```

A batch that is already sent cannot be sent again, and batch 2 refuses to start before batch 1 is finished.

### Samples to your own inbox

Use your own address. This uses 4 of that day's 100, so send samples before 5:30 AM IST and the batch after it, or batch 1 stops at 96 and needs a second run the next day:

```powershell
node --env-file=.env.local scripts/send-batch-1.mjs --test-to you@example.com
```

## The limit

- Resend's free plan allows **100 emails a day**. It goes back to zero at 00:00 UTC, which is **5:30 AM IST**. A "day" below runs from 5:30 AM to 5:30 AM.
- We use all 100. The portal sends no team invite or password emails, and registration confirmations have stopped because registration is closed.
- The scripts check how much of today's 100 is already used and send only what fits.

## Who gets what

Live numbers from 27 December 2026, 12:15 AM IST. The scripts count again on every run.

| Order | Group | People | Can be emailed | The email asks them to |
| :-: | :-- | :-: | :-: | :-- |
| 1 | Leaders, no track | 15 | 15 | Choose a track |
| 2 | Leaders on SWE, no theme | 13 | 13 | Choose a theme |
| 3 | Not in a team | 120 | 116 | Create or join a team |
| 4 | Leaders, already chosen | 57 | 56 | Get the whole team verified on Discord |
| | **Total** | **205** | **200** | |

- The other 98 participants are teammates. They get no email; the leader is asked to share the steps.
- Leaders who still have to choose go first, because only they can do it. Inside each group, full teams come first, then the earliest registrations.
- One more person is registered without a team but belongs to the organising team, so the script skips them.
- Earlier emails to 5 people bounced. The script skips them; contact them another way.

## What is personal in each email

All versions use the design of the portal launch email, with no images.

- **Name, registered email, registration ID and team name.**
- **The steps**, which differ between the groups above.
- **Leaders with free seats** also see how many teammates they can add, and are asked to turn off **Open to join requests** if their team is final.
- **People without a team** are told that having no team by the deadline means disqualification, and that a solo team is fine.
- **Discord is never shortened.** Everyone gets the same full steps: join, `/verify` and `/sync`, even if they did it before.

## If something goes wrong

- **It stopped halfway, or you ran it twice:** run it again. It reads Resend's own history, so nobody gets the same email twice, even from another laptop.
- **It says NOT COMPLETE or "quota":** wait until 5:30 AM IST and run the same script again. It sends only what is left.
- **Do not change the subject lines after sending starts.** The scripts recognise sent emails by their subject.
- After the deadline the scripts refuse to send.

## Also needed

- Post the same message in Discord `#announcements` on 27 December. It costs no quota.
- The emails give a deadline, but the portal does not close by itself. If choices must stop on 31 December, someone has to change `PORTAL_STAGE` and redeploy.

## Where the code is

| File | What it does |
| :-- | :-- |
| [services/templates/track-theme-deadline-reminder.ts](../services/templates/track-theme-deadline-reminder.ts) | The email: design and the text for each group |
| [services/reminder-queue.ts](../services/reminder-queue.ts) | Who is in which group, and who is in which batch |
| [scripts/send-batch-1.mjs](../scripts/send-batch-1.mjs), [scripts/send-batch-2.mjs](../scripts/send-batch-2.mjs) | The two batches |
| [scripts/reminder-batch.mjs](../scripts/reminder-batch.mjs) | What both share: reads live data, respects the limit, sends. Do not run it directly |
| [tests/unit/reminder-queue.test.ts](../tests/unit/reminder-queue.test.ts) | Checks the order, no repeats, and safe names |
