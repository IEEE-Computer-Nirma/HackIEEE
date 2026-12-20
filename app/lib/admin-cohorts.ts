import {
  MAX_TEAM_SIZE,
  buildAdminTeams,
  getPortalMembership,
  resolveTrackSegmentKey,
  type TeamRosterParticipant,
  type TrackSegmentKey,
} from "./admin-teams";

/** Registration fields the cohort views read. */
export interface CohortParticipant extends TeamRosterParticipant {
  university?: string | null;
  branch?: string | null;
  degree?: string | null;
  year_of_study?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  is_ieee_member?: boolean;
}

// ── Normalisers ──────────────────────────────────────────────────────────

export const YEAR_GROUPS = ["1st year", "2nd year", "3rd year", "4th year", "Postgrad", "Other"] as const;
export type YearGroup = (typeof YEAR_GROUPS)[number];

export function normalizeYear(value: string | null | undefined): YearGroup {
  const v = (value || "").toLowerCase();
  if (/post|master|m\.?tech|m\.?sc|mca|ph\.?d/.test(v)) return "Postgrad";
  if (/\b1(st)?\b|first/.test(v)) return "1st year";
  if (/\b2(nd)?\b|second/.test(v)) return "2nd year";
  if (/\b3(rd)?\b|third/.test(v)) return "3rd year";
  if (/\b4(th)?\b|fourth|final/.test(v)) return "4th year";
  return "Other";
}

/** Groups free-text branches. Matches whole words so "Mechanical" never reads as "EC". */
export function normalizeBranch(value: string | null | undefined): string {
  const v = ` ${(value || "").toLowerCase().replace(/[^a-z&]+/g, " ")} `;
  const has = (...words: string[]) => words.some((w) => v.includes(` ${w} `));
  if (has("artificial", "aiml", "ai", "ml", "data", "aids", "machine")) return "AI & Data Science";
  if (has("computer", "cse", "cs", "comp", "software")) return "Computer Science";
  if (has("information", "it", "ict")) return "Information Technology";
  if (has("electronics", "electronic", "electrical", "ece", "ec", "eee", "ee", "instrumentation", "communication"))
    return "Electronics & Electrical";
  if (has("mechanical", "civil", "chemical", "production", "automobile", "aeronautical", "industrial", "biotech", "bio"))
    return "Core engineering";
  if (!v.trim()) return "Not given";
  return "Other";
}

export function normalizeDegree(value: string | null | undefined): string {
  const v = (value || "").toLowerCase().replace(/\s+/g, "");
  if (/b\.?tech|^b\.?e\.?$|bachelorofengineering|bachelorofteh/.test(v)) return "B.Tech / B.E.";
  if (/m\.?tech|^m\.?e\.?$/.test(v)) return "M.Tech / M.E.";
  if (/bca|mca/.test(v)) return "BCA / MCA";
  if (/b\.?sc|m\.?sc/.test(v)) return "B.Sc / M.Sc";
  if (/diploma/.test(v)) return "Diploma";
  if (!v) return "Not given";
  return "Other";
}

function clean(value: string | null | undefined, fallback: string) {
  const v = (value || "").trim().replace(/\s+/g, " ");
  return v || fallback;
}

// ── Journey (nested funnel) ─────────────────────────────────────────────

export interface JourneyStep {
  key: "registered" | "in-team" | "track" | "full" | "submitted";
  label: string;
  people: number;
}

/**
 * People who reach each step. Every step keeps only those who passed all
 * earlier steps, so the counts always shrink from left to right.
 */
export function buildJourney<R extends CohortParticipant>(participants: R[]): JourneyStep[] {
  const teams = buildAdminTeams(participants);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  let inTeam = 0;
  let track = 0;
  let full = 0;
  let submitted = 0;

  for (const p of participants) {
    const membership = getPortalMembership(p);
    if (!membership) continue;
    inTeam++;
    const team = teamById.get(membership.team.id);
    if (!team || team.segment === "none") continue;
    track++;
    if (!team.isFull) continue;
    full++;
    if (team.submission) submitted++;
  }

  return [
    { key: "registered", label: "Registered", people: participants.length },
    { key: "in-team", label: "Joined a team", people: inTeam },
    { key: "track", label: "Team picked a track", people: track },
    { key: "full", label: "Team is full", people: full },
    { key: "submitted", label: "Project submitted", people: submitted },
  ];
}

/** The step with the largest drop from the one before it, or null when nothing drops. */
export function biggestDrop(steps: JourneyStep[]): { from: JourneyStep; to: JourneyStep; lost: number } | null {
  let best: { from: JourneyStep; to: JourneyStep; lost: number } | null = null;
  for (let i = 1; i < steps.length; i++) {
    const lost = steps[i - 1].people - steps[i].people;
    if (lost > 0 && (!best || lost > best.lost)) best = { from: steps[i - 1], to: steps[i], lost };
  }
  return best;
}

// ── Team composition ────────────────────────────────────────────────────

export interface CompositionSummary {
  teamsWithTeammates: number;
  mixedCollegeTeams: number;
  teamsWithIeeeMember: number;
  totalTeams: number;
  averageTeamSize: number;
  internationalPeople: number;
  countries: number;
}

const HOME_COUNTRY = "india";

