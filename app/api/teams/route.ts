import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import {
  getCachedAvailableTeams,
  invalidateParticipantInvitesCache,
  invalidateParticipantMembershipCache,
  invalidateTeamsDirectoryCache,
} from "@/app/lib/db-cache";
import { checkRateLimit } from "@/app/lib/redis";
import {
  createTeamSchema,
  formatTeamTrackPreference,
  parseTeamTrackPreference,
} from "@/app/lib/team-schema";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import {
  checkTeamCreationGuard,
  checkTeamLockGuard,
  checkTrackSelectionGuard,
  dispatchTeamInvites,
  generateUniqueTeamCode,
} from "@/app/lib/portal-api-helpers";
import { getTeamSizeBounds } from "@/app/lib/timeline-config";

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

  const { teams, cacheSource } = await getCachedAvailableTeams();

  const url = new URL(req.url);
  const query = url.searchParams.get("q")?.trim().toLowerCase();
  const track = url.searchParams.get("track")?.trim().toLowerCase();

  let filtered = teams
    .filter((t) => t.member_count < t.max_members)
    .map((t) => ({
      ...t,
      remaining_slots: Math.max(0, t.max_members - t.member_count),
    }));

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

  if (track && track !== "all") {
    filtered = filtered.filter((t) => {
      const parsed = parseTeamTrackPreference(t.track_preference);
      return (
        (parsed.track || "").toLowerCase() === track ||
        (t.track_preference || "").toLowerCase() === track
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

    const resolvedTrackPref =
      parsed.data.track !== undefined
        ? formatTeamTrackPreference(parsed.data.track, parsed.data.kaggleId) || ""
        : parsed.data.trackPreference || "";

    if (resolvedTrackPref) {
      const trackResp = await checkTrackSelectionGuard();
      if (trackResp) return trackResp;
    }

    const teamCode = await generateUniqueTeamCode();
    const bounds = getTeamSizeBounds();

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
        p_max_members: bounds.max,
        p_is_recruiting: parsed.data.isRecruiting,
        p_title: parsed.data.title?.trim() || null,
        p_avatar: parsed.data.avatar || "sand-crest",
      }
    );

    // Fallback if Supabase still has the legacy 9-arg RPC signature before teams-schema.sql is re-run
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
        p_max_members: bounds.max,
        p_is_recruiting: parsed.data.isRecruiting,
      });
      rpcResult = legacyRpc.data;
      rpcErr = legacyRpc.error;
    }

    if (rpcErr) {
      console.error("[Create Team RPC Error]", rpcErr.message);
      return NextResponse.json(
        { success: false, error: rpcErr.message || "Could not create team." },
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

    // Optional initial member invites sent at team creation
    let inviteResults: Awaited<ReturnType<typeof dispatchTeamInvites>> = [];
    if (parsed.data.inviteEmails && parsed.data.inviteEmails.length > 0) {
      const origin = new URL(req.url).origin;
      inviteResults = await dispatchTeamInvites({
        teamId,
        teamName: parsed.data.name,
        teamCode,
        memberCount: 1,
        maxMembers: bounds.max,
        leader: auth.registration,
        emails: parsed.data.inviteEmails,
        message: parsed.data.inviteMessage || undefined,
        origin,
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
        inviteResults: inviteResults.map((r) => ({
          email: r.email,
          status: r.status,
          ...(r.reason ? { reason: r.reason } : {}),
        })),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[Create Team Error]", err);
    return NextResponse.json({ success: false, error: "Failed to create team." }, { status: 500 });
  }
}
