import type { LeaderboardEntry, TeamStanding } from "./leaderboard-view";
import { normalizeCity, resolveCountry, resolveIndianState } from "./regions";

/** One team on Kaggle's own leaderboard. */
export interface KaggleRow {
  rank: number;
  score: number;
  entries: number;
  lastEntryAt: string | null;
  /** Kaggle usernames of everyone in the Kaggle team, lowercased. */
  usernames: string[];
}

/** One HackIEEE team that is on the ML track right now. */
export interface RosterTeam {
  id: string;
  name: string;
  university: string;
  members: {
    isLeader: boolean;
    country: string | null;
    state: string | null;
    city: string | null;
    /** Lowercased, and set only when the member proved the account is theirs. */
    verifiedKaggle: string | null;
  }[];
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell || row.length > 0) rows.push([...row, cell]);
  return rows;
}

/** Kaggle writes "2026-12-21 21:59:43" in UTC without saying so. */
function toIso(value: string | undefined): string | null {
  const date = new Date(`${(value ?? "").trim().replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function parseLeaderboardCsv(csv: string): KaggleRow[] {
  const [header = [], ...lines] = parseCsv(csv);
  const column = (name: string) => {
    const index = header.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase());
    if (index < 0) throw new Error(`Kaggle leaderboard has no ${name} column`);
    return index;
  };
  const rank = column("Rank");
  const score = column("Score");
  const entries = column("SubmissionCount");
  const last = column("LastSubmissionDate");
  const users = column("TeamMemberUserNames");

  return lines
    .filter((line) => line.length === header.length && line[score].trim() !== "")
    .map((line) => ({
      rank: Number(line[rank]),
      score: Number(line[score]),
      entries: Number(line[entries]) || 0,
      lastEntryAt: toIso(line[last]),
      usernames: line[users]
        .split(",")
        .map((name) => name.trim().toLowerCase())
        .filter(Boolean),
    }))
    .filter((row) => Number.isFinite(row.rank) && Number.isFinite(row.score))
    .sort((a, b) => a.rank - b.rank);
}

/** The most common value; a tie goes to the leader's own value when it is among the tied ones. */
function majority(values: (string | null)[], leaderValue: string | null): string | null {
  const counts = new Map<string, number>();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  const most = Math.max(0, ...counts.values());
  const tied = [...counts].filter(([, count]) => count === most).map(([value]) => value);
  return leaderValue && tied.includes(leaderValue) ? leaderValue : (tied[0] ?? null);
}

function teamRegion(team: RosterTeam) {
  const members = team.members.map((m) => ({ ...m, resolved: resolveCountry(m.country) }));
  const leader = members.find((m) => m.isLeader);
  const code = majority(
    members.map((m) => m.resolved?.code ?? null),
    leader?.resolved?.code ?? null
  );
  const country = members.find((m) => m.resolved?.code === code)?.resolved ?? null;
  const locals = country ? members.filter((m) => m.resolved?.code === country.code) : [];
  const localLeader = locals.find((m) => m.isLeader);
  const state =
    code === "IN"
      ? majority(
          locals.map((m) => resolveIndianState(m.state)),
          resolveIndianState(localLeader?.state)
        )
      : null;
  // The city is picked inside the chosen state, so the two never contradict each other.
  const neighbours = state ? locals.filter((m) => resolveIndianState(m.state) === state) : locals;
  return {
    countryCode: country?.code ?? null,
    country: country?.name ?? null,
    continent: country?.continent ?? null,
    state,
    city: majority(
      neighbours.map((m) => normalizeCity(m.city)),
      normalizeCity(neighbours.find((m) => m.isLeader)?.city)
    ),
  };
}

/**
 * Keeps only the Kaggle rows that belong to HackIEEE and ranks them again from 1.
 *
 * A row counts for a team when every account in that Kaggle team is a verified
 * member of the same HackIEEE team. Outsiders, teams that left the ML track and
 * Kaggle teams mixed with other people never appear. A HackIEEE team with
 * several Kaggle rows is listed once, with its best one.
 */
export function buildLeaderboard(
  rows: KaggleRow[],
  roster: RosterTeam[]
): { entries: LeaderboardEntry[]; standings: Map<string, TeamStanding> } {
  const teamByUsername = new Map<string, RosterTeam>();
  const leaderKaggleByTeam = new Map<string, string>();
  const standings = new Map<string, TeamStanding>();
  for (const team of roster) {
    const verified = team.members.flatMap((m) => m.verifiedKaggle ?? []);
    for (const username of verified) teamByUsername.set(username, team);
    const leaderKaggle = team.members.find((m) => m.isLeader)?.verifiedKaggle ?? null;
    if (leaderKaggle) leaderKaggleByTeam.set(team.id, leaderKaggle);
    standings.set(team.id, { kind: verified.length > 0 ? "no-entry" : "unverified" });
  }

  // First pass: pick the winning Kaggle row per team.
  // If a team has multiple eligible rows (conflict between leader and member),
  // prefer the row containing the team leader's verified Kaggle ID.
  const chosenRowByTeam = new Map<string, { row: KaggleRow; hasLeader: boolean }>();
  const mixedStandings = new Map<string, TeamStanding>();

  for (const row of rows) {
    const owners = new Set(row.usernames.flatMap((name) => teamByUsername.get(name) ?? []));
    const [team] = owners;
    if (!team) continue;

    if (!row.usernames.every((name) => teamByUsername.get(name) === team)) {
      for (const owner of owners) {
        if (!mixedStandings.has(owner.id)) {
          mixedStandings.set(owner.id, {
            kind: "mixed",
            unknownUsernames: row.usernames.filter((name) => teamByUsername.get(name) !== owner),
          });
        }
      }
      continue;
    }

    const leaderKaggle = leaderKaggleByTeam.get(team.id);
    const hasLeader = Boolean(leaderKaggle && row.usernames.includes(leaderKaggle));
    const current = chosenRowByTeam.get(team.id);
    if (!current || (hasLeader && !current.hasLeader)) {
      chosenRowByTeam.set(team.id, { row, hasLeader });
    }
  }

  for (const [teamId, mixed] of mixedStandings) {
    if (!chosenRowByTeam.has(teamId)) standings.set(teamId, mixed);
  }

  // Sort winning rows by original Kaggle rank so final ranks stay ordered best-first.
  const winners = [...chosenRowByTeam.entries()].sort(([, a], [, b]) => a.row.rank - b.row.rank);
  const rosterById = new Map(roster.map((t) => [t.id, t]));
  const entries: LeaderboardEntry[] = [];

  for (const [teamId, { row }] of winners) {
    const team = rosterById.get(teamId)!;
    const rank = entries.length + 1;
    standings.set(team.id, { kind: "ranked", rank });
    entries.push({
      rank,
      teamId: team.id,
      name: team.name,
      university: team.university,
      memberCount: team.members.length,
      ...teamRegion(team),
      score: row.score,
      entries: row.entries,
      lastEntryAt: row.lastEntryAt,
    });
  }
  return { entries, standings };
}
