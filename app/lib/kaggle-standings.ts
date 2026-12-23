import { loadVerifiedKaggleIds } from "@/src/dao/kaggle-dao";
import {
  CACHE_KEYS,
  CACHE_TAGS,
  CACHE_TTLS,
  getCachedActiveTracks,
  getRedisClient,
  invalidateCacheEntries,
  readThroughCache,
} from "./db-cache";
import { downloadKaggleLeaderboard } from "./kaggle";
import type { KaggleRow, RosterTeam } from "./kaggle-leaderboard";
import { resolveSubmissionEligibility } from "./submission-eligibility";
import { getSupabaseAdminClient } from "./supabase/server";

export interface KaggleSnapshot {
  rows: KaggleRow[];
  syncedAt: string;
}

let lastGoodInProcess: KaggleSnapshot | null = null;

/** Kaggle's own standings, at most a minute old. Falls back to the last good copy, or null if there is none. */
export async function getCachedKaggleSnapshot(): Promise<KaggleSnapshot | null> {
  const { data } = await readThroughCache<KaggleSnapshot | null>({
    key: CACHE_KEYS.kaggleRows,
    tag: CACHE_TAGS.kaggleRows,
    ttlSeconds: CACHE_TTLS.kaggleRowsSeconds,
    cacheNullTtlSeconds: 30,
    fetcher: async () => {
      const redis = getRedisClient();
      try {
        const snapshot = { rows: await downloadKaggleLeaderboard(), syncedAt: new Date().toISOString() };
        lastGoodInProcess = snapshot;
        await redis
          ?.set(CACHE_KEYS.kaggleRowsLastGood, snapshot, { ex: CACHE_TTLS.kaggleRowsLastGoodSeconds })
          .catch(() => undefined);
        return snapshot;
      } catch (err) {
        console.warn("[Kaggle] Leaderboard sync failed:", err instanceof Error ? err.message : err);
        const stored = await redis
          ?.get<KaggleSnapshot>(CACHE_KEYS.kaggleRowsLastGood)
          .catch(() => null);
        return stored ?? lastGoodInProcess;
      }
    },
  });
  return data;
}

interface TeamRow {
  id: string;
  name: string;
  track_id: string | null;
  track_preference: string | null;
  leader_university: string | null;
  team_members: {
    role: string;
    registration_row_id: number;
    registrations: { country: string | null; state: string | null; city: string | null } | null;
  }[];
}

const PAGE_SIZE = 500;

async function fetchMlRoster(): Promise<RosterTeam[]> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Database unavailable");

  const tracks = await getCachedActiveTracks();
  const teams: TeamRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("teams")
      .select(
        "id, name, track_id, track_preference, leader_university, team_members(role, registration_row_id, registrations:registration_row_id(country, state, city))"
      )
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as unknown as TeamRow[];
    teams.push(...page);
    if (page.length < PAGE_SIZE) break;
  }

  const mlTeams = teams.filter((team) => {
    const track = tracks.find((t) => t.id === team.track_id);
    return (
      resolveSubmissionEligibility({
        trackSlug: track?.slug,
        requiresKaggle: track?.requires_kaggle,
        trackPreference: team.track_preference,
      }).kind === "ml"
    );
  });

  const regIds = mlTeams.flatMap((team) => team.team_members.map((m) => m.registration_row_id));
  const verified = new Map<number, string>();
  for (let from = 0; from < regIds.length; from += PAGE_SIZE) {
    const page = await loadVerifiedKaggleIds(regIds.slice(from, from + PAGE_SIZE));
    for (const [regId, username] of page ?? []) verified.set(regId, username.toLowerCase());
  }

  return mlTeams.map((team) => ({
    id: team.id,
    name: team.name,
    university: team.leader_university ?? "",
    members: team.team_members.map((m) => ({
      isLeader: m.role === "leader",
      country: m.registrations?.country ?? null,
      state: m.registrations?.state ?? null,
      city: m.registrations?.city ?? null,
      verifiedKaggle: verified.get(m.registration_row_id) ?? null,
    })),
  }));
}

/** Teams on the ML track right now, with their members' verified Kaggle IDs. */
export async function getCachedMlRoster(): Promise<RosterTeam[]> {
  const { data } = await readThroughCache<RosterTeam[]>({
    key: CACHE_KEYS.kaggleRoster,
    tag: CACHE_TAGS.kaggleRoster,
    ttlSeconds: CACHE_TTLS.kaggleRosterSeconds,
    fetcher: fetchMlRoster,
  });
  return data;
}

export async function invalidateMlRosterCache(): Promise<void> {
  await invalidateCacheEntries([{ key: CACHE_KEYS.kaggleRoster, tag: CACHE_TAGS.kaggleRoster }]);
}
