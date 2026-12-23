-- ==============================================================================
-- HackIEEE 2027: Participant Accounts, Tracks, Portal Config, Teams, Invites & Atomic RPCs
-- ==============================================================================
-- Execute this script in:
-- Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run
-- Strictly preserves public.registrations without altering any columns/types.
-- ==============================================================================

-- 0. Global Portal Configuration (DB-enforced deadline & caps)
CREATE TABLE IF NOT EXISTS public.portal_config (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  lock_at TIMESTAMPTZ NOT NULL DEFAULT '2027-01-02T23:59:00+05:30',
  max_team_size INT NOT NULL DEFAULT 4 CHECK (max_team_size BETWEEN 1 AND 4),
  max_pending_requests INT NOT NULL DEFAULT 3 CHECK (max_pending_requests BETWEEN 1 AND 10),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

INSERT INTO public.portal_config (id, lock_at, max_team_size, max_pending_requests)
VALUES (1, '2027-01-02T23:59:00+05:30', 4, 3)
ON CONFLICT (id) DO NOTHING;

-- 0b. Hackathon Tracks Table (read dynamically from DB)
CREATE TABLE IF NOT EXISTS public.tracks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  requires_kaggle BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

INSERT INTO public.tracks (slug, name, description, requires_kaggle, is_active, sort_order)
VALUES
  (
    'ml',
    'ML — Machine Learning',
    'Build predictive models, neural systems, or data pipelines. Leader Kaggle ID is compulsory (teammates optional).',
    true,
    true,
    1
  ),
  (
    'swe',
    'SWE — Software Engineering',
    'Build full-stack products, developer platforms, or distributed systems following scheduled submission windows.',
    false,
    true,
    2
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  requires_kaggle = EXCLUDED.requires_kaggle,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;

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

-- 2. Teams Table (contains zero PII / emails / Kaggle usernames; safe for cached directory)
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  title TEXT,
  avatar TEXT NOT NULL DEFAULT 'sand-crest',
  description TEXT NOT NULL,
  track_id UUID REFERENCES public.tracks(id) ON DELETE SET NULL,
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
ALTER TABLE public.teams ADD COLUMN IF NOT EXISTS track_id UUID REFERENCES public.tracks(id) ON DELETE SET NULL;

-- Backfill track_id from legacy track_preference if unset
UPDATE public.teams t
SET track_id = tr.id
FROM public.tracks tr
WHERE t.track_id IS NULL
  AND (
    (upper(COALESCE(t.track_preference, '')) LIKE 'ML%' AND tr.slug = 'ml')
    OR (upper(COALESCE(t.track_preference, '')) = 'SWE' AND tr.slug = 'swe')
  );

-- Case-insensitive unique team names
CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_lower_name
  ON public.teams (lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_teams_recruiting
  ON public.teams (is_recruiting, created_at DESC)
  WHERE is_recruiting = true AND is_locked = false;

-- 3. Team Members Table (strictly enforces 1 team per participant + per-member Kaggle username)
CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  registration_row_id BIGINT UNIQUE NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('leader', 'member')),
  kaggle_username TEXT,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.team_members ADD COLUMN IF NOT EXISTS kaggle_username TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_team_members_kaggle_username'
  ) THEN
    ALTER TABLE public.team_members
      ADD CONSTRAINT chk_team_members_kaggle_username
      CHECK (kaggle_username IS NULL OR kaggle_username ~ '^[A-Za-z0-9_-]{1,60}$');
  END IF;
END $$;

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
  status TEXT NOT NULL DEFAULT 'pending',
  message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  responded_at TIMESTAMPTZ
);

-- Upgrade status & message constraints idempotently
ALTER TABLE public.team_invites DROP CONSTRAINT IF EXISTS team_invites_status_check;
ALTER TABLE public.team_invites
  ADD CONSTRAINT team_invites_status_check
  CHECK (status IN ('pending', 'accepted', 'declined', 'revoked', 'withdrawn', 'expired'));

ALTER TABLE public.team_invites DROP CONSTRAINT IF EXISTS chk_team_invites_message_len;
ALTER TABLE public.team_invites
  ADD CONSTRAINT chk_team_invites_message_len
  CHECK (message IS NULL OR char_length(message) <= 300);

