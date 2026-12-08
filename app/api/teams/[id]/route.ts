import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { invalidateTeamsDirectoryCache } from "@/app/lib/db-cache";
import {
  formatTeamTrackPreference,
  parseTeamTrackPreference,
  updateTeamSchema,
} from "@/app/lib/team-schema";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import {
  checkTeamLockGuard,
  checkTrackSelectionGuard,
} from "@/app/lib/portal-api-helpers";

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
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const body = await req.json();
  const parsed = updateTeamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  if (
    parsed.data.track !== undefined ||
    parsed.data.kaggleId !== undefined ||
    parsed.data.trackPreference !== undefined
  ) {
    const trackResp = await checkTrackSelectionGuard();
    if (trackResp) return trackResp;
  }

  const { data: team } = await supabase
    .from("teams")
    .select("id, leader_registration_row_id, is_locked, member_count, max_members, track_preference")
    .eq("id", id)
    .maybeSingle();

  if (!team) {
    return NextResponse.json({ success: false, error: "Team not found." }, { status: 404 });
  }

  if (team.leader_registration_row_id !== auth.registration.id) {
    return NextResponse.json(
      { success: false, error: "Only the team leader can update team details." },
      { status: 403 }
    );
  }

  if (team.is_locked) {
    return NextResponse.json({ success: false, error: "Team is locked." }, { status: 403 });
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.title !== undefined) updates.title = parsed.data.title?.trim() || null;
  if (parsed.data.avatar !== undefined) updates.avatar = parsed.data.avatar;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.track !== undefined || parsed.data.kaggleId !== undefined) {
    const currentParsed = parseTeamTrackPreference(team.track_preference);
    const nextTrack =
      parsed.data.track !== undefined ? parsed.data.track : currentParsed.track;
    const nextKaggle =
      parsed.data.kaggleId !== undefined ? parsed.data.kaggleId : currentParsed.kaggleId;
    if (nextTrack === "ML" && !nextKaggle?.trim()) {
      return NextResponse.json(
        { success: false, error: "Kaggle ID is compulsory when selecting the ML track." },
        { status: 400 }
      );
    }
    updates.track_preference = formatTeamTrackPreference(nextTrack, nextKaggle);
  } else if (parsed.data.trackPreference !== undefined) {
    updates.track_preference = parsed.data.trackPreference || null;
  }
  if (parsed.data.isRecruiting !== undefined) {
    updates.is_recruiting =
      team.member_count >= team.max_members ? false : parsed.data.isRecruiting;
  }

  let { error: updErr } = await supabase.from("teams").update(updates).eq("id", id);

  // Graceful fallback if teams.title / teams.avatar haven't been migrated yet
  if (
    updErr &&
    (updErr.message.includes("title") || updErr.message.includes("avatar"))
  ) {
    const fallbackUpdates = { ...updates };
    delete fallbackUpdates.title;
    delete fallbackUpdates.avatar;
    const retry = await supabase.from("teams").update(fallbackUpdates).eq("id", id);
    updErr = retry.error;
  }

  if (updErr) {
    const isUnique = updErr.code === "23505";
    return NextResponse.json(
      {
        success: false,
        error: isUnique ? "Another team already uses that name." : updErr.message,
      },
      { status: isUnique ? 409 : 500 }
    );
  }

  await invalidateTeamsDirectoryCache(id);

  return NextResponse.json({ success: true });
}
