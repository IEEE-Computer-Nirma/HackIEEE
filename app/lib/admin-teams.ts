/**
 * Organizer-side team analytics. Teams are rebuilt from the admin registrations roster,
 * where `/api/admin/registrations` attaches each participant's `portalTeam` membership.
 */

import type { DevTrackTheme, SubmissionPingResults } from "./team-schema";

export const MAX_TEAM_SIZE = 4;

export interface AdminPortalTeamInfo {
  id: string;
  name: string;
  team_code: string;
  track_preference?: string | null;
  track_id?: string | null;
  track_name?: string | null;
  track_slug?: string | null;
  dev_theme?: DevTrackTheme | null;
  member_count: number;
  max_members: number;
  is_locked?: boolean | null;
  /** The leader's "Open to join requests" switch. */
  is_recruiting?: boolean | null;
  created_at?: string | null;
}

export interface AdminPortalSubmission {
  project_title: string;
  tagline?: string | null;
  description?: string | null;
  tech_stack?: string | null;
  github_url?: string | null;
  youtube_url?: string | null;
  live_demo_url?: string | null;
  ping_results?: SubmissionPingResults | null;
  last_verified_at?: string | null;
  submitted_at?: string | null;
  updated_at: string;
  submitted_by_name?: string | null;
}

export interface AdminPortalMembership {
  role: string;
  pendingInvites: number | null;
  team: AdminPortalTeamInfo;
  submission: AdminPortalSubmission | null;
}

export interface TeamRosterParticipant {
  id: number;
  full_name: string;
  portalTeam?: unknown;
}

// ── Track segments ──
// Every team falls into exactly one segment: ML, one SWE theme, SWE without a theme yet,
// an unrecognised track, or no track. The order is fixed so a segment keeps its colour
// whatever the filters show. Colours are the dataviz categorical slots 1-5 and 7, validated
// against the dark admin surface; "No track yet" is a neutral grey, not a series hue.

export type TrackGroup = "ML" | "SWE" | "Other" | "None";

export type TrackSegmentKey =
  | "ml"
  | "swe-healthcare"
  | "swe-sustainability"
  | "swe-fintech"
  | "swe-pending"
  | "other"
  | "none";

export interface TrackSegment {
  key: TrackSegmentKey;
  group: TrackGroup;
  /** Full name for legends, tables and exports. */
  label: string;
  /** Compact name for chart axes and pills. */
  shortLabel: string;
  color: string;
}

export const DEV_THEME_LABELS: Record<DevTrackTheme, string> = {
  healthcare: "Healthcare & Accessibility",
  sustainability: "Sustainability & CleanTech",
  fintech: "FinTech & Market Intelligence",
};

export const TRACK_SEGMENTS: readonly TrackSegment[] = [
  { key: "ml", group: "ML", label: "Machine Learning", shortLabel: "ML", color: "#338ced" },
  {
    key: "swe-healthcare",
    group: "SWE",
    label: `SWE: ${DEV_THEME_LABELS.healthcare}`,
    shortLabel: "SWE Healthcare",
    color: "#e76624",
  },
  {
    key: "swe-sustainability",
    group: "SWE",
    label: `SWE: ${DEV_THEME_LABELS.sustainability}`,
    shortLabel: "SWE Sustainability",
    color: "#00a888",
  },
  {
    key: "swe-fintech",
    group: "SWE",
    label: `SWE: ${DEV_THEME_LABELS.fintech}`,
    shortLabel: "SWE FinTech",
    color: "#d28e05",
  },
  {
    key: "swe-pending",
    group: "SWE",
    label: "SWE: theme not chosen",
    shortLabel: "SWE, no theme",
    color: "#e24d8b",
  },
  { key: "other", group: "Other", label: "Other track", shortLabel: "Other", color: "#9887ef" },
  { key: "none", group: "None", label: "No track yet", shortLabel: "No track", color: "#52525b" },
];

const SEGMENTS_BY_KEY = new Map(TRACK_SEGMENTS.map((segment) => [segment.key, segment]));

export function getTrackSegment(key: TrackSegmentKey): TrackSegment {
  return SEGMENTS_BY_KEY.get(key)!;
}

export function resolveTrackSegmentKey(team: AdminPortalTeamInfo): TrackSegmentKey {
  const preference = (team.track_preference || "").trim().toLowerCase();
  const slug = (team.track_slug || preference.split("/")[0] || "").toLowerCase();

  if (slug === "ml") return "ml";
  if (slug === "swe") {
    const theme =
      team.dev_theme ??
      (preference.includes("health")
        ? "healthcare"
        : preference.includes("sustain")
          ? "sustainability"
          : preference.includes("fintech")
            ? "fintech"
            : null);
    return theme ? `swe-${theme}` : "swe-pending";
  }
  if (slug || team.track_name?.trim()) return "other";
  return "none";
}