CREATE UNIQUE INDEX IF NOT EXISTS idx_team_invites_unique_pending
  ON public.team_invites (team_id, lower(invitee_email), direction)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_team_invites_invitee_email
  ON public.team_invites (lower(invitee_email), status);

CREATE INDEX IF NOT EXISTS idx_team_invites_team_status
  ON public.team_invites (team_id, status);

-- 4b. Project Submissions Table (1 submission row per team: GitHub repo + YouTube demo + ping telemetry)
CREATE TABLE IF NOT EXISTS public.project_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID UNIQUE NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  track_id UUID REFERENCES public.tracks(id) ON DELETE SET NULL,
  track_slug TEXT,
  project_title TEXT NOT NULL,
  tagline TEXT,
  description TEXT NOT NULL,
  tech_stack TEXT NOT NULL DEFAULT '',
  github_url TEXT NOT NULL,
  youtube_url TEXT NOT NULL,
  live_demo_url TEXT,
  kaggle_submission_url TEXT,
  ping_results JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_verified_at TIMESTAMPTZ,
  submitted_by_reg_id BIGINT REFERENCES public.registrations(id) ON DELETE SET NULL,
  submitted_by_name TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_project_submissions_track_id
  ON public.project_submissions (track_id);

-- 4c. Project Submission History (one row per save: who saved, when, which fields changed)
CREATE TABLE IF NOT EXISTS public.project_submission_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  submission_id UUID REFERENCES public.project_submissions(id) ON DELETE SET NULL,
  saved_by_reg_id BIGINT REFERENCES public.registrations(id) ON DELETE SET NULL,
  saved_by_name TEXT,
  changed_fields TEXT[] NOT NULL DEFAULT '{}',
  is_initial BOOLEAN NOT NULL DEFAULT false,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_project_submission_revisions_team_saved
  ON public.project_submission_revisions (team_id, saved_at DESC);

-- 5. Helper: time-based deadline (disabled)
-- Locking is controlled only by the PORTAL_STAGE flag, checked server-side before
-- every RPC call. portal_config.lock_at is kept as the published schedule date
-- shown in the portal header, but it no longer locks anything by itself.
CREATE OR REPLACE FUNCTION public.is_portal_deadline_passed()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT false;
$$;

-- 5b. Trigger: Keep teams.member_count & updated_at synchronized automatically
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
DROP FUNCTION IF EXISTS public.create_team_with_leader(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, INT, BOOLEAN, TEXT, TEXT);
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
  p_avatar TEXT DEFAULT 'sand-crest',
  p_track_id UUID DEFAULT NULL,
  p_leader_email TEXT DEFAULT NULL,
  p_leader_college_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team_id UUID;
  v_existing_team UUID;
  v_track public.tracks%ROWTYPE;
  v_resolved_pref TEXT;
