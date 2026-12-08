-- ==============================================================================
-- HackIEEE 2027: Participant Accounts, Teams, Invites & Atomic Concurrency RPCs
-- ==============================================================================
-- Execute this script in:
-- Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run
-- Strictly preserves public.registrations without altering any columns/types.
-- ==============================================================================

-- 1. Participant Auth Bridge Table (maps auth.users <-> public.registrations)
CREATE TABLE IF NOT EXISTS public.participant_accounts (
  auth_user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  registration_row_id BIGINT UNIQUE NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  registration_id TEXT UNIQUE NOT NULL,
  primary_email TEXT NOT NULL,
  linked_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  last_login_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_participant_accounts_email
  ON public.participant_accounts (lower(primary_email));

-- 2. Teams Table (contains zero PII; safe for cached public directory listing)
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  title TEXT,
  avatar TEXT NOT NULL DEFAULT 'sand-crest',
  description TEXT NOT NULL,
  track_preference TEXT,
  leader_registration_row_id BIGINT UNIQUE NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  leader_name TEXT NOT NULL,
  leader_university TEXT NOT NULL,
  member_count INT NOT NULL DEFAULT 1,
  max_members INT NOT NULL DEFAULT 4 CHECK (max_members BETWEEN 1 AND 4),
  is_recruiting BOOLEAN NOT NULL DEFAULT true,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Idempotent column upgrades for existing deployments
ALTER TABLE public.teams ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.teams ADD COLUMN IF NOT EXISTS avatar TEXT NOT NULL DEFAULT 'sand-crest';

-- Case-insensitive unique team names
CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_lower_name
  ON public.teams (lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_teams_recruiting
  ON public.teams (is_recruiting, created_at DESC)
  WHERE is_recruiting = true AND is_locked = false;

-- 3. Team Members Table (strictly enforces 1 team per participant)
CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  registration_row_id BIGINT UNIQUE NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('leader', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_team_members_team_id
  ON public.team_members (team_id);

-- 4. Team Invites & Join Requests Table
CREATE TABLE IF NOT EXISTS public.team_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  inviter_registration_row_id BIGINT NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  invitee_email TEXT NOT NULL,
  invitee_registration_row_id BIGINT REFERENCES public.registrations(id) ON DELETE CASCADE,
  direction TEXT NOT NULL DEFAULT 'invite' CHECK (direction IN ('invite', 'request')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'revoked', 'expired')),
  message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  responded_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_team_invites_unique_pending
  ON public.team_invites (team_id, lower(invitee_email), direction)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_team_invites_invitee_email
  ON public.team_invites (lower(invitee_email), status);

CREATE INDEX IF NOT EXISTS idx_team_invites_team_status
  ON public.team_invites (team_id, status);

-- 5. Trigger: Keep teams.member_count & updated_at synchronized automatically
CREATE OR REPLACE FUNCTION public.sync_team_member_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team_id UUID;
BEGIN
  v_team_id := COALESCE(NEW.team_id, OLD.team_id);
  UPDATE public.teams
  SET
    member_count = (SELECT COUNT(*)::INT FROM public.team_members WHERE team_id = v_team_id),
    updated_at = timezone('utc'::text, now())
  WHERE id = v_team_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_team_member_count ON public.team_members;
CREATE TRIGGER trg_sync_team_member_count
AFTER INSERT OR DELETE ON public.team_members
FOR EACH ROW
EXECUTE FUNCTION public.sync_team_member_count();

-- 6. Atomic RPC: Create team and add leader in a single transaction
DROP FUNCTION IF EXISTS public.create_team_with_leader(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, INT, BOOLEAN);
CREATE OR REPLACE FUNCTION public.create_team_with_leader(
  p_team_code TEXT,
  p_name TEXT,
  p_description TEXT,
  p_track_preference TEXT,
  p_leader_reg_id BIGINT,
  p_leader_name TEXT,
  p_leader_university TEXT,
  p_max_members INT DEFAULT 4,
  p_is_recruiting BOOLEAN DEFAULT true,
  p_title TEXT DEFAULT NULL,
  p_avatar TEXT DEFAULT 'sand-crest'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team_id UUID;
  v_existing_team UUID;
BEGIN
  IF char_length(COALESCE(p_avatar, '')) > 16500 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team avatar payload is too large (max ~12 KB).');
  END IF;

  SELECT team_id INTO v_existing_team
  FROM public.team_members
  WHERE registration_row_id = p_leader_reg_id
  LIMIT 1;

  IF v_existing_team IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'You already belong to a team. Leave or disband your current team first.');
  END IF;

  INSERT INTO public.teams (
    team_code,
    name,
    title,
    avatar,
    description,
    track_preference,
    leader_registration_row_id,
    leader_name,
    leader_university,
    member_count,
    max_members,
    is_recruiting
  )
  VALUES (
    p_team_code,
    trim(p_name),
    NULLIF(trim(COALESCE(p_title, '')), ''),
    COALESCE(NULLIF(trim(COALESCE(p_avatar, '')), ''), 'sand-crest'),
    trim(p_description),
    NULLIF(trim(COALESCE(p_track_preference, '')), ''),
    p_leader_reg_id,
    trim(p_leader_name),
    trim(p_leader_university),
    1,
    LEAST(GREATEST(p_max_members, 1), 4),
    p_is_recruiting
  )
  RETURNING id INTO v_team_id;

  INSERT INTO public.team_members (team_id, registration_row_id, role)
  VALUES (v_team_id, p_leader_reg_id, 'leader');

  -- Expire any pending outgoing requests/incoming invites for this user now that they lead a team
  UPDATE public.team_invites
  SET status = 'expired', responded_at = timezone('utc'::text, now())
  WHERE status = 'pending'
    AND invitee_registration_row_id = p_leader_reg_id;

  RETURN jsonb_build_object('success', true, 'team_id', v_team_id, 'team_code', p_team_code);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team name is already taken or you are already registered in another team.');
END;
$$;

-- 7. Atomic RPC: Accept team invite or leader-approve join request (FOR UPDATE lock)
CREATE OR REPLACE FUNCTION public.accept_team_invite(
  p_invite_id UUID,
  p_actor_reg_id BIGINT,
  p_actor_email TEXT,
  p_actor_college_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.team_invites%ROWTYPE;
  v_team public.teams%ROWTYPE;
  v_target_reg_id BIGINT;
  v_existing_membership UUID;
  v_new_count INT;
BEGIN
  SELECT * INTO v_inv
  FROM public.team_invites
  WHERE id = p_invite_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invitation not found.');
  END IF;

  IF v_inv.status <> 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'This invitation is no longer pending.');
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = v_inv.team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team no longer exists.');
  END IF;

  IF v_team.is_locked THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team rosters are locked for HackIEEE 2027.');
  END IF;

  IF v_inv.direction = 'invite' THEN
    IF NOT (
      v_inv.invitee_registration_row_id = p_actor_reg_id
      OR lower(v_inv.invitee_email) = lower(trim(p_actor_email))
      OR (p_actor_college_email IS NOT NULL AND lower(v_inv.invitee_email) = lower(trim(p_actor_college_email)))
    ) THEN
      RETURN jsonb_build_object('success', false, 'error', 'You are not authorized to accept this invitation.');
    END IF;
    v_target_reg_id := p_actor_reg_id;
  ELSIF v_inv.direction = 'request' THEN
    IF v_team.leader_registration_row_id <> p_actor_reg_id THEN
      RETURN jsonb_build_object('success', false, 'error', 'Only the team leader can approve join requests.');
    END IF;
    IF v_inv.invitee_registration_row_id IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'Requester registration could not be verified.');
    END IF;
    v_target_reg_id := v_inv.invitee_registration_row_id;
  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'Invalid invitation type.');
  END IF;

  IF v_team.member_count >= v_team.max_members THEN
    RETURN jsonb_build_object('success', false, 'error', 'This team has already reached the maximum of 4 members.');
  END IF;

  SELECT id INTO v_existing_membership
  FROM public.team_members
  WHERE registration_row_id = v_target_reg_id
  LIMIT 1;

  IF v_existing_membership IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Participant already belongs to an active team.');
  END IF;

  INSERT INTO public.team_members (team_id, registration_row_id, role)
  VALUES (v_team.id, v_target_reg_id, 'member');

  UPDATE public.team_invites
  SET
    status = 'accepted',
    invitee_registration_row_id = COALESCE(invitee_registration_row_id, v_target_reg_id),
    responded_at = timezone('utc'::text, now())
  WHERE id = v_inv.id;

  -- Expire other pending invites/requests for this participant
  UPDATE public.team_invites
  SET status = 'expired', responded_at = timezone('utc'::text, now())
  WHERE id <> v_inv.id
    AND status = 'pending'
    AND (
      invitee_registration_row_id = v_target_reg_id
      OR (v_inv.direction = 'invite' AND (
        lower(invitee_email) = lower(trim(p_actor_email))
        OR (p_actor_college_email IS NOT NULL AND lower(invitee_email) = lower(trim(p_actor_college_email)))
      ))
    );

  SELECT member_count INTO v_new_count FROM public.teams WHERE id = v_team.id;

  -- Automatically disable recruiting flag if team is now full
  IF v_new_count >= v_team.max_members THEN
    UPDATE public.teams SET is_recruiting = false WHERE id = v_team.id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'team_id', v_team.id,
    'member_count', v_new_count
  );
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'error', 'Participant already joined another team.');
END;
$$;

