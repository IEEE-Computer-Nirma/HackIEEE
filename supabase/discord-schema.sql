-- ==============================================================================
-- HackIEEE 2027: Discord Verification & Role Sync Schema
-- ==============================================================================
-- Execute this script in:
-- Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run
-- Strictly preserves public.registrations without altering any columns/types.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.discord_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_row_id BIGINT UNIQUE NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  discord_user_id TEXT UNIQUE,
  discord_username TEXT,
  verification_code TEXT UNIQUE,
  code_expires_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_discord_links_code
  ON public.discord_links (verification_code)
  WHERE verification_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_discord_links_discord_user
  ON public.discord_links (discord_user_id)
  WHERE discord_user_id IS NOT NULL;

-- Lock down table completely for anon/authenticated clients;
-- accessed strictly server-side via SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE public.discord_links ENABLE ROW LEVEL SECURITY;
