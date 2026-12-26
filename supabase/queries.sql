-- ==============================================================================
-- HackIEEE 2027: Supabase SQL Analysis & Participant Queries
-- ==============================================================================
-- Run these queries directly in Supabase SQL Editor to analyze participant data:
-- ==============================================================================

-- 1. View all registered participants (ordered by most recent)
SELECT 
  registration_id,
  full_name,
  email,
  phone,
  university,
  degree,
  branch,
  year_of_study,
  is_ieee_member,
  ieee_membership_number,
  created_at
FROM public.registrations
ORDER BY created_at DESC;

-- 2. Total registrations count
SELECT COUNT(*) AS total_registrations FROM public.registrations;

-- 3. IEEE vs Non-IEEE membership split
SELECT 
  CASE WHEN is_ieee_member THEN 'IEEE Member' ELSE 'Non-IEEE' END AS member_status,
  COUNT(*) AS count,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.registrations), 2) AS percentage
FROM public.registrations
GROUP BY is_ieee_member;

-- 4. Total unique colleges / universities registered
SELECT COUNT(DISTINCT university) AS total_colleges FROM public.registrations;

-- 5. Top 10 Colleges ranked by participant count
SELECT 
  university,
  COUNT(*) AS total_participants,
  COUNT(*) FILTER (WHERE is_ieee_member = true) AS ieee_members_count
FROM public.registrations
GROUP BY university
ORDER BY total_participants DESC
LIMIT 10;

-- 6. Participants distribution by Year of Study
SELECT 
  year_of_study,
  COUNT(*) AS count
FROM public.registrations
GROUP BY year_of_study
ORDER BY count DESC;

-- 7. Daily registration trends (Velocity)
SELECT 
  DATE(created_at) AS registration_date,
  COUNT(*) AS daily_count
FROM public.registrations
GROUP BY DATE(created_at)
ORDER BY registration_date DESC;

-- 8. Quick search for a participant (Replace with search keyword)
-- Matches ID, Name, Email, or Phone
SELECT *
FROM public.registrations
WHERE 
  registration_id ILIKE '%HI27%' OR
  full_name ILIKE '%Deep%' OR
  email ILIKE '%@%' OR
  phone ILIKE '%9876%';

-- ==============================================================================
-- Kiro credit links (needs supabase/kiro-schema.sql first)
-- Queries that change something are inside /* */ so they never run by accident.
-- Copy only the part you need into a new query in Supabase.
-- ==============================================================================

-- 9. Load the links: one per line between the $links$ marks. Blank lines and
-- repeats are skipped; a line that is not an https:// link stops the whole load.
-- Paste real links in Supabase only, NEVER in this file (the repository is public).
/*
INSERT INTO public.kiro_links (link)
SELECT link
FROM (
  SELECT btrim(line, E' \t\r"') AS link, min(n) AS n
  FROM regexp_split_to_table($links$
PASTE THE LINKS HERE
$links$, E'\n') WITH ORDINALITY AS t(line, n)
  GROUP BY 1
) AS pasted
WHERE link <> ''
ORDER BY n
ON CONFLICT (link) DO NOTHING;
*/

-- 10. Totals
SELECT
  COUNT(*) AS total_links,
  COUNT(*) FILTER (WHERE is_claimed) AS claimed,
  COUNT(*) FILTER (WHERE NOT is_claimed) AS unclaimed
FROM public.kiro_links;

-- 11. When claiming opens. Run one of these three.
-- Set the opening time (this one is already the default):
/*
UPDATE public.portal_config SET kiro_opens_at = '2027-01-02 00:00:00+05:30' WHERE id = 1;
*/
-- Open it now:
/*
UPDATE public.portal_config SET kiro_opens_at = now() WHERE id = 1;
*/
-- Close it. The card stays only for people who already have a link:
/*
UPDATE public.portal_config SET kiro_opens_at = NULL WHERE id = 1;
*/

-- 12. Who claimed which link
SELECT k.id, k.link, r.registration_id, r.full_name, r.email, k.claimed_at
FROM public.kiro_links k
LEFT JOIN public.registrations r ON r.id = k.claimed_by
WHERE k.is_claimed
ORDER BY k.claimed_at;

-- 13. Registered people who have not claimed yet
SELECT r.registration_id, r.full_name, r.email
FROM public.registrations r
WHERE NOT EXISTS (SELECT 1 FROM public.kiro_links k WHERE k.claimed_by = r.id)
ORDER BY r.full_name;

-- 14. Links nobody has claimed
SELECT id, link FROM public.kiro_links WHERE NOT is_claimed ORDER BY id;

-- 15. Someone's link does not work: let them claim another one.
-- The broken link stays marked as claimed, so nobody else gets it.
/*
UPDATE public.kiro_links SET claimed_by = NULL
WHERE claimed_by = (SELECT id FROM public.registrations WHERE registration_id = 'THEIR REGISTRATION ID');
*/
