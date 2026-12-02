import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { isTeamFormationLocked } from "@/app/lib/timeline-config";
import type { VerifiedRegistration } from "@/app/lib/portal-auth";
import { sendTeamInviteEmail } from "@/services/email";

export function checkTeamLockGuard() {
  if (isTeamFormationLocked()) {
    return NextResponse.json(
      {
        success: false,
        error: "Team formation and roster changes are now locked for HackIEEE 2027.",
      },
      { status: 403 }
    );
  }
  return null;
}

export async function generateUniqueTeamCode(): Promise<string> {
  const supabase = getSupabaseAdminClient();
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

  for (let attempt = 0; attempt < 15; attempt++) {
    let suffix = "";
    for (let i = 0; i < 4; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const candidate = `TM-${suffix}`;
    if (!supabase) return candidate;

    const { data } = await supabase
      .from("teams")
      .select("id")
      .eq("team_code", candidate)
      .limit(1);

    if (!data || data.length === 0) {
      return candidate;
    }
  }

  return `TM-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export interface InviteDispatchSummary {
  email: string;
  status: "sent" | "skipped";
  reason?: string;
}

export async function dispatchTeamInvites(params: {
  teamId: string;
  teamName: string;
  teamCode: string;
  memberCount: number;
  maxMembers: number;
  leader: VerifiedRegistration;
  emails: string[];
  message?: string;
  origin: string;
}): Promise<InviteDispatchSummary[]> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return [];

  const {
    teamId,
    teamName,
    teamCode,
    memberCount,
    maxMembers,
    leader,
    emails,
    message,
    origin,
  } = params;

  const results: InviteDispatchSummary[] = [];

  if (memberCount >= maxMembers) {
    return emails.map((email) => ({
      email,
      status: "skipped",
      reason: `Team is already full (${maxMembers}/${maxMembers} members).`,
    }));
  }

  const { count: activePendingCount } = await supabase
    .from("team_invites")
    .select("id", { count: "exact", head: true })
    .eq("team_id", teamId)
    .eq("direction", "invite")
    .eq("status", "pending");

  let currentPending = activePendingCount || 0;

  const leaderEmails = new Set(
    [leader.email, leader.college_email]
      .filter(Boolean)
      .map((e) => e!.toLowerCase().trim())
  );

  const uniqueEmails = Array.from(
    new Set(emails.map((e) => e.toLowerCase().trim()).filter(Boolean))
  );

  for (const targetEmail of uniqueEmails) {
    if (leaderEmails.has(targetEmail)) {
      results.push({ email: targetEmail, status: "skipped", reason: "You cannot invite yourself." });
      continue;
    }

    if (currentPending >= 10) {
      results.push({
        email: targetEmail,
        status: "skipped",
        reason: "Maximum of 10 active pending invites reached for this team.",
      });
      continue;
    }

    // Look up whether invitee is already registered in public.registrations
    const { data: targetReg } = await supabase
      .from("registrations")
      .select("id, email, full_name")
      .or(`email.ilike.${targetEmail},college_email.ilike.${targetEmail}`)
      .limit(1)
      .maybeSingle();

    if (targetReg?.id) {
      const { data: existingMembership } = await supabase
        .from("team_members")
        .select("team_id")
        .eq("registration_row_id", targetReg.id)
        .limit(1)
        .maybeSingle();

      if (existingMembership?.team_id === teamId) {
        results.push({
          email: targetEmail,
          status: "skipped",
          reason: "This participant is already in your team.",
        });
        continue;
      }

      if (existingMembership?.team_id) {
        results.push({
          email: targetEmail,
          status: "skipped",
          reason: "This participant is already a member of another team.",
        });
        continue;
      }
    }

    const normalizedInviteeEmail = targetReg?.email?.toLowerCase().trim() || targetEmail;

    const { error: insertErr } = await supabase.from("team_invites").insert({
      team_id: teamId,
      inviter_registration_row_id: leader.id,
      invitee_email: normalizedInviteeEmail,
      invitee_registration_row_id: targetReg?.id ?? null,
      direction: "invite",
      status: "pending",
      message: message?.trim() || null,
    });

    if (insertErr) {
      const isDuplicate = insertErr.code === "23505";
      results.push({
        email: targetEmail,
        status: "skipped",
        reason: isDuplicate ? "An active invite is already pending for this email." : insertErr.message,
      });
      continue;
    }

    currentPending += 1;
    results.push({
      email: normalizedInviteeEmail,
      status: "sent",
      reason: targetReg ? undefined : "Invite queued (teammate must register with this email to accept).",
    });

    // Dispatch email notification non-fatally
    sendTeamInviteEmail({
      inviteeEmail: normalizedInviteeEmail,
      teamName,
      teamCode,
      leaderName: leader.full_name,
      leaderUniversity: leader.university,
      message: message?.trim() || undefined,
      portalUrl: `${origin}/portal`,
    }).catch((err) => console.warn("[Team Invite Email Warning]", err));
  }

  return results;
}
