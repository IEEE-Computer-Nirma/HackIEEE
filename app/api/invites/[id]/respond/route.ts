import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import {
  invalidateParticipantInvitesCache,
  invalidateParticipantMembershipCache,
  invalidateTeamBundleCache,
  invalidateTeamsDirectoryCache,
} from "@/app/lib/db-cache";
import { respondInviteSchema } from "@/app/lib/team-schema";
import { checkTeamJoiningGuard, checkTeamLockGuard } from "@/app/lib/portal-api-helpers";
import { callPortalRpc } from "@/src/dao/portal-dao";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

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

  const action = parsed.data.action;

  if (action === "accept") {
    const [lockResp, joinResp] = await Promise.all([
      checkTeamLockGuard(),
      checkTeamJoiningGuard(),
    ]);
    if (lockResp) return lockResp;
    if (joinResp) return joinResp;
  }

  const { data: rpcRes, error: rpcErr } = await callPortalRpc("respond_team_invite", {
    p_invite_id: inviteId,
    p_actor_reg_id: auth.registration.id,
    p_actor_email: auth.registration.email,
    p_actor_college_email: auth.registration.college_email,
    p_action: action,
  });

  if (rpcErr) {
    console.error("[Invites API] Failed to respond to invitation:", rpcErr);
    return NextResponse.json(
      { success: false, error: "Could not update the invitation right now. Please try again." },
      { status: 500 }
    );
  }

  if (!rpcRes?.success) {
    const errMsg = rpcRes?.error || "Unable to update invitation.";
    return NextResponse.json(
      { success: false, error: errMsg },
      { status: errMsg.includes("authorized") ? 403 : 409 }
    );
  }

  const teamId = typeof rpcRes.team_id === "string" ? rpcRes.team_id : undefined;

  if (action === "accept" && teamId) {
    const targetRegId =
      typeof rpcRes.target_reg_id === "number" ? rpcRes.target_reg_id : undefined;
    const affectedIds = [auth.registration.id, targetRegId];

    await Promise.all([
      invalidateTeamsDirectoryCache(teamId),
      invalidateParticipantMembershipCache(affectedIds),
      invalidateParticipantInvitesCache(affectedIds),
    ]);

    return NextResponse.json({
      success: true,
      teamId,
      memberCount: rpcRes.member_count,
    });
  }

  const rawAffected = Array.isArray(rpcRes.affected_reg_ids)
    ? (rpcRes.affected_reg_ids as Array<number | null>)
    : [auth.registration.id];

  await Promise.all([
    teamId ? invalidateTeamBundleCache(teamId) : Promise.resolve(),
    invalidateParticipantInvitesCache(rawAffected),
  ]);

  return NextResponse.json({
    success: true,
    status: rpcRes.status,
  });
}
