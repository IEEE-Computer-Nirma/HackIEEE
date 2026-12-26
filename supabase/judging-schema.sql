-- ==============================================================================
-- HackIEEE 2027: Live Judging Schema (Introspected from Supabase OpenAPI)
-- ==============================================================================
-- Captures all live judging tables, view, and RPC signatures present in `public`.
-- ==============================================================================

-- 1. Judging Track Settings
CREATE TABLE IF NOT EXISTS public.judging_track_settings (
  theme TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  short_label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  target_judges_count INT NOT NULL DEFAULT 3,
  sort_order INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Judging Global Settings / Revision Counter
CREATE TABLE IF NOT EXISTS public.judging_settings (
  id INT PRIMARY KEY DEFAULT 1,
  revision BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Judge Profiles (Auth & Login Tracking)
CREATE TABLE IF NOT EXISTS public.judge_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_admin BOOLEAN NOT NULL DEFAULT false,
  password_hash TEXT,
  password_set_at TIMESTAMPTZ,
  login_tries INT NOT NULL DEFAULT 0,
  login_since TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 4. Judge Users (Theme Roster)
CREATE TABLE IF NOT EXISTS public.judge_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  theme TEXT NOT NULL REFERENCES public.judging_track_settings(theme),
  title TEXT,
  organization TEXT,
  email TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. Judge Assignments & Scores
CREATE TABLE IF NOT EXISTS public.judge_assignments (
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  judge_id UUID NOT NULL REFERENCES public.judge_profiles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  technology SMALLINT,
  design SMALLINT,
  business SMALLINT,
  presentation SMALLINT,
  inspiration SMALLINT,
  total SMALLINT,
  scored_at TIMESTAMPTZ,
  PRIMARY KEY (team_id, judge_id)
);

-- 6. Judging Teams View (teams + project_submissions projection)
CREATE OR REPLACE VIEW public.judging_teams AS
SELECT
  t.id AS team_id,
  t.team_code,
  t.name AS team_name,
  t.leader_name,
  t.leader_university,
  t.member_count,
  ps.project_title,
  ps.tagline,
  ps.description,
  ps.tech_stack,
  ps.github_url,
  ps.youtube_url,
  ps.live_demo_url,
  ps.submitted_at,
  COALESCE(ps.updated_at, t.updated_at) AS updated_at
FROM public.teams t
LEFT JOIN public.project_submissions ps ON ps.team_id = t.id;

-- Live Judging RPC Signatures present in `public`:
--   public.judging_state()
--   public.judging_bump_revision()
--   public.judging_fill()
--   public.judging_project(p_team_id uuid)
--   public.judging_password(p_email text)
--   public.judging_save_person(p_judge_id uuid, p_name text, p_email text, p_is_admin boolean, p_password_hash text)
--   public.judging_set_judge_active(p_judge_id uuid, p_active boolean)
--   public.judging_allocate(p_team_id uuid, p_judge_id uuid, p_on boolean)
--   public.judging_submit_score(p_judge_id uuid, p_team_id uuid, p_technology int, p_design int, p_business int, p_presentation int, p_inspiration int)
--   public.rls_auto_enable()
