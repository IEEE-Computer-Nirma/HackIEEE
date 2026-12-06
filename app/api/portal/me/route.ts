import { NextRequest, NextResponse } from "next/server";
import { getPortalFeatureFlags, isLoginOpen } from "@/app/flags";
import {
  getCachedParticipantInvites,
  getCachedParticipantMembership,
  getCachedTeamBundle,
} from "@/app/lib/db-cache";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import {
  getTeamLockDate,
  getTeamSizeBounds,
} from "@/app/lib/timeline-config";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal login is closed." }, { status: 404 });
  }

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, code: auth.code, error: auth.error, userEmail: auth.userEmail },
      { status: auth.status }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const reg = auth.registration;
  const emailCandidates = [reg.email, reg.college_email]
    .filter(Boolean)
    .map((e) => e!.toLowerCase().trim());

  // 1. Fetch cached membership, cached invites, and modular Vercel Flags in parallel
  const [myMembership, invitesData, portalFlags] = await Promise.all([
    getCachedParticipantMembership(reg.id),
    getCachedParticipantInvites(reg.id, emailCandidates),
    getPortalFeatureFlags(),
  ]);

  let currentTeam: Record<string, unknown> | null = null;
  let teamMembers: Record<string, unknown>[] = [];
  let outgoingInvites: Record<string, unknown>[] = [];
  let incomingJoinRequests: Record<string, unknown>[] = [];

  if (myMembership?.team_id) {
    const bundle = await getCachedTeamBundle(myMembership.team_id);
    if (bundle?.team) {
      currentTeam = bundle.team;
      teamMembers = bundle.members;
      outgoingInvites = bundle.outgoingInvites;
      incomingJoinRequests = bundle.incomingJoinRequests;
    }
  }

  return NextResponse.json(
    {
      success: true,
      participant: reg,
      team: currentTeam
        ? {
            ...currentTeam,
            myRole: myMembership?.role || "member",
            members: teamMembers,
            outgoingInvites,
            incomingJoinRequests,
          }
        : null,
      incomingInvites: invitesData.incomingInvites,
      myJoinRequests: invitesData.myJoinRequests,
      timeline: {
        teamFormationLocked: portalFlags.teamLocked,
        teamLockDate: getTeamLockDate().toISOString(),
        teamBounds: getTeamSizeBounds(),
      },
      flags: portalFlags,
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}
