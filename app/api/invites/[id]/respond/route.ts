import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import {
  getCachedRegistrationByEmail,
  invalidateParticipantInvitesCache,
  invalidateParticipantMembershipCache,
  invalidateTeamBundleCache,
  invalidateTeamsDirectoryCache,
} from "@/app/lib/db-cache";
import { respondInviteSchema } from "@/app/lib/team-schema";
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

  const { id: inviteId } = await context.params;
  const body = await req.json();
  const parsed = respondInviteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid action." }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const action = parsed.data.action;

  if (action === "accept") {
    const { data: rpcRes, error: rpcErr } = await supabase.rpc("accept_team_invite", {
      p_invite_id: inviteId,
      p_actor_reg_id: auth.registration.id,
      p_actor_email: auth.registration.email,
      p_actor_college_email: auth.registration.college_email,
    });

    if (rpcErr) {
      return NextResponse.json({ success: false, error: rpcErr.message }, { status: 500 });
    }

    if (!rpcRes?.success) {
      return NextResponse.json(
        { success: false, error: rpcRes?.error || "Unable to accept invitation." },
        { status: 409 }
      );
    }

    // Look up accepted invite row so we invalidate both actor & requester/invitee caches
    const { data: acceptedInvite } = await supabase
      .from("team_invites")
      .select("invitee_registration_row_id, inviter_registration_row_id")
      .eq("id", inviteId)
      .maybeSingle();

    const affectedIds = [
      auth.registration.id,
      acceptedInvite?.invitee_registration_row_id,
      acceptedInvite?.inviter_registration_row_id,
    ];

    await Promise.all([
      invalidateTeamsDirectoryCache(rpcRes.team_id),
      invalidateParticipantMembershipCache(affectedIds),
      invalidateParticipantInvitesCache(affectedIds),
    ]);

    return NextResponse.json({
      success: true,
      teamId: rpcRes.team_id,
      memberCount: rpcRes.member_count,
    });
  }

  // Decline or Revoke
  const { data: invite } = await supabase
    .from("team_invites")
    .select("id, team_id, inviter_registration_row_id, invitee_email, invitee_registration_row_id, direction, status")
    .eq("id", inviteId)
    .maybeSingle();

  if (!invite || invite.status !== "pending") {
    return NextResponse.json(
      { success: false, error: "Invitation not found or already handled." },
      { status: 404 }
    );
  }

  const actorEmails = new Set(
    [auth.registration.email, auth.registration.college_email]
      .filter(Boolean)
      .map((e) => e!.toLowerCase().trim())
  );

  const isInvitee =
    invite.invitee_registration_row_id === auth.registration.id ||
    actorEmails.has(invite.invitee_email.toLowerCase().trim());
  const isInviter = invite.inviter_registration_row_id === auth.registration.id;

  const { data: team } = await supabase
    .from("teams")
    .select("leader_registration_row_id")
    .eq("id", invite.team_id)
    .maybeSingle();

  const isTeamLeader = team?.leader_registration_row_id === auth.registration.id;

  if (action === "revoke" && !isInviter && !isTeamLeader) {
    return NextResponse.json({ success: false, error: "Not authorized to revoke." }, { status: 403 });
  }

  if (
    action === "decline" &&
    ((invite.direction === "invite" && !isInvitee) ||
      (invite.direction === "request" && !isTeamLeader))
  ) {
    return NextResponse.json({ success: false, error: "Not authorized to decline." }, { status: 403 });
  }

  const nextStatus = action === "revoke" ? "revoked" : "declined";
  await supabase
    .from("team_invites")
    .update({ status: nextStatus, responded_at: new Date().toISOString() })
    .eq("id", inviteId);

  let inviteeRegId = invite.invitee_registration_row_id;
  if (!inviteeRegId && invite.invitee_email) {
    const { registration } = await getCachedRegistrationByEmail(invite.invitee_email);
    inviteeRegId = registration?.id ?? null;
  }

  await Promise.all([
    invalidateTeamBundleCache(invite.team_id),
    invalidateParticipantInvitesCache([
      auth.registration.id,
      invite.inviter_registration_row_id,
      inviteeRegId,
    ]),
  ]);

  return NextResponse.json({ success: true, status: nextStatus });
}
