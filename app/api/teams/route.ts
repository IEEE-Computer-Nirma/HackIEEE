import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import {
  getCachedActiveTracks,
  getCachedAvailableTeams,
  getCachedPortalConfig,
  invalidateParticipantInvitesCache,
  invalidateParticipantMembershipCache,
  invalidateTeamsDirectoryCache,
} from "@/app/lib/db-cache";
import { kaggleAccountError } from "@/app/lib/kaggle";
import { checkRateLimit } from "@/app/lib/redis";
import {
  createTeamSchema,
  formatTeamTrackPreference,
  parseTeamTrackPreference,
  SWE_THEME_REQUIRED_ERROR,
} from "@/app/lib/team-schema";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import {
  checkTeamCreationGuard,
  checkTeamLockGuard,
  checkTrackSelectionGuard,
  dispatchTeamInvites,
  generateUniqueTeamCode,
} from "@/app/lib/portal-api-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, code: auth.code, error: auth.error },
      { status: auth.status }
    );
  }

  const [{ teams, cacheSource }, tracks] = await Promise.all([
    getCachedAvailableTeams(),
    getCachedActiveTracks(),
  ]);

  const trackById = new Map(tracks.map((t) => [t.id, t]));
  const trackBySlug = new Map(tracks.map((t) => [t.slug.toLowerCase(), t]));

  const url = new URL(req.url);
  const query = url.searchParams.get("q")?.trim().toLowerCase();
  const trackFilter = url.searchParams.get("track")?.trim().toLowerCase();

  let filtered = teams
    .filter((t) => t.member_count < t.max_members)
    .map((t) => {
      const matchedTrack =
        (t.track_id ? trackById.get(t.track_id) : undefined) ||
        (t.track_preference
          ? trackBySlug.get(t.track_preference.split(":")[0].toLowerCase().trim())
          : undefined);
      return {
        ...t,
        track_name: matchedTrack?.name ?? parseTeamTrackPreference(t.track_preference).displayLabel,
        track_slug: matchedTrack?.slug ?? null,
        remaining_slots: Math.max(0, t.max_members - t.member_count),
      };
    });

  if (query) {
    filtered = filtered.filter(
      (t) =>
        t.name.toLowerCase().includes(query) ||
        (t.title || "").toLowerCase().includes(query) ||
        t.description.toLowerCase().includes(query) ||
        t.leader_name.toLowerCase().includes(query) ||
        t.leader_university.toLowerCase().includes(query) ||
        t.team_code.toLowerCase().includes(query)
    );
  }

  if (trackFilter && trackFilter !== "all") {
    filtered = filtered.filter((t) => {
      const parsed = parseTeamTrackPreference(t.track_preference);
      return (
        t.track_id === trackFilter ||
        (t.track_slug || "").toLowerCase() === trackFilter ||
        (parsed.track || "").toLowerCase() === trackFilter
      );
    });
  }

  return NextResponse.json(
    {
      success: true,
      cacheSource,
      totalOpenTeams: filtered.length,
      teams: filtered,
    },
    {
      headers: {
        "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
      },
    }
  );
}

