/**
 * Organizer view of project submissions. Only Software Engineering teams
 * submit on the portal; ML teams submit on Kaggle and are counted, not listed.
 */

import {
  TRACK_SEGMENTS,
  submitsOnPortal,
  type AdminPortalSubmission,
  type AdminTeam,
  type TeamRosterParticipant,
  type TrackSegment,
} from "./admin-teams";

export type SubmissionStatus = "submitted" | "link-issue" | "not-submitted" | "needs-theme";

export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  submitted: "Submitted",
  "link-issue": "Link issue",
  "not-submitted": "Not submitted",
  "needs-theme": "Needs a theme",
};

/** Required links (GitHub, YouTube) and the optional demo that failed their last check. */
export function failingLinks(submission: AdminPortalSubmission | null): string[] {
  const ping = submission?.ping_results;
  if (!ping) return [];
  const failing: string[] = [];
  if (ping.github && !ping.github.ok) failing.push("GitHub");
  if (ping.youtube && !ping.youtube.ok) failing.push("YouTube");
  if (submission?.live_demo_url && ping.liveDemo && !ping.liveDemo.ok) failing.push("Live demo");
  return failing;
}

export function getSubmissionStatus(team: Pick<AdminTeam<TeamRosterParticipant>, "segment" | "submission">): SubmissionStatus {
  if (!team.submission) return team.segment === "swe-pending" ? "needs-theme" : "not-submitted";
  return failingLinks(team.submission).length ? "link-issue" : "submitted";
}

export function getTeamLeader<R extends TeamRosterParticipant>(team: AdminTeam<R>): R | null {
  return (team.members.find((m) => m.role === "leader") ?? team.members[0])?.participant ?? null;
}

/** SWE teams in a stable order: those that need a call first, then by name. */
export function getPortalSubmitterTeams<R extends TeamRosterParticipant>(teams: AdminTeam<R>[]): AdminTeam<R>[] {
  const rank: Record<SubmissionStatus, number> = { "needs-theme": 0, "not-submitted": 1, "link-issue": 2, submitted: 3 };
  return teams
    .filter((team) => submitsOnPortal(team.segment))
    .sort((a, b) => rank[getSubmissionStatus(a)] - rank[getSubmissionStatus(b)] || a.name.localeCompare(b.name));
}

export interface ThemeProgress {
  segment: TrackSegment;
  teams: number;
  submitted: number;
}

export interface SubmissionSummary {
  sweTeams: number;
  submitted: number;
  linkIssues: number;
  notSubmitted: number;
  needsTheme: number;
  mlTeams: number;
  byTheme: ThemeProgress[];
}

export function summarizeSubmissions(teams: Array<AdminTeam<TeamRosterParticipant>>): SubmissionSummary {
  const byTheme = new Map(
    TRACK_SEGMENTS.filter((s) => s.group === "SWE").map((segment) => [segment.key, { segment, teams: 0, submitted: 0 }])
  );
  const summary: SubmissionSummary = {
    sweTeams: 0,
    submitted: 0,
    linkIssues: 0,
    notSubmitted: 0,
    needsTheme: 0,
    mlTeams: 0,
    byTheme: [],
  };

  for (const team of teams) {
    if (team.segment === "ml") summary.mlTeams++;
    if (!submitsOnPortal(team.segment)) continue;
    summary.sweTeams++;
    const theme = byTheme.get(team.segment)!;
    theme.teams++;
    const status = getSubmissionStatus(team);
    if (status === "submitted" || status === "link-issue") {
      summary.submitted++;
      theme.submitted++;
    }
    if (status === "link-issue") summary.linkIssues++;
    if (status === "not-submitted") summary.notSubmitted++;
    if (status === "needs-theme") summary.needsTheme++;
  }

  // The three themes always show, even at zero; "theme not chosen" only when present.
  summary.byTheme = Array.from(byTheme.values()).filter((t) => t.segment.key !== "swe-pending" || t.teams > 0);
  return summary;
}
