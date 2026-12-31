import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const STORAGE_BUCKET = "participant-badges";
const SIGNED_URL_TTL_SECONDS = 60;

const ASSETS_BY_TRACK = {
  swe: {
    participant: "participant_dev.png",
    winner: "winner_dev.png",
    runner_up: "runnerup_dev.png",
  },
  ml: {
    participant: "participant_ml.png",
    winner: "winner_ml.png",
    runner_up: "runnerup_ml.png",
  },
} as const;

type BadgeKind = keyof (typeof ASSETS_BY_TRACK)["swe"];

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function isBadgeKind(value: string | null): value is BadgeKind {
  return value === "participant" || value === "winner" || value === "runner_up";
}

/** Read this row on every request; results publication must not use portal-config cache. */
async function readResultsPublishedAt(supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>) {
  const { data, error } = await supabase
    .from("portal_config")
    .select("results_published_at")
    .eq("id", 1)
    .maybeSingle();

  if (error) throw error;
  return (data?.results_published_at as string | null | undefined) ?? null;
}

export async function GET(req: NextRequest) {
  if (!(await isLoginOpen())) return json({ success: false, error: "Portal login is closed." }, 404);

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) return json({ success: false, code: auth.code, error: auth.error }, auth.status);

  const supabase = getSupabaseAdminClient();
  if (!supabase) return json({ success: false, error: "Database unavailable." }, 500);

  try {
    const resultsPublishedAt = await readResultsPublishedAt(supabase);
    const { data: membership, error: membershipError } = await supabase
      .from("team_members")
      .select("team_id")
      .eq("registration_row_id", auth.registration.id)
      .maybeSingle();

    if (membershipError) throw membershipError;

    let trackSlug: keyof typeof ASSETS_BY_TRACK | null = null;
    let teamId: string | null = null;
    let trackId: string | null = null;

    if (membership?.team_id) {
      teamId = membership.team_id as string;
      const { data: team, error: teamError } = await supabase
        .from("teams")
        .select("track_id")
        .eq("id", teamId)
        .maybeSingle();

      if (teamError) throw teamError;
      trackId = (team?.track_id as string | null | undefined) ?? null;

      if (trackId) {
        const { data: track, error: trackError } = await supabase
          .from("tracks")
          .select("slug")
          .eq("id", trackId)
          .maybeSingle();

        if (trackError) throw trackError;
        const slug = track?.slug as string | null | undefined;
        if (slug === "swe" || slug === "ml") trackSlug = slug;
      }
    }

    let placement: "winner" | "runner_up" | null = null;
    if (resultsPublishedAt && teamId && trackId && trackSlug) {
      const { data: award, error: awardError } = await supabase
        .from("team_awards")
        .select("placement")
        .eq("team_id", teamId)
        .eq("track_id", trackId)
        .maybeSingle();

      if (awardError) throw awardError;
      if (award?.placement === "winner" || award?.placement === "runner_up") {
        placement = award.placement;
      }
    }

    const requestedBadge = req.nextUrl.searchParams.get("download");
    if (requestedBadge === null) {
      const badges: Array<{ kind: BadgeKind; label: string }> = [];
      if (trackSlug) {
        badges.push({ kind: "participant", label: "Participation badge" });
      }
      if (placement) {
        badges.push({
          kind: placement,
          label: placement === "winner" ? "Winner badge" : "Runner-up badge",
        });
      }

      return json({
        success: true,
        track: trackSlug,
        resultsPublished: Boolean(resultsPublishedAt),
        badges,
      });
    }

    if (!isBadgeKind(requestedBadge) || !trackSlug) {
      return json({ success: false, error: "Badge unavailable." }, 404);
    }
    if (requestedBadge !== "participant" && requestedBadge !== placement) {
      return json({ success: false, error: "Badge unavailable." }, 404);
    }

    const fileName = ASSETS_BY_TRACK[trackSlug][requestedBadge];
    const { data: signed, error: signedUrlError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(fileName, SIGNED_URL_TTL_SECONDS, { download: fileName });

    if (signedUrlError || !signed?.signedUrl) {
      console.error("[Badges] Could not create signed badge URL:", signedUrlError?.message ?? "empty URL");
      return json({ success: false, error: "Could not prepare this badge download." }, 500);
    }

    return json({ success: true, url: signed.signedUrl, expiresIn: SIGNED_URL_TTL_SECONDS });
  } catch (error) {
    console.error("[Badges] Could not load badge eligibility:", error instanceof Error ? error.message : "unknown error");
    return json({ success: false, error: "Could not load badge availability." }, 500);
  }
}
