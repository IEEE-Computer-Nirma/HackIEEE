# Supabase: move from the anon key to the publishable key

Supabase is replacing its old `anon` key with a new **publishable key** (`sb_publishable_...`). Their [migration guide](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys) says the old keys are deprecated in **early 2027**. An [older notice](https://github.com/orgs/supabase/discussions/29260) says late 2026. Neither gives a day.

**This repository is public. Never paste a real key into the code, an issue or a pull request.**

## When

**After the hackathon ends on 4 January 2027.** Every sign-in uses this key, so a mistake during the event locks people out. The old and new keys work side by side, so waiting costs nothing.

One thing to do **before 2 January**: open Supabase → Settings → API Keys and look for a removal date for our project. If it falls before or during the event, do the [emergency swap](#emergency-swap) early.

## What stays the same

- **Permissions.** The new key has the same rights as the old one: `anon` before sign-in, `authenticated` after. No SQL or row security changes.
- **People stay signed in.** The sign-in cookie is named after the project's address, not the key.
- **Libraries.** Our `@supabase/supabase-js` 2.118.0 already knows the new key format. No update needed.
- **Live updates.** Supabase limits these to 24 hours for people who are not signed in. We use them only in the portal and `/admin`, where everyone is.

## What changes

`NEXT_PUBLIC_SUPABASE_ANON_KEY` becomes `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

| Place | Change |
|---|---|
| `app/lib/supabase/client.ts` | Browser client |
| `app/lib/supabase/server.ts` | Two clients: `getSupabaseSSRClient` and `getSupabaseServerClient` |
| `app/auth/callback/route.ts` | Google sign-in and email links |
| `tests/unit/supabase-admin-client.test.ts` | The name in the "does not fall back" test |
| `.env.local.example`, `README.md`, `docs/setup.md`, `AGENTS.md` | The name and where to find the key |
| `hackieee-judges` repository: `lib/auth.ts`, `.env.example` | The same rename, in its own pull request |

## Steps

1. [ ] Supabase → Settings → API Keys: create the publishable key. This does not turn off the old one.
2. [ ] Add `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel for Production and Preview, on the `hack-ieee` project and the judges' project. **Keep the old variable.** Do this before merging: the value is built into the site, so a build without it breaks every sign-in.
3. [ ] Add it to `.env.local` on each of our computers.
4. [ ] Make the changes above on a branch. Run `npm run build` and the tests.
5. [ ] Test on localhost (list below), then merge and let Vercel deploy.
6. [ ] Test again on the live site.
7. [ ] Do the same for the judges' portal.
8. [ ] After a few quiet days, delete the old variable from Vercel and `.env.local`.

### What to test

- [ ] Sign in with Google, and with email and password
- [ ] Reload the portal while already signed in from before the change
- [ ] Change the password in Profile Settings
- [ ] Change something in a team and see it update on a second device without reloading
- [ ] `/admin` opens for an organizer, updates live, and still refuses everyone else
- [ ] Judges' portal: sign in with Google

## If something breaks

Roll back to the previous deployment in Vercel. It still has the old key inside, and the old key still works. This is why the old key must stay on until everything is tested.

## Emergency swap

If there is no time for the full change: put the new publishable key into the **existing** `NEXT_PUBLIC_SUPABASE_ANON_KEY` variable in Vercel and redeploy. No code change is needed, because the code only passes the value on. Do it for the judges' portal too, then do the rename later.

## Not part of this: the service role key

Do **not** turn off the old keys in Supabase yet, and do not change `SUPABASE_SERVICE_ROLE_KEY`. The old `service_role` key is still in use:

- This site uses it for every server read and write, and for the email scripts.
- The judges' portal also uses it to encrypt judges' passwords and sign their sessions. Changing it signs every judge out, and all their passwords must be set again.

It is being replaced as well, by a secret key (`sb_secret_...`), so it needs its own plan after the event. Give the judges' portal a separate encryption secret first. Only when both sites are off both old keys can the old ones be turned off.

Also, never rotate the project's JWT secret as part of this work. That signs everyone out.
