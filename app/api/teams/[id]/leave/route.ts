import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { invalidateTeamsDirectoryCache } from "@/app/lib/redis";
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

  const lockResp = checkTeamLockGuard();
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

  const { data: rpcRes, error: rpcErr } = await supabase.rpc("leave_or_disband_team", {
    p_team_id: id,
    p_actor_reg_id: auth.registration.id,
    p_target_reg_id: body.targetRegistrationRowId ?? null,
    p_disband: Boolean(body.disband),
  });

  if (rpcErr) {
    return NextResponse.json({ success: false, error: rpcErr.message }, { status: 500 });
  }

  if (!rpcRes?.success) {
    return NextResponse.json(
      { success: false, error: rpcRes?.error || "Could not update team membership." },
      { status: 403 }
    );
  }

  await invalidateTeamsDirectoryCache(id);

  return NextResponse.json({ success: true, action: rpcRes.action });
}
