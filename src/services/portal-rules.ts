import type { DatabaseTrack } from "@/app/lib/team-schema";

export const DEFAULT_PORTAL_LOCK_AT = "2027-01-02T23:59:00+05:30";
export const DEFAULT_MAX_TEAM_SIZE = 4;
export const DEFAULT_MAX_PENDING_REQUESTS = 3;

export interface MemberCompletionInput {
  registrationRowId: number;
  fullName: string;
  role: "leader" | "member";
  kaggleUsername?: string | null;
}

export interface TeamChecklistResult {
  isComplete: boolean;
  statusLabel: "Complete" | "Incomplete";
  hasTrack: boolean;
  requiresKaggle: boolean;
  leaderMissingKaggle: boolean;
  missingKaggleMembers: Array<{
    registrationRowId: number;
    fullName: string;
    role: "leader" | "member";
  }>;
  optionalMissingTeammates: Array<{
    registrationRowId: number;
    fullName: string;
    role: "leader" | "member";
  }>;
  missingItems: string[];
}

export function isPortalDeadlinePassed(lockAtIso: string, nowMs = Date.now()): boolean {
  const parsed = new Date(lockAtIso).getTime();
  if (Number.isNaN(parsed)) return false;
  return nowMs >= parsed;
}

export function evaluateTeamChecklist(params: {
  track: DatabaseTrack | null;
  trackPreference?: string | null;
  trackSelectionOpen?: boolean;
  members: MemberCompletionInput[];
}): TeamChecklistResult {
  const { track, trackPreference, trackSelectionOpen = true, members } = params;
  const missingItems: string[] = [];

  const hasTrack = Boolean(track || (trackPreference && trackPreference.trim()));
  if (!hasTrack && trackSelectionOpen) {
    missingItems.push("Choose a hackathon track for your team.");
  }

  const requiresKaggle = Boolean(
    track?.requires_kaggle || trackPreference?.toUpperCase().startsWith("ML")
  );

  const missingKaggleMembers = requiresKaggle
    ? members
        .filter((m) => !m.kaggleUsername || m.kaggleUsername.trim() === "")
        .map((m) => ({
          registrationRowId: m.registrationRowId,
          fullName: m.fullName,
          role: m.role,
        }))
    : [];

  const leaderMember = members.find((m) => m.role === "leader") ?? members[0];
  const leaderMissingKaggle = Boolean(
    requiresKaggle &&
      leaderMember &&
      (!leaderMember.kaggleUsername || leaderMember.kaggleUsername.trim() === "")
  );

  const optionalMissingTeammates = requiresKaggle
    ? missingKaggleMembers.filter((m) => m.role !== "leader")
    : [];

  if (leaderMissingKaggle && leaderMember) {
    missingItems.push(
      `Team Leader (${leaderMember.fullName}) must provide a Kaggle ID for this track.`
    );
  }

  const isComplete = missingItems.length === 0;
  return {
    isComplete,
    statusLabel: isComplete ? "Complete" : "Incomplete",
    hasTrack,
    requiresKaggle,
    leaderMissingKaggle,
    missingKaggleMembers,
    optionalMissingTeammates,
    missingItems,
  };
}

export function canLeaderLeaveTeam(params: {
  isLeader: boolean;
  memberCount: number;
}): { allowed: boolean; reason?: string } {
  if (!params.isLeader) {
    return { allowed: true };
  }
  if (params.memberCount > 1) {
    return {
      allowed: false,
      reason: "Transfer leadership to another member before leaving, or disband the team.",
    };
  }
  return { allowed: true };
}

export function canAcceptMoreMembers(memberCount: number, maxMembers = DEFAULT_MAX_TEAM_SIZE): boolean {
  return memberCount < maxMembers;
}

export function canSubmitJoinRequest(params: {
  hasTeam: boolean;
  pendingRequestCount: number;
  maxPendingRequests?: number;
  teamMemberCount: number;
  teamMaxMembers?: number;
  isTeamRecruiting: boolean;
  isLocked: boolean;
}): { allowed: boolean; reason?: string } {
  const maxPending = params.maxPendingRequests ?? DEFAULT_MAX_PENDING_REQUESTS;
  const maxMembers = params.teamMaxMembers ?? DEFAULT_MAX_TEAM_SIZE;

  if (params.isLocked) {
    return { allowed: false, reason: "The team and track lock deadline has passed." };
  }
  if (params.hasTeam) {
    return { allowed: false, reason: "You already belong to a team." };
  }
  if (!params.isTeamRecruiting || params.teamMemberCount >= maxMembers) {
    return { allowed: false, reason: "This team is full or not accepting requests." };
  }
  if (params.pendingRequestCount >= maxPending) {
    return {
      allowed: false,
      reason: `You can have at most ${maxPending} pending requests. Withdraw one first.`,
    };
  }
  return { allowed: true };
}