BEGIN
  IF public.is_portal_deadline_passed() THEN
    RETURN jsonb_build_object('success', false, 'error', 'The team and track lock deadline has passed.');
  END IF;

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

  v_resolved_pref := NULLIF(trim(COALESCE(p_track_preference, '')), '');
  IF p_track_id IS NOT NULL THEN
    SELECT * INTO v_track FROM public.tracks WHERE id = p_track_id AND is_active = true;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'Selected track is invalid or inactive.');
    END IF;
    v_resolved_pref := upper(v_track.slug);
  END IF;

  INSERT INTO public.teams (
    team_code,
    name,
    title,
    avatar,
    description,
    track_id,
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
    p_track_id,
    v_resolved_pref,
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

  -- Expire all pending outgoing requests & incoming invites for this participant
  UPDATE public.team_invites
  SET status = 'expired', responded_at = timezone('utc'::text, now())
  WHERE status = 'pending'
    AND (
      invitee_registration_row_id = p_leader_reg_id
      OR (p_leader_email IS NOT NULL AND lower(invitee_email) = lower(trim(p_leader_email)))
      OR (p_leader_college_email IS NOT NULL AND lower(invitee_email) = lower(trim(p_leader_college_email)))
    );

  RETURN jsonb_build_object('success', true, 'team_id', v_team_id, 'team_code', p_team_code);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team name is already taken or you are already registered in another team.');
END;
$$;

-- 7. Atomic RPC: Request to join an open team (enforces max 3 pending requests + row locks)
CREATE OR REPLACE FUNCTION public.request_to_join_team(
  p_team_id UUID,
  p_actor_reg_id BIGINT,
  p_actor_email TEXT,
  p_message TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.teams%ROWTYPE;
  v_existing_team UUID;
  v_pending_count INT;
  v_max_pending INT;
  v_clean_msg TEXT;
  v_req_id UUID;
BEGIN
  IF public.is_portal_deadline_passed() THEN
    RETURN jsonb_build_object('success', false, 'error', 'The team and track lock deadline has passed.');
  END IF;

  v_clean_msg := trim(COALESCE(p_message, ''));
  IF char_length(v_clean_msg) < 5 OR char_length(v_clean_msg) > 300 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Message must be between 5 and 300 characters.');
  END IF;

  SELECT team_id INTO v_existing_team
  FROM public.team_members
  WHERE registration_row_id = p_actor_reg_id
  LIMIT 1;

  IF v_existing_team IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'You already belong to a team.');
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = p_team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team not found.');
  END IF;

  IF v_team.is_locked OR NOT v_team.is_recruiting OR v_team.member_count >= v_team.max_members THEN
    RETURN jsonb_build_object('success', false, 'error', 'This team is no longer accepting join requests.');
  END IF;

  SELECT max_pending_requests INTO v_max_pending FROM public.portal_config WHERE id = 1;
  v_max_pending := COALESCE(v_max_pending, 3);

  SELECT COUNT(*)::INT INTO v_pending_count
  FROM public.team_invites
  WHERE direction = 'request'
    AND status = 'pending'
    AND invitee_registration_row_id = p_actor_reg_id;

  IF v_pending_count >= v_max_pending THEN
    RETURN jsonb_build_object(
      'success',
      false,
      'error',
      format('You can have at most %s pending join requests at a time. Withdraw one first.', v_max_pending)
    );
  END IF;

  INSERT INTO public.team_invites (
    team_id,
    inviter_registration_row_id,
    invitee_email,
    invitee_registration_row_id,
    direction,
    status,
    message
  )
  VALUES (
    p_team_id,
    p_actor_reg_id,
    lower(trim(p_actor_email)),
    p_actor_reg_id,
    'request',
    'pending',
    v_clean_msg
  )
  RETURNING id INTO v_req_id;

  RETURN jsonb_build_object('success', true, 'request_id', v_req_id);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'error', 'You already have a pending join request for this team.');
END;
$$;

