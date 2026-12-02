import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import {
  getTeamLockDate,
  getTeamSizeBounds,
  isTeamFormationLocked,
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

  // 1. Check current team membership
  const { data: myMembership } = await supabase
    .from("team_members")
    .select("team_id, role, joined_at")
    .eq("registration_row_id", reg.id)
    .maybeSingle();

  let currentTeam: Record<string, unknown> | null = null;
  let teamMembers: Record<string, unknown>[] = [];
  let outgoingInvites: Record<string, unknown>[] = [];
  let incomingJoinRequests: Record<string, unknown>[] = [];

  if (myMembership?.team_id) {
    const [teamRes, membersRes, teamInvitesRes] = await Promise.all([
      supabase.from("teams").select("*").eq("id", myMembership.team_id).single(),
      supabase
        .from("team_members")
        .select(
          "id, role, joined_at, registration_row_id, registrations:registration_row_id(id, registration_id, full_name, university, degree, branch, year_of_study, is_ieee_member)"
        )
        .eq("team_id", myMembership.team_id)
        .order("joined_at", { ascending: true }),
      supabase
        .from("team_invites")
        .select(
          "id, team_id, invitee_email, invitee_registration_row_id, direction, status, message, created_at, requester:invitee_registration_row_id(id, registration_id, full_name, university, degree, branch)"
        )
        .eq("team_id", myMembership.team_id)
        .eq("status", "pending")
        .order("created_at", { ascending: false }),
    ]);

    currentTeam = teamRes.data || null;
    teamMembers = membersRes.data || [];

    const pendingRows = teamInvitesRes.data || [];
    outgoingInvites = pendingRows.filter((row) => row.direction === "invite");
    incomingJoinRequests = pendingRows.filter((row) => row.direction === "request");
  }

  // 2. Fetch incoming team invites for this participant ("You have been invited")
  let incomingFilter = `invitee_registration_row_id.eq.${reg.id}`;
  for (const em of emailCandidates) {
    incomingFilter += `,invitee_email.ilike.${em}`;
  }

  const { data: incomingInvitesRaw } = await supabase
    .from("team_invites")
    .select(
      "id, team_id, invitee_email, direction, status, message, created_at, team:team_id(id, team_code, name, description, track_preference, leader_name, leader_university, member_count, max_members)"
    )
    .eq("direction", "invite")
    .eq("status", "pending")
    .or(incomingFilter)
    .order("created_at", { ascending: false });

  // Also include caller's own outgoing join requests so UI disables duplicate requests
  const { data: mySentRequests } = await supabase
    .from("team_invites")
    .select("id, team_id, status, created_at")
    .eq("direction", "request")
    .eq("status", "pending")
    .eq("invitee_registration_row_id", reg.id);

  return NextResponse.json({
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
    incomingInvites: incomingInvitesRaw || [],
    myJoinRequests: mySentRequests || [],
    timeline: {
      teamFormationLocked: isTeamFormationLocked(),
      teamLockDate: getTeamLockDate().toISOString(),
      teamBounds: getTeamSizeBounds(),
    },
  });
}
