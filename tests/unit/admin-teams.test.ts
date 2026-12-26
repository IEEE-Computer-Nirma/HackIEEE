import { describe, expect, it } from "vitest";
import {
  buildAdminTeams,
  getActiveSegments,
  getTeamDevThemeLabel,
  getTeamTrackLabel,
  matchesTeamFilters,
  resolveTrackSegmentKey,
  summarizeTeams,
  type TeamLockFilter,
  type TeamSizeFilter,
  type TeamTrackFilter,
} from "@/app/lib/admin-teams";

interface TeamFixture {
  id: string;
  members: number;
  slug?: string | null;
  preference?: string | null;
  theme?: "healthcare" | "sustainability" | "fintech" | null;
  role?: string;
  locked?: boolean;
  open?: boolean;
}

function participant(id: number, name: string, team?: TeamFixture) {
  return {
    id,
    full_name: name,
    portalTeam: team
      ? {
          role: team.role ?? "member",
          pendingInvites: 0,
          submission: null,
          team: {
            id: team.id,
            name: `Team ${team.id}`,
            team_code: `HX-${team.id}`,
            track_slug: team.slug ?? null,
            track_preference: team.preference ?? null,
            dev_theme: team.theme ?? null,
            member_count: team.members,
            max_members: 4,
            is_locked: team.locked ?? false,
            is_recruiting: team.open ?? true,
          },
        }
      : null,
  };
}

const roster = [
  participant(1, "Asha", { id: "a", members: 4, slug: "ml", role: "leader", locked: true }),
  participant(2, "Bhavin", { id: "a", members: 4, slug: "ml" }),
  participant(3, "Chirag", { id: "a", members: 4, slug: "ml" }),
  participant(4, "Deep", { id: "a", members: 4, slug: "ml" }),
  participant(5, "Esha", { id: "b", members: 2, slug: "swe", theme: "fintech", role: "leader" }),
  participant(6, "Farhan", { id: "b", members: 2, slug: "swe", theme: "fintech" }),
  participant(7, "Gauri", { id: "c", members: 1, role: "leader", open: false }),
  participant(8, "Hiren", { id: "d", members: 1, preference: "SWE/healthcare", role: "leader" }),
  participant(9, "Isha", { id: "e", members: 1, slug: "swe", role: "leader" }),
  participant(10, "Jay"),
  participant(11, "Kavya"),
];

describe("admin team analytics", () => {
  it("groups participants into teams with the leader first", () => {
    const teams = buildAdminTeams(roster);
    expect(teams.map((t) => t.id)).toEqual(["a", "b", "c", "d", "e"]);
    expect(teams[0].members.map((m) => m.participant.full_name)).toEqual([
      "Asha",
      "Bhavin",
      "Chirag",
      "Deep",
    ]);
    expect(teams[0].members[0].role).toBe("leader");
    expect(teams[0].isFull).toBe(true);
    expect(teams[2].trackLabel).toBe("No track yet");
  });

  it("resolves the SWE theme from dev_theme or the stored preference", () => {
    const base = { id: "x", name: "X", team_code: "X", member_count: 1, max_members: 4 };
    expect(resolveTrackSegmentKey({ ...base, track_slug: "swe", dev_theme: "sustainability" })).toBe(
      "swe-sustainability"
    );
    expect(resolveTrackSegmentKey({ ...base, track_preference: "SWE/fintech" })).toBe("swe-fintech");
    expect(resolveTrackSegmentKey({ ...base, track_preference: "SWE" })).toBe("swe-pending");
    expect(resolveTrackSegmentKey({ ...base, track_preference: "ML" })).toBe("ml");
    expect(resolveTrackSegmentKey({ ...base, track_name: "Hardware" })).toBe("other");
    expect(resolveTrackSegmentKey(base)).toBe("none");

    const fintech = { ...base, track_preference: "SWE/fintech" };
    expect(getTeamTrackLabel(fintech)).toBe("SWE: FinTech & Market Intelligence");
    expect(getTeamDevThemeLabel(fintech)).toBe("FinTech & Market Intelligence");
    expect(getTeamDevThemeLabel({ ...base, track_preference: "SWE" })).toBe("Not chosen");
    expect(getTeamDevThemeLabel({ ...base, track_preference: "ML" })).toBe("");
  });

  it("counts teams by size, segment and group, and participants without a team", () => {
    const teams = buildAdminTeams(roster);
    const summary = summarizeTeams(teams, roster.length);

    expect(summary.totalTeams).toBe(5);
    expect(summary.participantsInTeams).toBe(9);
    expect(summary.participantsWithoutTeam).toBe(2);
    expect(summary.fullTeams).toBe(1);
    expect(summary.soloTeams).toBe(3);
    expect(summary.lockedTeams).toBe(2);
    expect(summary.sizeBuckets.map((b) => b.total)).toEqual([3, 1, 0, 1]);
    expect(summary.sizeBuckets.map((b) => b.locked)).toEqual([1, 0, 0, 1]);
    expect(summary.sizeBuckets[3].bySegment.ml).toBe(1);
    expect(summary.sizeBuckets[1].bySegment["swe-fintech"]).toBe(1);
    expect(summary.segments.map((s) => [s.segment.key, s.teams, s.participants])).toEqual([
      ["ml", 1, 4],
      ["swe-healthcare", 1, 1],
      ["swe-fintech", 1, 2],
      ["swe-pending", 1, 1],
      ["none", 1, 1],
    ]);
    expect(summary.groups.SWE).toMatchObject({ teams: 3, participants: 4 });
    expect(summary.groups.ML).toMatchObject({ teams: 1, participants: 4 });
  });

  it("filters teams by size and by SWE group or segment", () => {
    const teams = buildAdminTeams(roster);
    const ids = (size: TeamSizeFilter, track: TeamTrackFilter) =>
      teams.filter((team) => matchesTeamFilters(team, size, track)).map((team) => team.id);

    expect(ids("full", "all")).toEqual(["a"]);
    expect(ids("1", "all")).toEqual(["c", "d", "e"]);
    expect(ids("all", "group:SWE")).toEqual(["b", "d", "e"]);
    expect(ids("1", "swe-pending")).toEqual(["e"]);
    expect(ids("all", "none")).toEqual(["c"]);
  });

  it("counts private and full teams as locked, and public teams as not locked", () => {
    const teams = buildAdminTeams([
      participant(1, "A", { id: "private", members: 2, open: false }),
      participant(2, "B", { id: "public", members: 2 }),
      participant(3, "C", { id: "full", members: 4 }),
    ]);
    const ids = (lock: TeamLockFilter) => teams.filter((t) => matchesTeamFilters(t, "all", "all", lock)).map((t) => t.id);
    expect(ids("locked").sort()).toEqual(["full", "private"]);
    expect(ids("open")).toEqual(["public"]);
  });

  it("lists active segments in the fixed order", () => {
    expect(getActiveSegments(buildAdminTeams(roster)).map((s) => s.key)).toEqual([
      "ml",
      "swe-healthcare",
      "swe-fintech",
      "swe-pending",
      "none",
    ]);
  });
});
