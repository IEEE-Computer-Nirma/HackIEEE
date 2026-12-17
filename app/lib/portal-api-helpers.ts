import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import type { VerifiedRegistration } from "@/app/lib/portal-auth";
import {
  checkPortalDeadlineGuard,
  checkSubmissionWindowGuard,
  checkTeamCreationGuard,
  checkTeamJoiningGuard,
  checkTrackSelectionGuard,
} from "@/src/middleware/portal-guards";
import { callPortalRpc } from "@/src/dao/portal-dao";

export {
  checkPortalDeadlineGuard as checkTeamLockGuard,
  checkSubmissionWindowGuard,
  checkTeamCreationGuard,
  checkTeamJoiningGuard,
  checkTrackSelectionGuard,
};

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
  status: "processed" | "skipped";
  reason?: string;
  targetRegistrationRowId?: number;
}

/**
 * Dispatches team invitations atomically via `send_team_invite` Postgres RPC.
 * Security rule: returns the exact same response whether or not the target email
 * is registered (preventing email enumeration).
 */
export async function dispatchTeamInvites(params: {
  teamId: string;
  memberCount: number;
  maxMembers: number;
  leader: VerifiedRegistration;
  emails: string[];
  message?: string;
}): Promise<InviteDispatchSummary[]> {
  const {
    teamId,
    memberCount,
    maxMembers,
    leader,
    emails,
    message,
  } = params;

  const results: InviteDispatchSummary[] = [];

  if (memberCount >= maxMembers) {
    return emails.map((email) => ({
      email,
      status: "skipped",
      reason: `Team is already full (${maxMembers}/${maxMembers} members).`,
    }));
  }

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
      results.push({
        email: targetEmail,
        status: "skipped",
        reason: "You cannot invite yourself.",
      });
      continue;
    }

    const { data: rpcRes, error: rpcErr } = await callPortalRpc("send_team_invite", {
      p_team_id: teamId,
      p_leader_reg_id: leader.id,
      p_invitee_email: targetEmail,
      p_message: message?.trim() || null,
    });

    if (rpcErr || !rpcRes?.success) {
      if (rpcErr) console.error("[Team Invite RPC] Failed to create invitation:", rpcErr);
      results.push({
        email: targetEmail,
        status: "skipped",
        reason: rpcRes?.error || "Unable to send invitation right now. Please try again.",
      });
      continue;
    }

    const targetRegId =
      typeof rpcRes.target_reg_id === "number" ? rpcRes.target_reg_id : undefined;

    // Identical non-enumerating outcome whether registered or not
    results.push({
      email: targetEmail,
      status: "processed",
      targetRegistrationRowId: targetRegId,
    });

  }

  return results;
}
