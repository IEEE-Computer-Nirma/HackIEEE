import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import {
  getCachedActiveTracks,
  invalidateTeamsDirectoryCache,
} from "@/app/lib/db-cache";
import { updateTeamSchema } from "@/app/lib/team-schema";
import {
  checkTeamLockGuard,
  checkTrackSelectionGuard,
} from "@/app/lib/portal-api-helpers";
import { callPortalRpc } from "@/src/dao/portal-dao";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const lockResp = await checkTeamLockGuard();
  if (lockResp) return lockResp;

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateTeamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const isChangingTrack =
    parsed.data.trackId !== undefined ||
    parsed.data.clearTrack === true ||
    parsed.data.track !== undefined ||
    parsed.data.trackPreference !== undefined;

  if (isChangingTrack) {
    const trackResp = await checkTrackSelectionGuard();
    if (trackResp) return trackResp;
  }

  let resolvedTrackId: string | null = parsed.data.trackId ?? null;
  if (!resolvedTrackId && parsed.data.track) {
    const tracks = await getCachedActiveTracks();
    const matched = tracks.find(
      (t) => t.slug.toLowerCase() === parsed.data.track?.toLowerCase()
    );
    if (matched && !matched.id.startsWith("fallback-")) {
      resolvedTrackId = matched.id;
    }
  }

  const clearTrack =
    parsed.data.clearTrack === true ||
    (parsed.data.trackId === null && parsed.data.track === null);

  const { data: rpcRes, error: rpcErr } = await callPortalRpc(
    "update_team_details_and_track",
    {
      p_team_id: id,
      p_leader_reg_id: auth.registration.id,
      p_name: parsed.data.name ?? null,
      p_title: parsed.data.title !== undefined ? parsed.data.title?.trim() ?? "" : null,
      p_avatar: parsed.data.avatar ?? null,
      p_description: parsed.data.description ?? null,
      p_is_recruiting:
        parsed.data.isRecruiting !== undefined ? parsed.data.isRecruiting : null,
      p_track_id: resolvedTrackId,
      p_clear_track: clearTrack,
    }
  );

  if (rpcErr) {
    return NextResponse.json({ success: false, error: rpcErr.message }, { status: 500 });
  }

  if (!rpcRes?.success) {
    return NextResponse.json(
      { success: false, error: rpcRes?.error || "Could not update team." },
      { status: rpcRes?.error?.includes("name") ? 409 : 403 }
    );
  }

  await invalidateTeamsDirectoryCache(id);

  return NextResponse.json({ success: true });
}
