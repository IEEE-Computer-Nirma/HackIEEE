import type { PublicTeamSummary } from "@/app/lib/team-schema";
import type { PortalFeatureFlags } from "@/app/flags";

export interface VerifiedParticipant {
  id: number;
  registration_id: string;
  email: string;
  college_email: string | null;
  full_name: string;
  university: string;
  degree: string;
  branch: string;
  year_of_study: string;
  is_ieee_member: boolean;
  is_ieee_cs_member: boolean;
}

export interface TeamMemberRow {
  id: string;
  role: "leader" | "member";
  joined_at: string;
  registration_row_id: number;
  registrations: {
    id: number;
    registration_id: string;
    full_name: string;
    university: string;
    degree: string;
    branch: string;
    year_of_study: string;
    is_ieee_member: boolean;
  } | null;
}

export interface OutgoingInviteRow {
  id: string;
  team_id: string;
  invitee_email: string;
  invitee_registration_row_id: number | null;
  direction: "invite" | "request";
  status: string;
  message: string | null;
  created_at: string;
  requester?: {
    id: number;
    registration_id: string;
    full_name: string;
    university: string;
    degree: string;
    branch: string;
  } | null;
}

export interface IncomingInviteRow {
  id: string;
  team_id: string;
  invitee_email: string;
  direction: "invite";
  status: string;
  message: string | null;
  created_at: string;
  team: {
    id: string;
    team_code: string;
    name: string;
    description: string;
    track_preference: string | null;
    leader_name: string;
    leader_university: string;
    member_count: number;
    max_members: number;
  } | null;
}

export interface ActiveTeamDetails {
  id: string;
  team_code: string;
  name: string;
  description: string;
  track_preference: string | null;
  leader_registration_row_id: number;
  leader_name: string;
  leader_university: string;
  member_count: number;
  max_members: number;
  is_recruiting: boolean;
  is_locked: boolean;
  created_at: string;
  myRole: "leader" | "member";
  members: TeamMemberRow[];
  outgoingInvites: OutgoingInviteRow[];
  incomingJoinRequests: OutgoingInviteRow[];
}

export interface PortalMePayload {
  success: boolean;
  participant: VerifiedParticipant;
  team: ActiveTeamDetails | null;
  incomingInvites: IncomingInviteRow[];
  myJoinRequests: { id: string; team_id: string; status: string; created_at: string }[];
  timeline: {
    teamFormationLocked: boolean;
    teamLockDate: string;
    teamBounds: { min: number; max: number };
  };
  flags?: PortalFeatureFlags;
}

export type { PublicTeamSummary };