export async function POST(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const [lockResp, createResp] = await Promise.all([
    checkTeamLockGuard(),
    checkTeamCreationGuard(),
  ]);
  if (lockResp) return lockResp;
  if (createResp) return createResp;

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, code: auth.code, error: auth.error },
      { status: auth.status }
    );
  }

  const rl = await checkRateLimit({
    bucket: "team-create",
    identifier: String(auth.registration.id),
    limit: 5,
    windowSeconds: 900,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many team creation attempts. Please wait a few minutes." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = createTeamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid team details.",
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
    }

    const [tracks, portalConfig] = await Promise.all([
      getCachedActiveTracks(),
      getCachedPortalConfig(),
    ]);

    let resolvedTrackId: string | null = null;
    let resolvedTrackPref = "";
    let matchedTrackRequiresKaggle = false;
    let resolvedDevTheme: string | null = null;

    if (parsed.data.trackId) {
      const matched = tracks.find((t) => t.id === parsed.data.trackId);
      if (!matched) {
        return NextResponse.json(
          { success: false, error: "Selected track is invalid or inactive." },
          { status: 400 }
        );
      }
      if (!matched.id.startsWith("fallback-")) {
        resolvedTrackId = matched.id;
      }
      resolvedTrackPref = matched.slug.toUpperCase();
      matchedTrackRequiresKaggle = matched.requires_kaggle;
      if (!matched.requires_kaggle) {
        // SWE teams must pick exactly one theme; never store a bare "SWE".
        if (!parsed.data.devTheme) {
          return NextResponse.json(
            { success: false, error: SWE_THEME_REQUIRED_ERROR },
            { status: 400 }
          );
        }
        resolvedDevTheme = parsed.data.devTheme;
        resolvedTrackPref = `${resolvedTrackPref}/${resolvedDevTheme}`;
      }
    } else if (parsed.data.track) {
      const matched = tracks.find(
        (t) => t.slug.toLowerCase() === parsed.data.track?.toLowerCase()
      );
      if (matched && !matched.id.startsWith("fallback-")) {
        resolvedTrackId = matched.id;
      }
      matchedTrackRequiresKaggle = Boolean(
        matched?.requires_kaggle || parsed.data.track === "ML"
      );
      resolvedTrackPref =
        formatTeamTrackPreference(parsed.data.track, parsed.data.kaggleId) || "";
    } else if (parsed.data.trackPreference) {
      resolvedTrackPref = parsed.data.trackPreference;
      matchedTrackRequiresKaggle = resolvedTrackPref.toUpperCase().startsWith("ML");
    }

    const cleanLeaderKaggle = (parsed.data.leaderKaggleId ?? parsed.data.kaggleId ?? "").trim();
    if (matchedTrackRequiresKaggle && !cleanLeaderKaggle) {
      return NextResponse.json(
        {
          success: false,
          error: "Team Leader Kaggle ID is compulsory for the selected track.",
        },
        { status: 400 }
      );
    }

    if (resolvedTrackPref || resolvedTrackId) {
      const trackResp = await checkTrackSelectionGuard();
      if (trackResp) return trackResp;
    }

    if (matchedTrackRequiresKaggle) {
      const accountError = await kaggleAccountError(cleanLeaderKaggle);
      if (accountError) {
        return NextResponse.json({ success: false, error: accountError }, { status: 400 });
      }
    }

    const teamCode = await generateUniqueTeamCode();
    const maxMembers = portalConfig.max_team_size || 4;

    let { data: rpcResult, error: rpcErr } = await supabase.rpc(
      "create_team_with_leader",
      {
        p_team_code: teamCode,
        p_name: parsed.data.name,
        p_description: parsed.data.description,
        p_track_preference: resolvedTrackPref,
        p_leader_reg_id: auth.registration.id,
        p_leader_name: auth.registration.full_name,
        p_leader_university: auth.registration.university,
        p_max_members: maxMembers,
        p_is_recruiting: parsed.data.isRecruiting,
        p_title: parsed.data.title?.trim() || null,
        p_avatar: parsed.data.avatar || "sand-crest",
        p_track_id: resolvedTrackId,
        p_leader_email: auth.registration.email,
        p_leader_college_email: auth.registration.college_email,
      }
    );

    if (
      rpcErr &&
      (rpcErr.code === "PGRST202" || rpcErr.message.includes("create_team_with_leader"))
    ) {
      // Try 11-argument overload (with p_title, p_avatar) before 9-argument legacy overload
      const v11Rpc = await supabase.rpc("create_team_with_leader", {
        p_team_code: teamCode,
        p_name: parsed.data.name,
        p_description: parsed.data.description,
        p_track_preference: resolvedTrackPref,
        p_leader_reg_id: auth.registration.id,
        p_leader_name: auth.registration.full_name,
        p_leader_university: auth.registration.university,
        p_max_members: maxMembers,
        p_is_recruiting: parsed.data.isRecruiting,
        p_title: parsed.data.title?.trim() || null,
        p_avatar: parsed.data.avatar || "sand-crest",
      });
      rpcResult = v11Rpc.data;
      rpcErr = v11Rpc.error;

      if (
        rpcErr &&
        (rpcErr.code === "PGRST202" || rpcErr.message.includes("create_team_with_leader"))
      ) {
        const legacyRpc = await supabase.rpc("create_team_with_leader", {
          p_team_code: teamCode,
          p_name: parsed.data.name,
          p_description: parsed.data.description,
          p_track_preference: resolvedTrackPref,
          p_leader_reg_id: auth.registration.id,
          p_leader_name: auth.registration.full_name,
          p_leader_university: auth.registration.university,
          p_max_members: maxMembers,
          p_is_recruiting: parsed.data.isRecruiting,
        });
        rpcResult = legacyRpc.data;
        rpcErr = legacyRpc.error;
      }
    }

    if (rpcErr) {
      console.error("[Create Team RPC Error]", rpcErr.message);
      const schemaMissing =
        rpcErr.code === "PGRST202" || rpcErr.code === "42P01" || rpcErr.code === "42883";
      return NextResponse.json(
        {
          success: false,
          error: schemaMissing
            ? "Database setup incomplete: please execute supabase/teams-schema.sql in Supabase SQL Editor."
            : rpcErr.message || "Could not create team.",
        },
        { status: 500 }
      );
    }

    if (!rpcResult?.success) {
      return NextResponse.json(
        { success: false, error: rpcResult?.error || "Could not create team." },
        { status: 409 }
      );
    }

    const teamId = rpcResult.team_id as string;

    if (resolvedDevTheme) {
      const { error: themeErr } = await supabase
        .from("teams")
        .update({ dev_theme: resolvedDevTheme })
        .eq("id", teamId);
      if (themeErr && themeErr.code !== "42703" && !themeErr.message.includes("dev_theme")) {
        console.error("[Create Team] Failed to persist dev_theme:", themeErr);
      }
    }

    if (matchedTrackRequiresKaggle) {
      await supabase
        .from("team_members")
        .update({ kaggle_username: cleanLeaderKaggle })
        .eq("team_id", teamId)
        .eq("registration_row_id", auth.registration.id);
    }

    let inviteResults: Awaited<ReturnType<typeof dispatchTeamInvites>> = [];
    if (parsed.data.inviteEmails && parsed.data.inviteEmails.length > 0) {
      inviteResults = await dispatchTeamInvites({
        teamId,
        memberCount: 1,
        maxMembers,
        leader: auth.registration,
        emails: parsed.data.inviteEmails,
        message: parsed.data.inviteMessage || undefined,
      });
    }

    const invitedRegIds = inviteResults
      .map((r) => r.targetRegistrationRowId)
      .filter((id): id is number => typeof id === "number");

    await Promise.all([
      invalidateTeamsDirectoryCache(teamId),
      invalidateParticipantMembershipCache([auth.registration.id]),
      invalidateParticipantInvitesCache([auth.registration.id, ...invitedRegIds]),
    ]);

    return NextResponse.json(
      {
        success: true,
        teamId,
        teamCode,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[Create Team Error]", err);
    return NextResponse.json({ success: false, error: "Failed to create team." }, { status: 500 });
  }
}