export function summarizeComposition<R extends CohortParticipant>(participants: R[]): CompositionSummary {
  const teams = buildAdminTeams(participants);
  let teamsWithTeammates = 0;
  let mixedCollegeTeams = 0;
  let teamsWithIeeeMember = 0;
  let memberTotal = 0;

  for (const team of teams) {
    memberTotal += team.members.length;
    if (team.members.some((m) => m.participant.is_ieee_member)) teamsWithIeeeMember++;
    if (team.members.length < 2) continue;
    teamsWithTeammates++;
    const colleges = new Set(
      team.members.map((m) => clean(m.participant.university, "").toLowerCase()).filter(Boolean)
    );
    if (colleges.size > 1) mixedCollegeTeams++;
  }

  const countries = new Set<string>();
  let internationalPeople = 0;
  for (const p of participants) {
    const country = clean(p.country, "").toLowerCase();
    if (!country) continue;
    countries.add(country);
    if (country !== HOME_COUNTRY) internationalPeople++;
  }

  return {
    teamsWithTeammates,
    mixedCollegeTeams,
    teamsWithIeeeMember,
    totalTeams: teams.length,
    averageTeamSize: teams.length ? memberTotal / teams.length : 0,
    internationalPeople,
    countries: countries.size,
  };
}

// ── Flow (year of study → team stage → track) ───────────────────────────

export const TEAM_STAGES = ["No team", "Solo team", "Team of 2-3", "Full team"] as const;
export type TeamStage = (typeof TEAM_STAGES)[number];

export function getTeamStage(memberCount: number | null, maxMembers: number): TeamStage {
  if (memberCount === null) return "No team";
  if (memberCount <= 1) return "Solo team";
  if (memberCount >= maxMembers) return "Full team";
  return "Team of 2-3";
}

export interface FlowRow {
  year: YearGroup;
  stage: TeamStage;
  segment: TrackSegmentKey | null;
}

export function buildFlowRows<R extends CohortParticipant>(participants: R[]): FlowRow[] {
  return participants.map((p) => {
    const membership = getPortalMembership(p);
    const year = normalizeYear(p.year_of_study);
    if (!membership) return { year, stage: "No team", segment: null };
    const { team } = membership;
    return {
      year,
      stage: getTeamStage(Number(team.member_count) || 1, Number(team.max_members) || MAX_TEAM_SIZE),
      segment: resolveTrackSegmentKey(team),
    };
  });
}

// ── Drill-down tree ─────────────────────────────────────────────────────

export type ExplorerMode = "location" | "college" | "academics";

export const EXPLORER_MODES: ReadonlyArray<{ value: ExplorerMode; label: string; levels: string[] }> = [
  { value: "location", label: "Location", levels: ["Country", "State", "City"] },
  { value: "college", label: "College", levels: ["College", "Branch"] },
  { value: "academics", label: "Academics", levels: ["Degree", "Year"] },
];

const MODE_KEYS: Record<ExplorerMode, Array<(p: CohortParticipant) => string>> = {
  location: [
    (p) => clean(p.country, "Country not given"),
    (p) => clean(p.state, "State not given"),
    (p) => clean(p.city, "City not given"),
  ],
  college: [(p) => clean(p.university, "College not given"), (p) => normalizeBranch(p.branch)],
  academics: [(p) => normalizeDegree(p.degree), (p) => normalizeYear(p.year_of_study)],
};

export interface CohortNode {
  name: string;
  people: number;
  inTeam: number;
  children: CohortNode[];
}

/**
 * Builds a people-count tree for one explorer mode. Names are matched case
 * insensitively, so "Banasthali vidyapeeth" and "Banasthali Vidyapeeth" merge;
 * the most common spelling is shown.
 */
export function buildCohortTree<R extends CohortParticipant>(participants: R[], mode: ExplorerMode): CohortNode {
  type Draft = { spellings: Map<string, number>; people: number; inTeam: number; children: Map<string, Draft> };
  const draft = (): Draft => ({ spellings: new Map(), people: 0, inTeam: 0, children: new Map() });
  const root = draft();
  const keys = MODE_KEYS[mode];

  for (const p of participants) {
    const inTeam = getPortalMembership(p) ? 1 : 0;
    root.people++;
    root.inTeam += inTeam;
    let node = root;
    for (const keyOf of keys) {
      const name = keyOf(p);
      const id = name.toLowerCase();
      let child = node.children.get(id);
      if (!child) {
        child = draft();
        node.children.set(id, child);
      }
      child.spellings.set(name, (child.spellings.get(name) || 0) + 1);
      child.people++;
      child.inTeam += inTeam;
      node = child;
    }
  }

  const finish = (d: Draft, name: string): CohortNode => ({
    name,
    people: d.people,
    inTeam: d.inTeam,
    children: Array.from(d.children.values())
      .map((c) => finish(c, [...c.spellings].sort((a, b) => b[1] - a[1])[0][0]))
      .sort((a, b) => b.people - a.people || a.name.localeCompare(b.name)),
  });

  return finish(root, "All participants");
}

/** Follows a path of names from the root; stops at the deepest node that still exists. */
export function findCohortPath(root: CohortNode, path: string[]): CohortNode[] {
  const trail = [root];
  for (const name of path) {
    const next = trail[trail.length - 1].children.find((c) => c.name === name);
    if (!next) break;
    trail.push(next);
  }
  return trail;
}
