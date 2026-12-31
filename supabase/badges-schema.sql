-- ==============================================================================
-- HackIEEE 2027: Participant Badges & Official Team Awards
-- ==============================================================================
-- Apply after teams-schema.sql. Organizers enter placements in team_awards,
-- then publish them by setting portal_config.results_published_at.
-- This script is additive and safe to run more than once.
-- ======================================================================

ALTER TABLE public.portal_config
  ADD COLUMN IF NOT EXISTS results_published_at TIMESTAMPTZ;

-- The composite foreign key below keeps an award attached to the team's
-- recorded track. `teams.id` remains the primary key; this index supplies the
-- exact referenced pair required by PostgreSQL.
CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_id_track_id_unique
  ON public.teams (id, track_id);

CREATE TABLE IF NOT EXISTS public.team_awards (
  team_id UUID PRIMARY KEY,
  track_id UUID NOT NULL,
  placement TEXT NOT NULL CHECK (placement IN ('winner', 'runner_up')),
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT team_awards_team_track_fkey
    FOREIGN KEY (team_id, track_id)
    REFERENCES public.teams (id, track_id)
    ON UPDATE RESTRICT
    ON DELETE CASCADE,
  CONSTRAINT team_awards_track_placement_key UNIQUE (track_id, placement)
);

ALTER TABLE public.team_awards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on team_awards" ON public.team_awards;
CREATE POLICY "Service role full access on team_awards"
  ON public.team_awards
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

REVOKE ALL ON TABLE public.team_awards FROM anon, authenticated;
GRANT ALL ON TABLE public.team_awards TO service_role;