-- 8. Atomic RPC: Leave, kick, or disband team safely
CREATE OR REPLACE FUNCTION public.leave_or_disband_team(
  p_team_id UUID,
  p_actor_reg_id BIGINT,
  p_target_reg_id BIGINT DEFAULT NULL,
  p_disband BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.teams%ROWTYPE;
  v_next_leader_reg BIGINT;
  v_next_leader_name TEXT;
  v_next_leader_uni TEXT;
BEGIN
  SELECT * INTO v_team
  FROM public.teams
  WHERE id = p_team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team not found.');
  END IF;

  IF v_team.is_locked THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team rosters are locked.');
  END IF;

  -- Disband entire team (Leader only)
  IF p_disband THEN
    IF v_team.leader_registration_row_id <> p_actor_reg_id THEN
      RETURN jsonb_build_object('success', false, 'error', 'Only the team leader can disband the team.');
    END IF;
    DELETE FROM public.teams WHERE id = v_team.id;
    RETURN jsonb_build_object('success', true, 'action', 'disbanded');
  END IF;

  -- Leader removing a specific member
  IF p_target_reg_id IS NOT NULL AND p_target_reg_id <> p_actor_reg_id THEN
    IF v_team.leader_registration_row_id <> p_actor_reg_id THEN
      RETURN jsonb_build_object('success', false, 'error', 'Only the team leader can remove members.');
    END IF;
    DELETE FROM public.team_members
    WHERE team_id = v_team.id AND registration_row_id = p_target_reg_id;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'Member not found in this team.');
    END IF;
    RETURN jsonb_build_object('success', true, 'action', 'kicked');
  END IF;

  -- Actor leaving the team themselves
  DELETE FROM public.team_members
  WHERE team_id = v_team.id AND registration_row_id = p_actor_reg_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'You are not a member of this team.');
  END IF;

  -- If the leader left, promote earliest remaining member or delete empty team
  IF v_team.leader_registration_row_id = p_actor_reg_id THEN
    SELECT tm.registration_row_id, r.full_name, r.university
    INTO v_next_leader_reg, v_next_leader_name, v_next_leader_uni
    FROM public.team_members tm
    JOIN public.registrations r ON r.id = tm.registration_row_id
    WHERE tm.team_id = v_team.id
    ORDER BY tm.joined_at ASC
    LIMIT 1;

    IF v_next_leader_reg IS NULL THEN
      DELETE FROM public.teams WHERE id = v_team.id;
      RETURN jsonb_build_object('success', true, 'action', 'disbanded');
    ELSE
      UPDATE public.team_members
      SET role = 'leader'
      WHERE team_id = v_team.id AND registration_row_id = v_next_leader_reg;

      UPDATE public.teams
      SET
        leader_registration_row_id = v_next_leader_reg,
        leader_name = v_next_leader_name,
        leader_university = v_next_leader_uni
      WHERE id = v_team.id;

      RETURN jsonb_build_object('success', true, 'action', 'left_and_promoted');
    END IF;
  END IF;

  RETURN jsonb_build_object('success', true, 'action', 'left');
