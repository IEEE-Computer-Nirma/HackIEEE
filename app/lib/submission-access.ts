import { getCachedActiveTracks, getCachedTeamBundle, type CachedTeamBundle } from "./db-cache";
import { resolveSubmissionEligibility, type SubmissionEligibility } from "./submission-eligibility";
import type { DatabaseTrack } from "./team-schema";

export interface TeamSubmissionAccess {
  bundle: CachedTeamBundle;
  track: DatabaseTrack | null;
  eligibility: SubmissionEligibility;
}

/** Loads a team with its resolved track and whether it may submit on the portal. */
export async function getTeamSubmissionAccess(teamId: string): Promise<TeamSubmissionAccess | null> {
  const [bundle, tracks] = await Promise.all([getCachedTeamBundle(teamId), getCachedActiveTracks()]);
  if (!bundle?.team) return null;

  const trackId = bundle.team.track_id as string | null | undefined;
  const preference = (bundle.team.track_preference as string | null | undefined) ?? null;
  const preferenceSlug = preference?.split(/[:/]/)[0]?.toLowerCase().trim();
  const track =
    (trackId ? tracks.find((t) => t.id === trackId) : undefined) ??
    (preferenceSlug ? tracks.find((t) => t.slug.toLowerCase() === preferenceSlug) : undefined) ??
    null;

  return {
    bundle,
    track,
    eligibility: resolveSubmissionEligibility({
      trackSlug: track?.slug,
      requiresKaggle: track?.requires_kaggle,
      trackPreference: preference,
      devTheme: (bundle.team.dev_theme as string | null | undefined) ?? null,
    }),
  };
}
