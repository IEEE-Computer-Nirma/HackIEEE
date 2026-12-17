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

  const { data: rpcRes, error: rpcErr } = await callPortalRpc("request_to_join_team", {
    p_team_id: teamId,
    p_actor_reg_id: auth.registration.id,
    p_actor_email: auth.registration.email,
    p_message: parsed.data.message,
  });

  if (rpcErr) {
    console.error("[Join Request API] Failed to create request:", rpcErr);
    return NextResponse.json(
      { success: false, error: "Could not send the join request right now. Please try again." },
      { status: 500 }
    );
  }

  if (!rpcRes?.success) {
    return NextResponse.json(
      { success: false, error: rpcRes?.error || "Could not submit join request." },
      { status: 409 }
    );
  }

  const supabase = getSupabaseAdminClient();
  const { data: teamLeader } = supabase
    ? await supabase
        .from("teams")
        .select("leader_registration_row_id")
        .eq("id", teamId)
        .maybeSingle()
    : { data: null };

  await Promise.all([
    invalidateTeamBundleCache(teamId),
    invalidateParticipantInvitesCache([
      auth.registration.id,
      teamLeader?.leader_registration_row_id,
    ]),
  ]);

  return NextResponse.json({ success: true }, { status: 201 });
}
