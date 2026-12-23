/** Shapes and pure helpers shared by the leaderboard API and its page. */

/**
 * The organizers chose to hide the ML leaderboard for now (23 Dec 2026). Everything behind
 * it is kept on purpose: set this to true and the menu item, page and links come back.
 */
export const SHOW_ML_LEADERBOARD: boolean = false;

export interface LeaderboardEntry {
  /** Position among HackIEEE ML teams, not the raw Kaggle rank. */
  rank: number;
  teamId: string;
  name: string;
  university: string;
  memberCount: number;
  countryCode: string | null;
  country: string | null;
  continent: string | null;
  /** Set only for teams based in India. */
  state: string | null;
  city: string | null;
  score: number;
  entries: number;
  lastEntryAt: string | null;
}

/** Where one HackIEEE team stands, and why when it is not ranked. */
export type TeamStanding =
  | { kind: "ranked"; rank: number }
  | { kind: "unverified" }
  | { kind: "no-entry" }
  /** Its Kaggle team includes accounts that are not verified members of this team. */
  | { kind: "mixed"; unknownUsernames: string[] };

export interface LeaderboardPayload {
  success: boolean;
  /** False when Kaggle has never been reachable, so there is nothing to show yet. */
  available: boolean;
  syncedAt: string | null;
  entries: LeaderboardEntry[];
  viewer: TeamStanding & { teamId: string };
}

export interface RegionGroup {
  label: string;
  code: string | null;
  count: number;
  /** The best two teams of the region. */
  top: LeaderboardEntry[];
}

export type RegionScope = "country" | "continent" | "state";

/** Best two teams per region; the region with the highest-ranked team comes first. */
export function groupTopTwo(entries: LeaderboardEntry[], scope: RegionScope): RegionGroup[] {
  const groups = new Map<string, RegionGroup>();
  for (const entry of entries) {
    const label = entry[scope];
    if (!label) continue;
    const group = groups.get(label);
    if (!group) {
      groups.set(label, {
        label,
        code: scope === "country" ? entry.countryCode : null,
        count: 1,
        top: [entry],
      });
    } else {
      group.count += 1;
      if (group.top.length < 2) group.top.push(entry);
    }
  }
  return [...groups.values()];
}

/** Position of a team among the entries of its own region. */
export function rankWithin(
  entries: LeaderboardEntry[],
  entry: LeaderboardEntry,
  scope: RegionScope
): number | null {
  if (!entry[scope]) return null;
  return entries.filter((e) => e[scope] === entry[scope] && e.rank <= entry.rank).length;
}

/** Page numbers to show, with null marking a gap: 1 … 4 5 6 … 12. */
export function pageWindow(current: number, total: number): (number | null)[] {
  const wanted = [...new Set([1, current - 1, current, current + 1, total])]
    .filter((n) => n >= 1 && n <= total)
    .sort((a, b) => a - b);
  const pages: (number | null)[] = [];
  for (const page of wanted) {
    const previous = pages.at(-1);
    if (previous && page - previous === 2) pages.push(page - 1);
    else if (previous && page - previous > 2) pages.push(null);
    pages.push(page);
  }
  return pages;
}

export function formatScore(score: number): string {
  return score.toFixed(5);
}

export function formatAgo(iso: string | null, now: number): string {
  if (!iso) return "";
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `${seconds} s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
