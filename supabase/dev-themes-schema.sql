-- ==============================================================================
-- HackIEEE 2027: Dev Track Sub-Theme Enum & Team Column Migration
-- ==============================================================================
-- Execute this script in:
-- Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run
-- Strictly preserves public.registrations without altering any columns/types.
-- ==============================================================================

-- 1. Create Postgres enum for the 3 SWE / Dev Track semi-open themes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'dev_track_theme' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.dev_track_theme AS ENUM (
      'healthcare',
      'sustainability',
      'fintech'
    );
  END IF;
END
$$;

-- 2. Add nullable dev_theme column to public.teams
ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS dev_theme public.dev_track_theme;

CREATE INDEX IF NOT EXISTS idx_teams_dev_theme
  ON public.teams (dev_theme)
  WHERE dev_theme IS NOT NULL;
