import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import {
  getCachedParticipantMembership,
  invalidateTeamBundleCache,
} from "@/app/lib/db-cache";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { kaggleUsernameSchema } from "@/app/lib/team-schema";
import { checkPortalDeadlineGuard } from "@/src/middleware/portal-guards";
import { callPortalRpc } from "@/src/dao/portal-dao";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const deadlineResp = await checkPortalDeadlineGuard();
  if (deadlineResp) return deadlineResp;

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = kaggleUsernameSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid Kaggle username.",
      },
      { status: 400 }
    );
  }

  const membership = await getCachedParticipantMembership(auth.registration.id);
  if (!membership?.team_id) {
    return NextResponse.json(
      { success: false, error: "Join or create a team before setting a Kaggle username." },
      { status: 409 }
    );
  }

  const { data: rpcRes, error: rpcErr } = await callPortalRpc("set_member_kaggle_username", {
    p_team_id: membership.team_id,
    p_actor_reg_id: auth.registration.id,
    p_kaggle_username: parsed.data.kaggleUsername.trim() || null,
  });

  if (rpcErr) {
    console.error("[Portal Kaggle API] Failed to save Kaggle ID:", rpcErr);
    return NextResponse.json(
      { success: false, error: "Could not save the Kaggle ID right now. Please try again." },
      { status: 500 }
    );
  }

  if (!rpcRes?.success) {
    return NextResponse.json(
      { success: false, error: rpcRes?.error || "Could not update Kaggle username." },
      { status: 400 }
    );
  }

  await invalidateTeamBundleCache(membership.team_id);

  return NextResponse.json({
    success: true,
    kaggleUsername: rpcRes.kaggle_username ?? null,
  });
}