-- 8. Atomic RPC: Send invite without enumerating whether email is registered or in another team
CREATE OR REPLACE FUNCTION public.send_team_invite(
  p_team_id UUID,
  p_leader_reg_id BIGINT,
  p_invitee_email TEXT,
  p_message TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.teams%ROWTYPE;
  v_clean_email TEXT;
  v_target_reg_id BIGINT;
  v_leader_email TEXT;
  v_leader_college_email TEXT;
  v_existing_membership UUID;
  v_pending_count INT;
  v_invite_id UUID;
  v_can_notify BOOLEAN := false;
BEGIN
  IF public.is_portal_deadline_passed() THEN
    RETURN jsonb_build_object('success', false, 'error', 'The team and track lock deadline has passed.');
  END IF;

  v_clean_email := lower(trim(COALESCE(p_invitee_email, '')));
  IF v_clean_email = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please enter a valid email address.');
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = p_team_id
  FOR UPDATE;

  IF NOT FOUND OR v_team.leader_registration_row_id <> p_leader_reg_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Only team leaders can send teammate invitations.');
  END IF;

  IF v_team.is_locked OR v_team.member_count >= v_team.max_members THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team is locked or already full.');
  END IF;

  SELECT lower(email), lower(college_email)
  INTO v_leader_email, v_leader_college_email
  FROM public.registrations
  WHERE id = p_leader_reg_id;

  IF v_clean_email = v_leader_email OR (v_leader_college_email IS NOT NULL AND v_clean_email = v_leader_college_email) THEN
    RETURN jsonb_build_object('success', false, 'error', 'You cannot invite yourself.');
  END IF;

  -- Check internal registration without exposing status externally
  SELECT id INTO v_target_reg_id
  FROM public.registrations
  WHERE lower(email) = v_clean_email
     OR (college_email IS NOT NULL AND lower(college_email) = v_clean_email)
  LIMIT 1;

  IF v_target_reg_id IS NOT NULL THEN
    SELECT team_id INTO v_existing_membership
    FROM public.team_members
    WHERE registration_row_id = v_target_reg_id
    LIMIT 1;

    -- Do NOT reveal that the target belongs to another team or is registered
    IF v_existing_membership IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', true,
        'delivered', false,
        'target_reg_id', NULL
      );
    END IF;

    -- Treat personal and college email addresses as the same recipient so a
    -- leader cannot create duplicate pending invitations for one participant.
    IF EXISTS (
      SELECT 1
      FROM public.team_invites
      WHERE team_id = p_team_id
        AND direction = 'invite'
        AND status = 'pending'
        AND invitee_registration_row_id = v_target_reg_id
    ) THEN
      RETURN jsonb_build_object(
        'success', true,
        'delivered', true,
        'target_reg_id', v_target_reg_id
      );
    END IF;
  ELSE
    -- Only persist invitations addressed to an existing participant. Keep the
    -- public response opaque so the endpoint does not reveal registration state.
    RETURN jsonb_build_object(
      'success', true,
      'delivered', false,
      'target_reg_id', NULL
    );
  END IF;

  SELECT COUNT(*)::INT INTO v_pending_count
  FROM public.team_invites
  WHERE team_id = p_team_id
    AND direction = 'invite'
    AND status = 'pending';

  IF v_pending_count >= 10 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Maximum of 10 active pending invites reached for this team.');
  END IF;

  BEGIN
    INSERT INTO public.team_invites (
      team_id,
      inviter_registration_row_id,
      invitee_email,
      invitee_registration_row_id,
      direction,
      status,
      message
    )
    VALUES (
      p_team_id,
      p_leader_reg_id,
      v_clean_email,
      v_target_reg_id,
      'invite',
      'pending',
      NULLIF(left(trim(COALESCE(p_message, '')), 300), '')
    )
    RETURNING id INTO v_invite_id;
    v_can_notify := (v_target_reg_id IS NOT NULL);
  EXCEPTION
    WHEN unique_violation THEN
      -- Opaque non-enumerating response if already pending
      v_can_notify := false;
      v_invite_id := NULL;
  END;

  RETURN jsonb_build_object(
    'success', true,
    'delivered', v_can_notify,
    'invite_id', v_invite_id,
    'target_reg_id', CASE WHEN v_can_notify THEN v_target_reg_id ELSE NULL END
  );
END;
$$;

