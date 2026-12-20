import { describe, expect, it } from "vitest";
import {
  biggestDrop,
  buildCohortTree,
  buildFlowRows,
  buildJourney,
  findCohortPath,
  normalizeBranch,
  normalizeDegree,
  normalizeYear,
  summarizeComposition,
} from "@/app/lib/admin-cohorts";

interface Team {
  id: string;
  members: number;
  slug?: string | null;
}

function person(
  id: number,
  extra: Partial<{ university: string; country: string; state: string; year: string; ieee: boolean }>,
  team?: Team
) {
  return {
    id,
    full_name: `P${id}`,
    university: extra.university ?? "Nirma University",
    country: extra.country ?? "India",
    state: extra.state ?? "Gujarat",
    city: "Ahmedabad",
    year_of_study: extra.year ?? "Third Year",
    degree: "B.Tech",
    branch: "Computer Engineering",
    is_ieee_member: extra.ieee ?? false,
    portalTeam: team
      ? {
          role: "member",
          pendingInvites: 0,
          submission: null,
          team: {
            id: team.id,
            name: `Team ${team.id}`,
            team_code: `TM-${team.id}`,
            track_slug: team.slug ?? null,
            track_preference: null,
            dev_theme: null,
            member_count: team.members,
            max_members: 4,
            is_locked: false,
          },
        }
      : null,
  };
}

const full = { id: "a", members: 4, slug: "ml" };
const pair = { id: "b", members: 2, slug: null };
const roster = [
  person(1, { ieee: true }, full),
  person(2, { university: "LDRP Institute" }, full),
  person(3, {}, full),
  person(4, {}, full),
  person(5, { country: "United States", state: "California" }, pair),
  person(6, { university: "nirma university" }, pair),
  person(7, { year: "First Year" }),
  person(8, { year: "M.Tech" }),
];

describe("admin cohort helpers", () => {
  it("normalises years, branches and degrees", () => {
    expect(normalizeYear("Fourth Year")).toBe("4th year");
    expect(normalizeYear("2nd")).toBe("2nd year");
    expect(normalizeYear("Postgraduate")).toBe("Postgrad");
    expect(normalizeBranch("Mechanical Engineering")).toBe("Core engineering");
    expect(normalizeBranch("Aiml")).toBe("AI & Data Science");
    expect(normalizeBranch("Computer Science")).toBe("Computer Science");
    expect(normalizeBranch("Electronics and Communication")).toBe("Electronics & Electrical");
    expect(normalizeBranch("")).toBe("Not given");
    expect(normalizeDegree("B.E.")).toBe("B.Tech / B.E.");
    expect(normalizeDegree("Diploma")).toBe("Diploma");
  });

  it("builds a journey whose counts only shrink", () => {
    const steps = buildJourney(roster);
    expect(steps.map((s) => s.people)).toEqual([8, 6, 4, 4, 0]);
    expect(biggestDrop(steps)).toMatchObject({ lost: 4, to: { key: "submitted" } });
  });

  it("summarises team composition", () => {
    const summary = summarizeComposition(roster);
    expect(summary.totalTeams).toBe(2);
    expect(summary.mixedCollegeTeams).toBe(1);
    expect(summary.teamsWithIeeeMember).toBe(1);
    expect(summary.internationalPeople).toBe(1);
    expect(summary.countries).toBe(2);
    expect(summary.averageTeamSize).toBe(3);
  });

  it("maps people onto year, team stage and track", () => {
    const rows = buildFlowRows(roster);
    expect(rows[0]).toEqual({ year: "3rd year", stage: "Full team", segment: "ml" });
    expect(rows[4]).toEqual({ year: "3rd year", stage: "Team of 2-3", segment: "none" });
    expect(rows[6]).toEqual({ year: "1st year", stage: "No team", segment: null });
  });

  it("builds a drill-down tree that merges spellings", () => {
    const tree = buildCohortTree(roster, "college");
    expect(tree.people).toBe(8);
    const nirma = tree.children[0];
    expect(nirma).toMatchObject({ name: "Nirma University", people: 7, inTeam: 5 });
    const location = buildCohortTree(roster, "location");
    const trail = findCohortPath(location, ["India", "Gujarat", "Nowhere"]);
    expect(trail.map((n) => n.name)).toEqual(["All participants", "India", "Gujarat"]);
  });
});