END;
$$;

-- 9. Enable Row Level Security (RLS)
ALTER TABLE public.participant_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_invites ENABLE ROW LEVEL SECURITY;

-- Service Role full access
DROP POLICY IF EXISTS "Service role full access on participant_accounts" ON public.participant_accounts;
CREATE POLICY "Service role full access on participant_accounts"
  ON public.participant_accounts FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on teams" ON public.teams;
CREATE POLICY "Service role full access on teams"
  ON public.teams FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on team_members" ON public.team_members;
CREATE POLICY "Service role full access on team_members"
  ON public.team_members FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on team_invites" ON public.team_invites;
CREATE POLICY "Service role full access on team_invites"
  ON public.team_invites FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Authenticated user policies
DROP POLICY IF EXISTS "Users read own participant account" ON public.participant_accounts;
CREATE POLICY "Users read own participant account"
  ON public.participant_accounts FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

DROP POLICY IF EXISTS "Authenticated users read public teams" ON public.teams;
CREATE POLICY "Authenticated users read public teams"
  ON public.teams FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users read own team members" ON public.team_members;
CREATE POLICY "Users read own team members"
  ON public.team_members FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.participant_accounts pa
      JOIN public.team_members my_tm ON my_tm.registration_row_id = pa.registration_row_id
      WHERE pa.auth_user_id = auth.uid() AND my_tm.team_id = team_members.team_id
    )
  );

DROP POLICY IF EXISTS "Users read own or team invites" ON public.team_invites;
CREATE POLICY "Users read own or team invites"
  ON public.team_invites FOR SELECT TO authenticated
  USING (
    lower(invitee_email) = lower(auth.jwt() ->> 'email')
    OR EXISTS (
      SELECT 1 FROM public.participant_accounts pa
      WHERE pa.auth_user_id = auth.uid()
        AND (
          pa.registration_row_id = team_invites.invitee_registration_row_id
          OR pa.registration_row_id = team_invites.inviter_registration_row_id
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.participant_accounts pa
      JOIN public.teams t ON t.leader_registration_row_id = pa.registration_row_id
      WHERE pa.auth_user_id = auth.uid() AND t.id = team_invites.team_id
    )
  );

-- 10. Enable Supabase Realtime for live portal invite notifications
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'team_invites'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.team_invites;
  END IF;
END $$;
