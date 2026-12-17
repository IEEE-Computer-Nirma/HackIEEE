import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { checkRateLimit } from "@/app/lib/redis";
import {
  invalidateParticipantInvitesCache,
  invalidateTeamBundleCache,
} from "@/app/lib/db-cache";
import { sendInviteSchema } from "@/app/lib/team-schema";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { checkTeamJoiningGuard, checkTeamLockGuard, dispatchTeamInvites } from "@/app/lib/portal-api-helpers";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const [lockResp, joinResp] = await Promise.all([
    checkTeamLockGuard(),
    checkTeamJoiningGuard(),
  ]);
  if (lockResp) return lockResp;
  if (joinResp) return joinResp;

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON request body." },
      { status: 400 }
    );
  }
  const parsed = sendInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Invalid email." },
      { status: 400 }
    );
  }

  const { data: team } = await supabase
    .from("teams")
    .select("id, name, team_code, member_count, max_members, is_locked")
    .eq("leader_registration_row_id", auth.registration.id)
    .maybeSingle();

  if (!team) {
    return NextResponse.json(
      { success: false, error: "Only team leaders can send teammate invitations." },
      { status: 403 }
    );
  }

  if (team.is_locked) {
    return NextResponse.json({ success: false, error: "Team is locked." }, { status: 403 });
  }

  const rl = await checkRateLimit({
    bucket: "invite",
    identifier: team.id,
    limit: 12,
    windowSeconds: 3600,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Hourly invite limit reached for this team. Please try later." },
      { status: 429 }
    );
  }

  const origin = new URL(req.url).origin;
  const results = await dispatchTeamInvites({
    teamId: team.id,
    teamName: team.name,
    teamCode: team.team_code,
    memberCount: team.member_count,
    maxMembers: team.max_members,
    leader: auth.registration,
    emails: [parsed.data.inviteeEmail],
    message: parsed.data.message,
    origin,
    sendEmail: parsed.data.sendEmail,
  });

  const outcome = results[0];
  if (outcome?.status === "skipped") {
    return NextResponse.json(
      { success: false, error: outcome.reason || "Could not process invitation." },
      { status: 409 }
    );
  }

  await Promise.all([
    invalidateTeamBundleCache(team.id),
    invalidateParticipantInvitesCache([outcome?.targetRegistrationRowId]),
  ]);

  // Identical non-enumerating response whether the email is registered or not
  return NextResponse.json(
    {
      success: true,
      message:
        "If that email belongs to an eligible HackIEEE participant, an invitation has been queued.",
    },
    { status: 201 }
  );
}