/** Readable track for a team, including the SWE theme, e.g. "SWE: FinTech & Market Intelligence". */
export function getTeamTrackLabel(team: AdminPortalTeamInfo): string {
  const key = resolveTrackSegmentKey(team);
  if (key === "other") return team.track_name?.trim() || team.track_preference?.trim() || "Other track";
  return getTrackSegment(key).label;
}

/** The SWE theme on its own, for exports. Empty for non-SWE teams. */
export function getTeamDevThemeLabel(team: AdminPortalTeamInfo): string {
  const key = resolveTrackSegmentKey(team);
  if (key === "swe-pending") return "Not chosen";
  if (key.startsWith("swe-")) return DEV_THEME_LABELS[key.slice(4) as DevTrackTheme];
  return "";
}

export function getPortalMembership(participant: TeamRosterParticipant): AdminPortalMembership | null {
  const membership = participant.portalTeam as AdminPortalMembership | null | undefined;
  if (!membership?.team?.id) return null;
  return membership;
}

// ── Teams ──

export interface AdminTeamMember<R extends TeamRosterParticipant> {
  participant: R;
  role: "leader" | "member";
}

export interface AdminTeam<R extends TeamRosterParticipant> {
  id: string;
  name: string;
  code: string;
  segment: TrackSegmentKey;
  trackLabel: string;
  /** SWE theme name, "Not chosen", or "" for non-SWE teams. */
  devThemeLabel: string;
  memberCount: number;
  maxMembers: number;
  isFull: boolean;
  /** Private ("Open to join requests" is off), full, or locked by the organisers. */
  isLocked: boolean;
  createdAt: string | null;
  pendingInvites: number | null;
  submission: AdminPortalSubmission | null;
  members: AdminTeamMember<R>[];
}

