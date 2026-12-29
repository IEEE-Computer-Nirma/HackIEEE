# Supabase: move from the anon key to the publishable key

Supabase is replacing its old `anon` key with a new **publishable key** (`sb_publishable_...`). Their [migration guide](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys) says the old keys are deprecated in **early 2027**. An [older notice](https://github.com/orgs/supabase/discussions/29260) says late 2026. Neither gives a day.

**This repository is public. Never paste a real key into the code, an issue or a pull request.**

## When

**Now, before the hackathon.** Add both new keys in Vercel first, then merge.

The code is ready on the `supabase-publishable-key` branch. It reads only the new key, so **add it in Vercel before merging**, or nobody can sign in.

One thing to do **before 2 January**: open Supabase → Settings → API Keys and look for a removal date for our project. If it falls before or during the event, do the steps below early.

## What stays the same

- **Permissions.** The new key has the same rights as the old one: `anon` before sign-in, `authenticated` after. No SQL or row security changes.
- **People stay signed in.** The sign-in cookie is named after the project's address, not the key.
- **Libraries.** Our `@supabase/supabase-js` 2.118.0 already knows the new key format. No update needed.
- **Live updates.** Supabase limits these to 24 hours for people who are not signed in. We use them only in the portal and `/admin`, where everyone is.

## What changes

`NEXT_PUBLIC_SUPABASE_ANON_KEY` becomes `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

| Place | Change |
|---|---|
| `app/lib/supabase/public-key.ts` | New: the only place that reads the key |
| `app/lib/supabase/client.ts`, `app/lib/supabase/server.ts`, `app/auth/callback/route.ts` | Ask `public-key.ts` for it |
| `.env.local.example`, `README.md`, `docs/setup.md`, `AGENTS.md` | The new name and where to find the key |
| `hackieee-judges` repository: `lib/auth.ts`, `.env.example` | Still to do, in its own pull request |

## Steps

1. [ ] Supabase → Settings → API Keys → **Publishable and secret API keys**: create the keys. This does not turn off the old ones.
2. [ ] In `.env.local`, set `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the new key.
3. [ ] Test the `supabase-publishable-key` branch on localhost (list below).
4. [ ] Add `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel for Production and Preview, on the `hack-ieee` project. The code no longer reads the old variable.
5. [ ] Merge the branch and let Vercel deploy. If the variable is added after merging, redeploy: the key is built into the site.
6. [ ] Test again on the live site.
7. [ ] Do the same for the judges' portal.
8. [ ] After testing, delete the old `NEXT_PUBLIC_SUPABASE_ANON_KEY` variable from Vercel.

### What to test

- [ ] Sign in with Google, and with email and password
- [ ] Reload the portal while already signed in from before the change
- [ ] Change the password in Profile Settings
- [ ] Change something in a team and see it update on a second device without reloading
- [ ] `/admin` opens for an organizer, updates live, and still refuses everyone else
- [ ] Judges' portal: sign in with Google

## If something breaks

Roll back to the previous deployment in Vercel. It still has the old key inside, so this works only while the old keys are still on.

## The service role key

`SUPABASE_SERVICE_ROLE_KEY` keeps its name, and its value becomes the new secret key (`sb_secret_...`). Set it in Vercel together with the publishable key, for both sites.

The judges' portal encrypts judges' passwords with this value, so set every judge's password again after changing it.

Turn off the old keys in Supabase only when both sites, and everyone's `.env.local`, use the new ones.
