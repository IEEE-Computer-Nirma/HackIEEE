import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { checkRateLimit } from "@/app/lib/redis";
import {
  invalidateParticipantInvitesCache,
  invalidateTeamBundleCache,
} from "@/app/lib/db-cache";
import { joinRequestSchema } from "@/app/lib/team-schema";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { checkTeamLockGuard } from "@/app/lib/portal-api-helpers";

export const dynamic = "force-dynamic";

export async function POST(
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

  const rl = await checkRateLimit({
    bucket: "join-request",
    identifier: String(auth.registration.id),
    limit: 10,
    windowSeconds: 3600,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Join request limit reached. Try again later." },
      { status: 429 }
    );
  }

  const { id: teamId } = await context.params;
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const parsed = joinRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Invalid request note." },
      { status: 400 }
    );
  }

  // Ensure requester is not already in a team
  const { data: existingMembership } = await supabase
    .from("team_members")
    .select("id")
    .eq("registration_row_id", auth.registration.id)
    .limit(1)
    .maybeSingle();

  if (existingMembership) {
    return NextResponse.json(
      { success: false, error: "You already belong to a team." },
      { status: 409 }
    );
  }

  const { data: team } = await supabase
    .from("teams")
    .select("id, is_recruiting, is_locked, member_count, max_members")
    .eq("id", teamId)
    .maybeSingle();

  if (!team) {
    return NextResponse.json({ success: false, error: "Team not found." }, { status: 404 });
  }

  if (team.is_locked || !team.is_recruiting || team.member_count >= team.max_members) {
    return NextResponse.json(
      { success: false, error: "This team is no longer accepting join requests." },
      { status: 409 }
    );
  }

  const { error: insertErr } = await supabase.from("team_invites").insert({
    team_id: teamId,
    inviter_registration_row_id: auth.registration.id,
    invitee_email: auth.registration.email.toLowerCase().trim(),
    invitee_registration_row_id: auth.registration.id,
    direction: "request",
    status: "pending",
    message: parsed.data.message || null,
  });

  if (insertErr) {
    const isDup = insertErr.code === "23505";
    return NextResponse.json(
      {
        success: false,
        error: isDup ? "You already have a pending join request for this team." : insertErr.message,
      },
      { status: isDup ? 409 : 500 }
    );
  }

  await Promise.all([
    invalidateTeamBundleCache(teamId),
    invalidateParticipantInvitesCache([auth.registration.id]),
  ]);

  return NextResponse.json({ success: true }, { status: 201 });
}
