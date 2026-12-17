import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import {
  invalidateParticipantMembershipCache,
  invalidateTeamsDirectoryCache,
} from "@/app/lib/db-cache";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { transferLeadershipSchema } from "@/app/lib/team-schema";
import { checkPortalDeadlineGuard } from "@/src/middleware/portal-guards";
import { callPortalRpc } from "@/src/dao/portal-dao";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const deadlineResp = await checkPortalDeadlineGuard();
  if (deadlineResp) return deadlineResp;

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const { id: teamId } = await context.params;
  const body = await req.json().catch(() => ({}));
  const parsed = transferLeadershipSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid member selected.",
      },
      { status: 400 }
    );
  }

  const { data: rpcRes, error: rpcErr } = await callPortalRpc("transfer_team_leadership", {
    p_team_id: teamId,
    p_leader_reg_id: auth.registration.id,
    p_new_leader_reg_id: parsed.data.newLeaderRegistrationRowId,
  });

  if (rpcErr) {
    console.error("[Team API] Leadership transfer failed:", rpcErr);
    return NextResponse.json(
      { success: false, error: "Could not transfer team leadership right now. Please try again." },
      { status: 500 }
    );
  }

  if (!rpcRes?.success) {
    return NextResponse.json(
      { success: false, error: rpcRes?.error || "Could not transfer leadership." },
      { status: 403 }
    );
  }

  await Promise.all([
    invalidateTeamsDirectoryCache(teamId),
    invalidateParticipantMembershipCache([
      auth.registration.id,
      parsed.data.newLeaderRegistrationRowId,
    ]),
  ]);

  return NextResponse.json({
    success: true,
    newLeaderRegistrationRowId: parsed.data.newLeaderRegistrationRowId,
  });
}
