import { describe, expect, it } from "vitest";
import { buildAdminTeams, summarizeTeams } from "@/app/lib/admin-teams";
import {
  failingLinks,
  getPortalSubmitterTeams,
  getSubmissionStatus,
  getTeamLeader,
  summarizeSubmissions,
} from "@/app/lib/admin-submissions";

const ok = { ok: true, status: 200, message: "OK", latencyMs: 10, checkedAt: "2026-12-20T00:00:00Z" };
const bad = { ...ok, ok: false, status: 404, message: "Not found" };

function person(id: number, teamId: string, opts: { slug?: string; theme?: string | null; role?: string; submission?: object | null }) {
  return {
    id,
    full_name: `P${id}`,
    portalTeam: {
      role: opts.role ?? "member",
      pendingInvites: 0,
      submission: (opts.submission ?? null) as never,
      team: {
        id: teamId,
        name: `Team ${teamId}`,
        team_code: `TM-${teamId}`,
        track_slug: opts.slug ?? null,
        track_preference: null,
        dev_theme: (opts.theme ?? null) as never,
        member_count: 2,
        max_members: 4,
      },
    },
  };
}

const submitted = { project_title: "Ward Watch", updated_at: "2026-12-21T10:00:00Z", ping_results: { github: ok, youtube: ok } };
const broken = { project_title: "Carbon Ledger", updated_at: "2026-12-21T11:00:00Z", ping_results: { github: ok, youtube: bad } };

const roster = [
  person(1, "a", { slug: "swe", theme: "healthcare", role: "leader", submission: submitted }),
  person(2, "a", { slug: "swe", theme: "healthcare", submission: submitted }),
  person(3, "b", { slug: "swe", theme: "sustainability", role: "leader", submission: broken }),
  person(4, "c", { slug: "swe", theme: "fintech", role: "leader" }),
  person(5, "d", { slug: "swe", role: "leader" }),
  person(6, "e", { slug: "ml", role: "leader", submission: submitted }),
];
const teams = buildAdminTeams(roster);

describe("admin submissions", () => {
  it("counts only SWE teams as portal submitters", () => {
    const summary = summarizeSubmissions(teams);
    expect(summary).toMatchObject({ sweTeams: 4, submitted: 2, linkIssues: 1, notSubmitted: 1, needsTheme: 1, mlTeams: 1 });
    expect(summary.byTheme.map((t) => [t.segment.key, t.teams, t.submitted])).toEqual([
      ["swe-healthcare", 1, 1],
      ["swe-sustainability", 1, 1],
      ["swe-fintech", 1, 0],
      ["swe-pending", 1, 0],
    ]);
    const teamSummary = summarizeTeams(teams, roster.length);
    expect(teamSummary.submissions).toBe(2);
    expect(teamSummary.portalSubmitters).toBe(4);
  });

  it("orders the call list with teams that need action first, and leaves ML out", () => {
    const list = getPortalSubmitterTeams(teams);
    expect(list.map((t) => [t.id, getSubmissionStatus(t)])).toEqual([
      ["d", "needs-theme"],
      ["c", "not-submitted"],
      ["b", "link-issue"],
      ["a", "submitted"],
    ]);
    expect(getTeamLeader(list[3])?.full_name).toBe("P1");
    expect(failingLinks(list[2].submission)).toEqual(["YouTube"]);
  });
});
