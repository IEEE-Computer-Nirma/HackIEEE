import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import {
  getCachedActiveTracks,
  invalidateTeamsDirectoryCache,
} from "@/app/lib/db-cache";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { SWE_THEME_REQUIRED_ERROR, updateTeamSchema } from "@/app/lib/team-schema";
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
    parsed.data.devTheme !== undefined ||
    parsed.data.trackPreference !== undefined;

  if (isChangingTrack) {
    const trackResp = await checkTrackSelectionGuard();
    if (trackResp) return trackResp;
  }

  const tracks = await getCachedActiveTracks();
  let matchedTrack = parsed.data.trackId
    ? tracks.find((t) => t.id === parsed.data.trackId) ?? null
    : null;

  if (!matchedTrack && parsed.data.track) {
    matchedTrack =
      tracks.find((t) => t.slug.toLowerCase() === parsed.data.track?.toLowerCase()) ?? null;
  }

  const resolvedTrackId: string | null =
    matchedTrack && !matchedTrack.id.startsWith("fallback-")
      ? matchedTrack.id
      : parsed.data.trackId && !parsed.data.trackId.startsWith("fallback-")
        ? parsed.data.trackId
        : null;

  const clearTrack =
    parsed.data.clearTrack === true ||
    (parsed.data.trackId === null && parsed.data.track === null);

  const submittedLeaderKaggle = (parsed.data.leaderKaggleId ?? parsed.data.kaggleId ?? "").trim();
  const requiresKaggleForNextTrack = Boolean(
    matchedTrack?.requires_kaggle || parsed.data.track === "ML"
  );

  const choosingSweTrack =
    !clearTrack &&
    !requiresKaggleForNextTrack &&
    (Boolean(matchedTrack) || parsed.data.track === "SWE");
  if (isChangingTrack && choosingSweTrack && !parsed.data.devTheme) {
    return NextResponse.json({ success: false, error: SWE_THEME_REQUIRED_ERROR }, { status: 400 });
  }

  if (isChangingTrack && !clearTrack && requiresKaggleForNextTrack && !submittedLeaderKaggle) {
    const supabase = getSupabaseAdminClient();
    const { data: leaderMember } = supabase
      ? await supabase
          .from("team_members")
          .select("kaggle_username")
          .eq("team_id", id)
          .eq("registration_row_id", auth.registration.id)
          .maybeSingle()
      : { data: null };

    const existingLeaderKaggle =
      typeof leaderMember?.kaggle_username === "string"
        ? leaderMember.kaggle_username.trim()
        : "";

    if (!existingLeaderKaggle) {
      return NextResponse.json(
        {
          success: false,
          error: "Team Leader Kaggle ID is compulsory for this track.",
        },
        { status: 400 }
      );
    }
  }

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
    const missingRpc =
      rpcErr.code === "PGRST202" || rpcErr.message.includes("update_team_details_and_track");
    if (!missingRpc) {
      console.error("[Team API] Failed to update team:", rpcErr);
      return NextResponse.json(
        { success: false, error: "Could not update the team right now. Please try again." },
        { status: 500 }
      );
    }

    // Legacy fallback if teams-schema.sql hasn't added update_team_details_and_track yet
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
    }

    const { data: teamRow } = await supabase
      .from("teams")
      .select("id, leader_registration_row_id, is_locked, member_count, max_members")
      .eq("id", id)
      .maybeSingle();

    if (!teamRow) {
      return NextResponse.json({ success: false, error: "Team not found." }, { status: 404 });
    }
    if (teamRow.leader_registration_row_id !== auth.registration.id) {
      return NextResponse.json(
        { success: false, error: "Only the team leader can update team details." },
        { status: 403 }
      );
    }
    if (teamRow.is_locked) {
      return NextResponse.json({ success: false, error: "Team is locked." }, { status: 403 });
    }

    const patchPayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (parsed.data.name !== undefined) patchPayload.name = parsed.data.name.trim();
    if (parsed.data.title !== undefined) patchPayload.title = parsed.data.title?.trim() || null;
    if (parsed.data.avatar !== undefined) patchPayload.avatar = parsed.data.avatar;
    if (parsed.data.description !== undefined) {
      patchPayload.description = parsed.data.description.trim();
    }
    if (parsed.data.isRecruiting !== undefined) {
      patchPayload.is_recruiting =
        teamRow.member_count >= teamRow.max_members ? false : parsed.data.isRecruiting;
    }
    if (clearTrack) {
      patchPayload.track_preference = null;
    } else if (matchedTrack) {
      patchPayload.track_preference = matchedTrack.slug.toUpperCase();
    } else if (parsed.data.track) {
      patchPayload.track_preference = parsed.data.track;
    }

    const { error: fallbackErr } = await supabase.from("teams").update(patchPayload).eq("id", id);
    if (fallbackErr) {
      console.error("[Team API] Legacy team update failed:", fallbackErr);
      return NextResponse.json(
        { success: false, error: "Could not update the team right now. Please try again." },
        { status: fallbackErr.code === "23505" ? 409 : 500 }
      );
    }
  } else if (!rpcRes?.success) {
    return NextResponse.json(
      { success: false, error: rpcRes?.error || "Could not update team." },
      { status: rpcRes?.error?.includes("name") ? 409 : 403 }
    );
  }

  // Persist dev_theme (SWE sub-challenge) & readable track_preference when track changes
  if (isChangingTrack) {
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      const nextDevTheme =
        clearTrack || requiresKaggleForNextTrack ? null : (parsed.data.devTheme ?? null);
      const nextTrackPref = clearTrack
        ? null
        : requiresKaggleForNextTrack
          ? "ML"
          : nextDevTheme
            ? `SWE/${nextDevTheme}`
            : "SWE";

      const teamsTable = supabase.from("teams") as unknown as {
        update?: (values: Record<string, unknown>) => {
          eq: (col: string, val: string) => Promise<{ error: { code?: string; message: string } | null }>;
        };
      };
      if (typeof teamsTable?.update === "function") {
        const { error: themeErr } = await teamsTable
          .update({
            dev_theme: nextDevTheme,
            track_preference: nextTrackPref,
          })
          .eq("id", id);

        if (themeErr && themeErr.code !== "42703" && !themeErr.message.includes("dev_theme")) {
          console.error("[Team API] Failed to persist dev_theme:", themeErr);
        }
      }
    }
  }

  // Persist compulsory leader Kaggle ID & any optional teammate Kaggle IDs supplied in the track dialog
  const kaggleUpdates: Array<{ regId: number; kaggle: string }> = [];
  if (submittedLeaderKaggle) {
    kaggleUpdates.push({ regId: auth.registration.id, kaggle: submittedLeaderKaggle });
  }
  if (parsed.data.memberKaggleIds) {
    for (const entry of parsed.data.memberKaggleIds) {
      if (entry.registrationRowId === auth.registration.id && submittedLeaderKaggle) continue;
      kaggleUpdates.push({
        regId: entry.registrationRowId,
        kaggle: entry.kaggleUsername.trim(),
      });
    }
  }

  if (kaggleUpdates.length > 0) {
    const supabase = getSupabaseAdminClient();
    for (const item of kaggleUpdates) {
      const { data: kRes, error: kErr } = await callPortalRpc("set_member_kaggle_username", {
        p_team_id: id,
        p_actor_reg_id: auth.registration.id,
        p_kaggle_username: item.kaggle || null,
        p_target_reg_id: item.regId,
      });

      if (kErr && supabase) {
        const { error: fallbackKaggleError } = await supabase
          .from("team_members")
          .update({ kaggle_username: item.kaggle || null })
          .eq("team_id", id)
          .eq("registration_row_id", item.regId);
        if (fallbackKaggleError) {
          console.error("[Team API] Legacy Kaggle update failed:", fallbackKaggleError);
          return NextResponse.json(
            { success: false, error: "Could not save Kaggle IDs. Please retry the track update." },
            { status: 500 }
          );
        }
      } else if (kErr) {
        console.error("[Team API] Kaggle update failed:", kErr);
        return NextResponse.json(
          { success: false, error: "Could not save Kaggle IDs. Please retry the track update." },
          { status: 500 }
        );
      } else if (kRes && !kRes.success) {
        return NextResponse.json(
          { success: false, error: kRes.error || "Could not save Kaggle ID." },
          { status: 400 }
        );
      }
    }
  }

  await invalidateTeamsDirectoryCache(id);

  return NextResponse.json({ success: true });
}