-- 9. Atomic RPC: Respond to team invite or join request (accept / decline / revoke / withdraw)
CREATE OR REPLACE FUNCTION public.respond_team_invite(
  p_invite_id UUID,
  p_actor_reg_id BIGINT,
  p_actor_email TEXT,
  p_actor_college_email TEXT DEFAULT NULL,
  p_action TEXT DEFAULT 'accept'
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
  v_is_invitee BOOLEAN;
  v_is_leader BOOLEAN;
  v_next_status TEXT;
BEGIN
  IF p_action NOT IN ('accept', 'decline', 'revoke', 'withdraw') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid invitation action.');
  END IF;

  IF p_action = 'accept' AND public.is_portal_deadline_passed() THEN
    RETURN jsonb_build_object('success', false, 'error', 'The team and track lock deadline has passed.');
  END IF;

  SELECT * INTO v_inv
  FROM public.team_invites
  WHERE id = p_invite_id
  FOR UPDATE;

  IF NOT FOUND OR v_inv.status <> 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invitation or request not found or already handled.');
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = v_inv.team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team no longer exists.');
  END IF;

  v_is_invitee := (
    v_inv.invitee_registration_row_id = p_actor_reg_id
    OR lower(v_inv.invitee_email) = lower(trim(p_actor_email))
    OR (p_actor_college_email IS NOT NULL AND lower(v_inv.invitee_email) = lower(trim(p_actor_college_email)))
  );
  v_is_leader := (v_team.leader_registration_row_id = p_actor_reg_id);

  IF p_action <> 'accept' THEN
    IF p_action = 'revoke' AND NOT (v_inv.direction = 'invite' AND v_is_leader) THEN
      RETURN jsonb_build_object('success', false, 'error', 'Only the team leader can cancel pending invites.');
    ELSIF p_action = 'withdraw' AND NOT (v_inv.direction = 'request' AND v_inv.invitee_registration_row_id = p_actor_reg_id) THEN
      RETURN jsonb_build_object('success', false, 'error', 'You can only withdraw your own join request.');
    ELSIF p_action = 'decline' THEN
      IF v_inv.direction = 'invite' AND NOT v_is_invitee THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authorized to decline this invite.');
      ELSIF v_inv.direction = 'request' AND NOT v_is_leader THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only the team leader can reject join requests.');
      END IF;
    END IF;

    v_next_status := CASE p_action
      WHEN 'revoke' THEN 'revoked'
      WHEN 'withdraw' THEN 'withdrawn'
      ELSE 'declined'
    END;

    UPDATE public.team_invites
    SET status = v_next_status, responded_at = timezone('utc'::text, now())
    WHERE id = v_inv.id;

    RETURN jsonb_build_object(
      'success', true,
      'status', v_next_status,
      'team_id', v_team.id,
      'affected_reg_ids', jsonb_build_array(p_actor_reg_id, v_inv.invitee_registration_row_id, v_inv.inviter_registration_row_id)
    );
  END IF;

  -- Accept flow
  IF v_team.is_locked THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team rosters are locked for HackIEEE 2027.');
  END IF;

  IF v_inv.direction = 'invite' THEN
    IF NOT v_is_invitee THEN
      RETURN jsonb_build_object('success', false, 'error', 'You are not authorized to accept this invitation.');
    END IF;
    v_target_reg_id := p_actor_reg_id;
  ELSIF v_inv.direction = 'request' THEN
    IF NOT v_is_leader THEN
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

  -- Joining a team cancels all other pending requests & invites for that participant
  UPDATE public.team_invites ti
  SET status = 'expired', responded_at = timezone('utc'::text, now())
  FROM public.registrations r
  WHERE r.id = v_target_reg_id
    AND ti.id <> v_inv.id
    AND ti.status = 'pending'
    AND (
      ti.invitee_registration_row_id = v_target_reg_id
      OR lower(ti.invitee_email) = lower(r.email)
      OR (r.college_email IS NOT NULL AND lower(ti.invitee_email) = lower(r.college_email))
    );

  SELECT member_count INTO v_new_count FROM public.teams WHERE id = v_team.id;

  IF v_new_count >= v_team.max_members THEN
    UPDATE public.teams SET is_recruiting = false WHERE id = v_team.id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'team_id', v_team.id,
    'member_count', v_new_count,
    'target_reg_id', v_target_reg_id
  );
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'error', 'Participant already joined another team.');
END;
$$;

-- Keep legacy alias accept_team_invite forwarding cleanly to respond_team_invite('accept')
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
BEGIN
  RETURN public.respond_team_invite(
    p_invite_id,
    p_actor_reg_id,
    p_actor_email,
    p_actor_college_email,
    'accept'
  );
END;
$$;