/** Groups the roster into teams; leaders first, then members by name. */
export function buildAdminTeams<R extends TeamRosterParticipant>(participants: R[]): AdminTeam<R>[] {
  const teams = new Map<string, AdminTeam<R>>();

  for (const participant of participants) {
    const membership = getPortalMembership(participant);
    if (!membership) continue;

    const info = membership.team;
    const teamId = String(info.id);
    let team = teams.get(teamId);
    if (!team) {
      const maxMembers = Number(info.max_members) || MAX_TEAM_SIZE;
      const memberCount = Number(info.member_count) || 0;
      team = {
        id: teamId,
        name: info.name,
        code: info.team_code,
        segment: resolveTrackSegmentKey(info),
        trackLabel: getTeamTrackLabel(info),
        devThemeLabel: getTeamDevThemeLabel(info),
        memberCount,
        maxMembers,
        isFull: memberCount >= maxMembers,
        isLocked: Boolean(info.is_locked) || info.is_recruiting === false,
        createdAt: info.created_at ?? null,
        pendingInvites: membership.pendingInvites,
        submission: membership.submission,
        members: [],
      };
      teams.set(teamId, team);
    }

    team.members.push({
      participant,
      role: membership.role === "leader" ? "leader" : "member",
    });
  }

  for (const team of teams.values()) {
    // member_count is the database counter; fall back to the roster if it was never set.
    if (team.memberCount < team.members.length) {
      team.memberCount = team.members.length;
      team.isFull = team.memberCount >= team.maxMembers;
    }
    if (team.isFull) team.isLocked = true;
    team.members.sort((a, b) => {
      if (a.role !== b.role) return a.role === "leader" ? -1 : 1;
      return a.participant.full_name.localeCompare(b.participant.full_name);
    });
  }

  return Array.from(teams.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/** Only Software Engineering teams submit on the portal; ML teams submit on Kaggle. */
export function submitsOnPortal(segment: TrackSegmentKey): boolean {
  return getTrackSegment(segment).group === "SWE";
}

export type TeamSizeFilter = "all" | "1" | "2" | "3" | "full";
export type TeamLockFilter = "all" | "locked" | "open";
export type TeamTrackFilter = "all" | "group:SWE" | TrackSegmentKey;

export function matchesTeamFilters(
  team: { memberCount: number; isFull: boolean; isLocked: boolean; segment: TrackSegmentKey },
  size: TeamSizeFilter,
  track: TeamTrackFilter,
  lock: TeamLockFilter = "all"
): boolean {
  if (lock !== "all" && team.isLocked !== (lock === "locked")) return false;
  if (size === "full" && !team.isFull) return false;
  if (size !== "all" && size !== "full" && (team.isFull || team.memberCount !== Number(size))) {
    return false;
  }
  if (track === "group:SWE") return getTrackSegment(team.segment).group === "SWE";
  return track === "all" || team.segment === track;
}

/** Segments that have at least one team, in the fixed segment order. */
export function getActiveSegments(teams: Array<{ segment: TrackSegmentKey }>): TrackSegment[] {
  const present = new Set(teams.map((team) => team.segment));
  return TRACK_SEGMENTS.filter((segment) => present.has(segment.key));
}

// ── Summary ──

export interface TeamSizeBucket {
  size: number;
  label: string;
  total: number;
  locked: number;
  bySegment: Record<TrackSegmentKey, number>;
}

export interface SegmentSummary {
  segment: TrackSegment;
  teams: number;
  participants: number;
  fullTeams: number;
  submissions: number;
}

export interface GroupSummary {
  group: TrackGroup;
  teams: number;
  participants: number;
  submissions: number;
}

export interface TeamSummary {
  totalTeams: number;
  participantsInTeams: number;
  participantsWithoutTeam: number;
  fullTeams: number;
  soloTeams: number;
  lockedTeams: number;
  /** SWE teams with a saved portal submission. */
  submissions: number;
  /** SWE teams, the only ones that submit on the portal. */
  portalSubmitters: number;
  sizeBuckets: TeamSizeBucket[];
  /** Only segments with teams, in the fixed order. */
  segments: SegmentSummary[];
  groups: Record<TrackGroup, GroupSummary>;
}

export function teamSizeName(size: number): string {
  if (size >= MAX_TEAM_SIZE) return "Full";
  return ["Solo", "Duo", "Trio"][size - 1];
}

export function teamSizeLabel(size: number): string {
  if (size >= MAX_TEAM_SIZE) return `${MAX_TEAM_SIZE} members (full)`;
  return `${size} member${size === 1 ? "" : "s"}`;
}

function emptyBySegment(): Record<TrackSegmentKey, number> {
  return Object.fromEntries(TRACK_SEGMENTS.map((segment) => [segment.key, 0])) as Record<
    TrackSegmentKey,
    number
  >;
}

export function summarizeTeams(
  teams: Array<AdminTeam<TeamRosterParticipant>>,
  totalParticipants: number
): TeamSummary {
  const sizeBuckets: TeamSizeBucket[] = Array.from({ length: MAX_TEAM_SIZE }, (_, index) => ({
    size: index + 1,
    label: teamSizeLabel(index + 1),
    total: 0,
    locked: 0,
    bySegment: emptyBySegment(),
  }));

  const segments = new Map<TrackSegmentKey, SegmentSummary>(
    TRACK_SEGMENTS.map((segment) => [
      segment.key,
      { segment, teams: 0, participants: 0, fullTeams: 0, submissions: 0 },
    ])
  );
  const groups = Object.fromEntries(
    (["ML", "SWE", "Other", "None"] as const).map((group) => [
      group,
      { group, teams: 0, participants: 0, submissions: 0 },
    ])
  ) as Record<TrackGroup, GroupSummary>;

  let participantsInTeams = 0;
  let rosterMembers = 0;
  let fullTeams = 0;
  let soloTeams = 0;
  let lockedTeams = 0;
  let submissions = 0;
  let portalSubmitters = 0;

  for (const team of teams) {
    const onPortal = submitsOnPortal(team.segment);
    const submitted = onPortal && Boolean(team.submission);
    const size = Math.min(Math.max(team.memberCount, 1), MAX_TEAM_SIZE);
    const bucket = sizeBuckets[size - 1];
    bucket.total += 1;
    if (team.isLocked) bucket.locked += 1;
    bucket.bySegment[team.segment] += 1;

    const segment = segments.get(team.segment)!;
    segment.teams += 1;
    segment.participants += team.memberCount;
    if (team.isFull) segment.fullTeams += 1;
    if (submitted) segment.submissions += 1;

    const group = groups[segment.segment.group];
    group.teams += 1;
    group.participants += team.memberCount;
    if (submitted) group.submissions += 1;

    participantsInTeams += team.memberCount;
    rosterMembers += team.members.length;
    if (team.isFull) fullTeams += 1;
    if (team.memberCount <= 1) soloTeams += 1;
    if (team.isLocked) lockedTeams += 1;
    if (submitted) submissions += 1;
    if (onPortal) portalSubmitters += 1;
  }

  return {
    totalTeams: teams.length,
    participantsInTeams,
    participantsWithoutTeam: Math.max(totalParticipants - rosterMembers, 0),
    fullTeams,
    soloTeams,
    lockedTeams,
    submissions,
    portalSubmitters,
    sizeBuckets,
    segments: Array.from(segments.values()).filter((segment) => segment.teams > 0),
    groups,
  };
}
