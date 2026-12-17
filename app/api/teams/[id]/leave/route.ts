import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import {
  getCachedTeamBundle,
  invalidateParticipantInvitesCache,
  invalidateParticipantMembershipCache,
  invalidateTeamsDirectoryCache,
} from "@/app/lib/db-cache";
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

  const { id } = await context.params;
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  let body: { targetRegistrationRowId?: number; disband?: boolean } = {};
  try {
    body = await req.json();
  } catch {
    // Allow empty POST body for self-leave
  }

  // Snapshot affected member/invitee IDs before disband/leave so all caches invalidate cleanly
  const preBundle = await getCachedTeamBundle(id);

  const { data: rpcRes, error: rpcErr } = await supabase.rpc("leave_or_disband_team", {
    p_team_id: id,
    p_actor_reg_id: auth.registration.id,
    p_target_reg_id: body.targetRegistrationRowId ?? null,
    p_disband: Boolean(body.disband),
  });

  if (rpcErr) {
    console.error("[Team API] Membership update failed:", rpcErr);
    return NextResponse.json(
      { success: false, error: "Could not update team membership right now. Please try again." },
      { status: 500 }
    );
  }

  if (!rpcRes?.success) {
    return NextResponse.json(
      { success: false, error: rpcRes?.error || "Could not update team membership." },
      { status: 403 }
    );
  }

  const affectedMemberIds = new Set<number>([auth.registration.id]);
  if (typeof body.targetRegistrationRowId === "number") {
    affectedMemberIds.add(body.targetRegistrationRowId);
  }
  const affectedInviteUserIds = new Set<number>(affectedMemberIds);

  if (rpcRes.action === "disbanded" && preBundle) {
    for (const m of preBundle.members) {
      if (typeof m.registration_row_id === "number") {
        affectedMemberIds.add(m.registration_row_id);
        affectedInviteUserIds.add(m.registration_row_id);
      }
    }
    for (const inv of [...preBundle.outgoingInvites, ...preBundle.incomingJoinRequests]) {
      if (typeof inv.invitee_registration_row_id === "number") {
        affectedInviteUserIds.add(inv.invitee_registration_row_id);
      }
    }
  }

  await Promise.all([
    invalidateTeamsDirectoryCache(id),
    invalidateParticipantMembershipCache(Array.from(affectedMemberIds)),
    affectedInviteUserIds.size > 0
      ? invalidateParticipantInvitesCache(Array.from(affectedInviteUserIds))
      : Promise.resolve(),
  ]);

  return NextResponse.json({ success: true, action: rpcRes.action });
}