-- 10. Atomic RPC: Explicit Leadership Transfer (required before leader can leave a multi-member team)
CREATE OR REPLACE FUNCTION public.transfer_team_leadership(
  p_team_id UUID,
  p_leader_reg_id BIGINT,
  p_new_leader_reg_id BIGINT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.teams%ROWTYPE;
  v_new_name TEXT;
  v_new_uni TEXT;
BEGIN
  IF public.is_portal_deadline_passed() THEN
    RETURN jsonb_build_object('success', false, 'error', 'The team and track lock deadline has passed.');
  END IF;

  IF p_leader_reg_id = p_new_leader_reg_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'You are already the team leader.');
  END IF;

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

  IF v_team.leader_registration_row_id <> p_leader_reg_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Only the current team leader can transfer leadership.');
  END IF;

  SELECT r.full_name, r.university
  INTO v_new_name, v_new_uni
  FROM public.team_members tm
  JOIN public.registrations r ON r.id = tm.registration_row_id
  WHERE tm.team_id = p_team_id
    AND tm.registration_row_id = p_new_leader_reg_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Selected participant is not a member of this team.');
  END IF;

  UPDATE public.team_members
  SET role = 'member'
  WHERE team_id = p_team_id AND registration_row_id = p_leader_reg_id;

  UPDATE public.team_members
  SET role = 'leader'
  WHERE team_id = p_team_id AND registration_row_id = p_new_leader_reg_id;

  UPDATE public.teams
  SET
    leader_registration_row_id = p_new_leader_reg_id,
    leader_name = v_new_name,
    leader_university = v_new_uni,
    updated_at = timezone('utc'::text, now())
  WHERE id = p_team_id;

  RETURN jsonb_build_object('success', true, 'new_leader_reg_id', p_new_leader_reg_id);
END;
$$;

-- 11. Atomic RPC: Leave, kick, or disband (Leader must transfer leadership before leaving multi-member team)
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
BEGIN
  IF public.is_portal_deadline_passed() THEN
    RETURN jsonb_build_object('success', false, 'error', 'The team and track lock deadline has passed.');
  END IF;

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

  -- Leader leaving a multi-member team must transfer leadership first
  IF v_team.leader_registration_row_id = p_actor_reg_id AND v_team.member_count > 1 THEN
    RETURN jsonb_build_object(
      'success',
      false,
      'error',
      'Transfer leadership to another teammate before leaving, or disband the team.'
    );
  END IF;

  DELETE FROM public.team_members
  WHERE team_id = v_team.id AND registration_row_id = p_actor_reg_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'You are not a member of this team.');
  END IF;

  -- Sole member leaving deletes the team
  IF v_team.leader_registration_row_id = p_actor_reg_id THEN
    DELETE FROM public.teams WHERE id = v_team.id;
    RETURN jsonb_build_object('success', true, 'action', 'disbanded');
  END IF;

  RETURN jsonb_build_object('success', true, 'action', 'left');
END;
$$;

-- 12. Atomic RPC: Update team details & DB track selection
CREATE OR REPLACE FUNCTION public.update_team_details_and_track(
  p_team_id UUID,
  p_leader_reg_id BIGINT,
  p_name TEXT DEFAULT NULL,
  p_title TEXT DEFAULT NULL,
  p_avatar TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_is_recruiting BOOLEAN DEFAULT NULL,
  p_track_id UUID DEFAULT NULL,
  p_clear_track BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.teams%ROWTYPE;
  v_track public.tracks%ROWTYPE;
  v_next_track_id UUID;
  v_next_pref TEXT;
BEGIN
  IF public.is_portal_deadline_passed() THEN
    RETURN jsonb_build_object('success', false, 'error', 'The team and track lock deadline has passed.');
  END IF;

  IF p_avatar IS NOT NULL AND char_length(p_avatar) > 16500 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team avatar payload is too large (max ~12 KB).');
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = p_team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team not found.');
  END IF;

  IF v_team.leader_registration_row_id <> p_leader_reg_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Only the team leader can update team details.');
  END IF;

  IF v_team.is_locked THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team is locked.');
  END IF;

  v_next_track_id := v_team.track_id;
  v_next_pref := v_team.track_preference;

  IF p_clear_track THEN
    v_next_track_id := NULL;
    v_next_pref := NULL;
  ELSIF p_track_id IS NOT NULL THEN
    SELECT * INTO v_track FROM public.tracks WHERE id = p_track_id AND is_active = true;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'Selected track is invalid or inactive.');
    END IF;
    v_next_track_id := v_track.id;
    v_next_pref := upper(v_track.slug);
  END IF;

  UPDATE public.teams
  SET
    name = COALESCE(NULLIF(trim(p_name), ''), name),
    title = CASE WHEN p_title IS NOT NULL THEN NULLIF(trim(p_title), '') ELSE title END,
    avatar = COALESCE(NULLIF(trim(p_avatar), ''), avatar),
    description = COALESCE(NULLIF(trim(p_description), ''), description),
    track_id = v_next_track_id,
    track_preference = v_next_pref,
    is_recruiting = CASE
      WHEN p_is_recruiting IS NULL THEN is_recruiting
      WHEN member_count >= max_members THEN false
      ELSE p_is_recruiting
    END,
    updated_at = timezone('utc'::text, now())
  WHERE id = p_team_id;

  RETURN jsonb_build_object('success', true, 'team_id', p_team_id);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'error', 'Another team already uses that name.');
