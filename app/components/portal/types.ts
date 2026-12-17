import type {
  DatabaseTrack,
  ProjectSubmissionLogRecord,
  ProjectSubmissionRecord,
  PublicTeamSummary,
} from "@/app/lib/team-schema";
import type { SubmissionWindowState } from "@/app/lib/timeline-config";
import type { PortalFeatureFlags } from "@/app/flags";

export interface ParticipantProfileSummary {
  id: number;
  registration_id: string;
  full_name: string;
  city?: string | null;
  state?: string | null;
  university: string;
  degree: string;
  branch: string;
  year_of_study: string;
  is_ieee_member: boolean;
  is_ieee_cs_member?: boolean;
  linkedin_url?: string | null;
  github_url?: string | null;
}

export interface VerifiedParticipant extends ParticipantProfileSummary {
  email: string;
  college_email: string | null;
  is_ieee_cs_member: boolean;
}

export interface TeamMemberRow {
  id: string;
  role: "leader" | "member";
  joined_at: string;
  registration_row_id: number;
  kaggle_username?: string | null;
  registrations: ParticipantProfileSummary | null;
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
  requester?: ParticipantProfileSummary | null;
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
    title?: string | null;
    avatar?: string | null;
    description: string;
    track_id?: string | null;
    track_preference: string | null;
    leader_name: string;
    leader_university: string;
    member_count: number;
    max_members: number;
  } | null;
}

export interface MyJoinRequestRow {
  id: string;
  team_id: string;
  status: string;
  message?: string | null;
  created_at: string;
  team?: {
    id: string;
    team_code: string;
    name: string;
    title?: string | null;
    avatar?: string | null;
    track_id?: string | null;
    track_preference: string | null;
    leader_name: string;
    leader_university: string;
    member_count: number;
    max_members: number;
  } | null;
}

export interface TeamChecklist {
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

export interface ActiveTeamDetails {
  id: string;
  team_code: string;
  name: string;
  title?: string | null;
  avatar?: string | null;
  description: string;
  track_id?: string | null;
  track_preference: string | null;
  track?: DatabaseTrack | null;
  checklist?: TeamChecklist | null;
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
  submission?: ProjectSubmissionRecord | null;
}

export interface PortalConfigInfo {
  lockAt: string;
  maxTeamSize: number;
  maxPendingRequests: number;
}

export interface PortalAuthSecurity {
  hasPassword: boolean;
  providers: string[];
}

export interface PortalMePayload {
  success: boolean;
  participant: VerifiedParticipant;
  authSecurity?: PortalAuthSecurity;
  tracks: DatabaseTrack[];
  portalConfig: PortalConfigInfo;
  team: ActiveTeamDetails | null;
  incomingInvites: IncomingInviteRow[];
  myJoinRequests: MyJoinRequestRow[];
  timeline: {
    teamFormationLocked: boolean;
    teamLockDate: string;
    teamBounds: { min: number; max: number };
  };
  flags?: PortalFeatureFlags;
  submissionWindow?: SubmissionWindowState;
}

export interface DirectoryTeamSummary extends PublicTeamSummary {
  track_name?: string | null;
  track_slug?: string | null;
}

export interface PaginatedTeamsResponse {
  success: boolean;
  cacheSource: "redis" | "nextjs-cache";
  totalOpenTeams: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  teams: DirectoryTeamSummary[];
}

export type {
  DatabaseTrack,
  ProjectSubmissionLogRecord,
  ProjectSubmissionRecord,
  PublicTeamSummary,
};
