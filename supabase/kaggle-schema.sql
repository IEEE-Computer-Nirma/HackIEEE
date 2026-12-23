-- ==============================================================================
-- HackIEEE 2027: Verified Kaggle IDs
-- Run once in the Supabase SQL Editor (safe to run again).
--
-- A participant proves a Kaggle account is theirs by putting a one-time code in
-- their Kaggle bio. kaggle_username is only ever set after that check, so a
-- non-null kaggle_username always means "verified". While someone is part-way
-- through (or switching accounts) the new ID waits in pending_username, and the
-- ID they already verified keeps counting on the leaderboard.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.kaggle_links (
  registration_row_id BIGINT PRIMARY KEY REFERENCES public.registrations(id) ON DELETE CASCADE,
  kaggle_username TEXT CHECK (kaggle_username ~ '^[A-Za-z0-9_-]{1,60}$'),
  -- Kaggle usernames are case-insensitive: one Kaggle account, one participant.
  kaggle_username_key TEXT GENERATED ALWAYS AS (lower(kaggle_username)) STORED UNIQUE,
  verified_at TIMESTAMPTZ,
  pending_username TEXT CHECK (pending_username ~ '^[A-Za-z0-9_-]{1,60}$'),
  verification_code TEXT,
  code_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT kaggle_links_verified_pair CHECK ((kaggle_username IS NULL) = (verified_at IS NULL))
);

-- Server-only table: RLS on with no policies, and no direct grants to browsers.
ALTER TABLE public.kaggle_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kaggle_links FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kaggle_links TO service_role;

-- Make the new table visible to the API straight away.
NOTIFY pgrst, 'reload schema';

-- Check: both columns should come back true.
SELECT
  to_regclass('public.kaggle_links') IS NOT NULL AS kaggle_links_ready,
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.kaggle_links'::regclass) AS locked_down;