END;
$$;

-- 13. Atomic RPC: Set or update a team member's Kaggle username (own handle, or leader updating a teammate)
DROP FUNCTION IF EXISTS public.set_member_kaggle_username(UUID, BIGINT, TEXT);
CREATE OR REPLACE FUNCTION public.set_member_kaggle_username(
  p_team_id UUID,
  p_actor_reg_id BIGINT,
  p_kaggle_username TEXT,
  p_target_reg_id BIGINT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.teams%ROWTYPE;
  v_clean TEXT;
  v_target BIGINT;
BEGIN
  IF public.is_portal_deadline_passed() THEN
    RETURN jsonb_build_object('success', false, 'error', 'The team and track lock deadline has passed.');
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = p_team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team not found.');
  END IF;

  IF v_team.is_locked THEN
    RETURN jsonb_build_object('success', false, 'error', 'Team is locked.');
  END IF;

  v_target := COALESCE(p_target_reg_id, p_actor_reg_id);
  IF v_target <> p_actor_reg_id AND v_team.leader_registration_row_id <> p_actor_reg_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Only the team leader can update a teammate''s Kaggle ID.');
  END IF;

  v_clean := NULLIF(trim(COALESCE(p_kaggle_username, '')), '');
  IF v_clean IS NOT NULL AND v_clean !~ '^[A-Za-z0-9_-]{1,60}$' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Kaggle username may only contain letters, numbers, underscores, and hyphens.');
  END IF;

  UPDATE public.team_members
  SET kaggle_username = v_clean
  WHERE team_id = p_team_id
    AND registration_row_id = v_target;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Participant is not a member of this team.');
  END IF;

  RETURN jsonb_build_object('success', true, 'kaggle_username', v_clean, 'registration_row_id', v_target);
END;
$$;

-- Portal RPCs are invoked only by authenticated server routes using service_role.
-- PostgreSQL grants EXECUTE to PUBLIC by default, which would expose these
-- SECURITY DEFINER routines to direct anonymous/authenticated RPC calls.
REVOKE EXECUTE ON FUNCTION public.is_portal_deadline_passed() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_team_member_count() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_team_with_leader(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, INT, BOOLEAN, TEXT, TEXT, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.request_to_join_team(UUID, BIGINT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.send_team_invite(UUID, BIGINT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.respond_team_invite(UUID, BIGINT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.accept_team_invite(UUID, BIGINT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.transfer_team_leadership(UUID, BIGINT, BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.leave_or_disband_team(UUID, BIGINT, BIGINT, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_team_details_and_track(UUID, BIGINT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_member_kaggle_username(UUID, BIGINT, TEXT, BIGINT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.is_portal_deadline_passed() TO service_role;
GRANT EXECUTE ON FUNCTION public.sync_team_member_count() TO service_role;
GRANT EXECUTE ON FUNCTION public.create_team_with_leader(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, INT, BOOLEAN, TEXT, TEXT, UUID, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.request_to_join_team(UUID, BIGINT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.send_team_invite(UUID, BIGINT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.respond_team_invite(UUID, BIGINT, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.accept_team_invite(UUID, BIGINT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.transfer_team_leadership(UUID, BIGINT, BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.leave_or_disband_team(UUID, BIGINT, BIGINT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_team_details_and_track(UUID, BIGINT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, UUID, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_member_kaggle_username(UUID, BIGINT, TEXT, BIGINT) TO service_role;

-- 14. Enable Row Level Security (RLS) on every public table — ZERO anonymous access
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public registration insert" ON public.registrations;
DROP POLICY IF EXISTS "Allow users to read own registration" ON public.registrations;
DROP POLICY IF EXISTS "Allow public registration update" ON public.registrations;
DROP POLICY IF EXISTS "Authenticated users read own registration" ON public.registrations;
CREATE POLICY "Authenticated users read own registration"
  ON public.registrations
  FOR SELECT
  TO authenticated
  USING (
    lower(email) = lower(auth.jwt() ->> 'email')
    OR (
      college_email IS NOT NULL
      AND lower(college_email) = lower(auth.jwt() ->> 'email')
    )
  );

ALTER TABLE public.portal_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participant_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_submission_revisions ENABLE ROW LEVEL SECURITY;

-- Service Role full access
DROP POLICY IF EXISTS "Service role full access on portal_config" ON public.portal_config;
CREATE POLICY "Service role full access on portal_config"
  ON public.portal_config FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on tracks" ON public.tracks;
CREATE POLICY "Service role full access on tracks"
  ON public.tracks FOR ALL TO service_role USING (true) WITH CHECK (true);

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

DROP POLICY IF EXISTS "Service role full access on project_submissions" ON public.project_submissions;
CREATE POLICY "Service role full access on project_submissions"
  ON public.project_submissions FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on project_submission_revisions" ON public.project_submission_revisions;
CREATE POLICY "Service role full access on project_submission_revisions"
  ON public.project_submission_revisions FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Authenticated user read policies (zero anon policies)
DROP POLICY IF EXISTS "Authenticated users read portal_config" ON public.portal_config;
CREATE POLICY "Authenticated users read portal_config"
  ON public.portal_config FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated users read active tracks" ON public.tracks;
CREATE POLICY "Authenticated users read active tracks"
  ON public.tracks FOR SELECT TO authenticated USING (is_active = true);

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

DROP POLICY IF EXISTS "Active organizers read team members" ON public.team_members;
CREATE POLICY "Active organizers read team members"
  ON public.team_members FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE lower(au.email) = lower(auth.jwt() ->> 'email')
        AND au.is_active = true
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

DROP POLICY IF EXISTS "Active organizers read team invites" ON public.team_invites;
CREATE POLICY "Active organizers read team invites"
  ON public.team_invites FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE lower(au.email) = lower(auth.jwt() ->> 'email')
        AND au.is_active = true
    )
  );

DROP POLICY IF EXISTS "Users read own team project submissions" ON public.project_submissions;
CREATE POLICY "Users read own team project submissions"
  ON public.project_submissions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.participant_accounts pa
      JOIN public.team_members my_tm ON my_tm.registration_row_id = pa.registration_row_id
      WHERE pa.auth_user_id = auth.uid() AND my_tm.team_id = project_submissions.team_id
    )
  );

DROP POLICY IF EXISTS "Active organizers read project submissions" ON public.project_submissions;
CREATE POLICY "Active organizers read project submissions"
  ON public.project_submissions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE lower(au.email) = lower(auth.jwt() ->> 'email')
        AND au.is_active = true
    )
  );

DROP POLICY IF EXISTS "Users read own team submission history" ON public.project_submission_revisions;
CREATE POLICY "Users read own team submission history"
  ON public.project_submission_revisions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.participant_accounts pa
      JOIN public.team_members my_tm ON my_tm.registration_row_id = pa.registration_row_id
      WHERE pa.auth_user_id = auth.uid() AND my_tm.team_id = project_submission_revisions.team_id
    )
  );

DROP POLICY IF EXISTS "Active organizers read submission history" ON public.project_submission_revisions;
CREATE POLICY "Active organizers read submission history"
  ON public.project_submission_revisions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE lower(au.email) = lower(auth.jwt() ->> 'email')
        AND au.is_active = true
    )
  );

-- 15. Enable Supabase Realtime for portal and organizer live updates
DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'teams', 'team_members', 'team_invites', 'project_submissions', 'tracks', 'portal_config'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = target_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', target_table);
    END IF;
  END LOOP;
END $$;
