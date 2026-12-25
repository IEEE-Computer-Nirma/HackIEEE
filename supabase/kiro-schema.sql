-- ==============================================================================
-- HackIEEE 2027: Kiro credit links
-- Run once in the Supabase SQL Editor (safe to run again).
--
-- One row per link. Signed-in participants claim one link each in the portal,
-- first come first served. A link is free only while claimed_at is empty, so a
-- link that was handed out never goes to a second person, even if the first
-- person's registration is deleted (claimed_by clears, claimed_at stays).
--
-- NEVER put real links in this file or anywhere else in the repository: it is
-- public. Load them straight into Supabase with query 9 in supabase/queries.sql.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.kiro_links (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  link TEXT UNIQUE NOT NULL CHECK (link ~ '^https://\S+$'),
  is_claimed BOOLEAN GENERATED ALWAYS AS (claimed_at IS NOT NULL) STORED,
  claimed_by BIGINT UNIQUE REFERENCES public.registrations(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ,
  CONSTRAINT kiro_links_claim_has_time CHECK (claimed_by IS NULL OR claimed_at IS NOT NULL)
);

-- When the card appears in the portal and claiming opens, on its own. NULL closes it.
-- Change it with query 11 in supabase/queries.sql; it takes effect at once.
ALTER TABLE public.portal_config
  ADD COLUMN IF NOT EXISTS kiro_opens_at TIMESTAMPTZ DEFAULT '2027-01-02 00:00:00+05:30';

-- Server-only table: RLS on with no policies, and no direct grants to browsers.
-- The server only reads it; claims go through claim_kiro_link().
ALTER TABLE public.kiro_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kiro_links FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.kiro_links TO service_role;

-- Gives the caller one free link, or the link they already have.
CREATE OR REPLACE FUNCTION public.claim_kiro_link(p_reg_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.kiro_links;
BEGIN
  -- Two clicks from the same person wait for each other here.
  PERFORM 1 FROM public.registrations WHERE id = p_reg_id FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Registration not found.');
  END IF;

  SELECT * INTO v_row FROM public.kiro_links WHERE claimed_by = p_reg_id;
  IF FOUND THEN
    RETURN jsonb_build_object('success', true, 'link', v_row.link, 'claimed_at', v_row.claimed_at);
  END IF;

  IF NOT COALESCE((SELECT kiro_opens_at <= now() FROM public.portal_config WHERE id = 1), false) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Claiming is not open right now.');
  END IF;

  -- SKIP LOCKED: people claiming at the same moment each get a different link.
  UPDATE public.kiro_links
  SET claimed_by = p_reg_id, claimed_at = now()
  WHERE id = (
    SELECT id FROM public.kiro_links
    WHERE claimed_at IS NULL
    ORDER BY id
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'All links have been claimed.');
  END IF;

  RETURN jsonb_build_object('success', true, 'link', v_row.link, 'claimed_at', v_row.claimed_at);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_kiro_link(BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_kiro_link(BIGINT) TO service_role;

-- Make the new table and function visible to the API straight away.
NOTIFY pgrst, 'reload schema';

-- Check: the first two columns should come back true, then the opening time in India.
SELECT
  to_regclass('public.kiro_links') IS NOT NULL AS kiro_links_ready,
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.kiro_links'::regclass) AS locked_down,
  (SELECT kiro_opens_at AT TIME ZONE 'Asia/Kolkata' FROM public.portal_config WHERE id = 1) AS opens_at_ist;
