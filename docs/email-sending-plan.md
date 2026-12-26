# Email sending plan: tracks, themes and Discord

Two goals, both by **31 December 2026, 11:59 PM IST**:

1. Every team has a track (ML, or SWE with a theme), so judges can be assigned.
2. **Every participant** verifies and syncs on Discord. This step is compulsory and is the same in every email.

**The rule:** in a team, only the leader gets the email and passes it on. Not in a team, the person gets it.

The reasons behind the order are in [notification-and-judging-strategy-plan.md](notification-and-judging-strategy-plan.md).

## Start here (for Ridham)

The script is [scripts/send-group-reminders.mjs](../scripts/send-group-reminders.mjs). Run everything from the project folder.

**1. Get the latest code** (once):

```powershell
git pull origin main
```

```powershell
npm install
```

You need Node 22.18 or newer (check with `node -v`) and `.env.local` with the live Supabase and Resend keys. Ask Priyansh for them privately; never put them on GitHub.

**2. See who gets an email now.** This sends nothing. Before batch 1, "This run" should say about 100:

```powershell
npm run mail:plan
```

**3. Send batch 1:** 28 leaders who must choose, then 72 people without a team.

```powershell
npm run mail:send
```

**4. Send batch 2 after the next 5:30 AM IST:** 44 people without a team, then 56 leaders who have chosen. It is the same command, because the script knows who already got an email:

```powershell
npm run mail:send
```

**5. Send the last reminders on 30 and 31 December,** once each day, after 5:30 AM IST. Same command again:

```powershell
npm run mail:send
```

To see the emails in your own inbox first, use your own address here. This uses 4 of the day's 100, so 4 people move from batch 1 or 2 to the next day:

```powershell
npm run mail:test you@example.com
```

## The limit

- Resend's free plan allows **100 emails a day**. It goes back to zero at 00:00 UTC, which is **5:30 AM IST**. A "day" below runs from 5:30 AM to 5:30 AM.
- We use all 100. The portal sends no team invite or password emails, and registration confirmations have stopped because registration is closed.
- The script checks how much of today's 100 is already used and sends only what fits.

## Who gets what

Live numbers from 27 December 2026, 12:15 AM IST. The script counts again on every run.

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

## Day by day

Run it once a day, any time after 5:30 AM IST. 10 AM is a good time.

| Day | What goes out | Emails |
| :-- | :-- | :-: |
| 27 Dec | **Batch 1:** all 28 leaders who must choose, then 72 people without a team | 100 |
| 28 Dec | **Batch 2:** the other 44 people without a team, then 56 leaders who have chosen | 100 |
| 29 Dec | Nothing. Gives people time to act | 0 |
| 30 Dec | Last reminders, leaders first | up to 100 |
| 31 Dec | Last reminders to whoever is left | up to 44 |

It is spread over days only because of Resend's limit of 100 emails a day. Test samples count too: sending yourself the four samples leaves 96 for that day, and the last 4 go out on 29 December.

Only leaders who must choose and people without a team get a last reminder, and they drop out once they have acted. If you start late, run the same command each day and the script adjusts.

## Send to one group only

Not needed for the two batches. The daily limit still applies:

```powershell
node --env-file=.env.local scripts/send-group-reminders.mjs --send --segment leaders
```

```powershell
node --env-file=.env.local scripts/send-group-reminders.mjs --send --segment no-team
```

```powershell
node --env-file=.env.local scripts/send-group-reminders.mjs --send --segment ready
```

`ready` means leaders whose team has already chosen.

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
| [services/templates/track-theme-deadline-reminder.ts](../services/templates/track-theme-deadline-reminder.ts) | The email: design and the text for each group |
| [services/reminder-queue.ts](../services/reminder-queue.ts) | Who is in which group, and in what order |
| [scripts/send-group-reminders.mjs](../scripts/send-group-reminders.mjs) | Reads live data, respects the limit, sends |
| [tests/unit/reminder-queue.test.ts](../tests/unit/reminder-queue.test.ts) | Checks the order, no repeats, and safe names |
