# Kiro credit links: go-live plan

We have 300 Kiro credit links. Each registered participant can claim one in the portal, first come, first served. Participants come first; organisers hold back by choice, and no rule in the code stops them.

**This repository is public. Never paste a real link here, in the code, in an issue or in a pull request. Real links live only in Supabase.**

## Where things stand

- [x] Database file, claim card, organiser tab and docs are built
- [x] Tested on a temporary database: 320 people racing for 300 links, and exactly 300 got one each
- [x] Code merged into `main`
- [ ] Database file run in our Supabase
- [ ] 300 links loaded
- [ ] One real claim tested on the live site
- [ ] Claiming opens on 2 January and is announced
- [ ] Claiming closed and leftovers used

## Before opening

Query numbers refer to [`supabase/queries.sql`](../supabase/queries.sql). Queries that change something sit inside `/* */`, so copy only the part between those marks.

1. **Create the table.** Run all of [`supabase/kiro-schema.sql`](../supabase/kiro-schema.sql) in the Supabase SQL Editor. The result should show `true`, `true`, `2027-01-02 00:00:00`. Running it twice does no harm.
2. **Load the links.** Copy query 9 into a new query in Supabase, paste the links one per line, and run it. If any line is not an `https://` link, nothing is loaded, so fix that line and run it again.
3. **Count them.** Query 10 should say 300 in total and 0 claimed. A lower number means the list had repeats.
4. **Look at the organiser page.** In `/admin`, **Kiro credits** should show 300 links and "opens 2 Jan". The portal card stays hidden until then.
5. **Check that login is open.** `AUTH_NAV_MODE` must be `both` or `login_only`. With the other two values nobody can reach the portal, so nobody can claim.

## Opening day

The card appears and claiming opens on its own on **2 January 2027 at 12:00 AM IST**. Nobody has to switch anything on, and the database refuses claims before that. Query 11 changes the time.

1. **Announce the time on Discord** a day ahead, so everyone has a fair chance.
2. **Test it right after it opens.** One person signs in to the live portal, claims a link and opens it. This uses up one link, which that person keeps.
3. **If the test works, post the message.** If it does not, close claiming (query 11) and fix it first.

Message to post:

> Kiro credits for HackIEEE 2027 are open. Sign in to the portal, go to Overview and press "Claim my link". One link per person, first come, first served. Your link stays in your portal, so you can come back to it. Please do not share it.

## While it is open

Open `/admin` and choose **Kiro credits** to see who claimed, what is left, and who has not claimed yet. It shows only the last 6 characters of each link.

| Problem | What to do |
|---|---|
| Someone's link does not work | Run query 15 with their registration ID. They can then claim another, and the broken link is not given to anyone else. Claiming must be open. |
| Someone cannot see the card | They need to sign in with the email they registered with. Before 2 January nobody sees it. After that, if nobody does, the links are not loaded: check query 10. |
| Someone lost their link | It is still on their portal Overview, even after claiming closes. |
| Something looks wrong | Close claiming with query 11. It takes effect at once, with no redeploy. |

## Afterwards

1. Remind the people who have not claimed. Query 13 lists them.
2. Once participants have had a fair chance, organisers can claim from the portal like anyone else.
3. Close claiming with query 11. People who claimed keep seeing their link; for everyone else the card disappears.

## Still to decide

- **Terms, section 2.4.** It mentions "per-team allocation caps" for Kiro credits, but we give one link per person. Change the terms or confirm the line is still correct.

## Do not

- Clear `claimed_at` on a link. That would hand a used link to someone else.
- Edit `public.registrations` to fix a claim.
- Send the full list of links to anyone or put it in a shared document.
