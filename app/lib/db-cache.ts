import { likeLiteral } from "@/app/lib/like";
import { createHash } from "crypto";
import { Redis } from "@upstash/redis";
import { revalidateTag, unstable_cache } from "next/cache";
import type { User } from "@supabase/supabase-js";
import { getSupabaseAdminClient, getSupabaseServerClient } from "@/app/lib/supabase/server";
import { loadVerifiedKaggleIds } from "@/src/dao/kaggle-dao";
import type {
  DatabaseTrack,
  PortalConfigData,
  PublicTeamSummary,
} from "@/app/lib/team-schema";
import type { VerifiedRegistration } from "@/app/lib/portal-auth";
import {
  DEFAULT_MAX_PENDING_REQUESTS,
  DEFAULT_MAX_TEAM_SIZE,
  DEFAULT_PORTAL_LOCK_AT,
} from "@/src/services/portal-rules";

// Lazily initialized Upstash Redis client (null when env vars are not set locally)
let redisClient: Redis | null | undefined;

export function getRedisClient(): Redis | null {
  if (redisClient !== undefined) return redisClient;

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token || url.includes("your-redis-instance")) {
    redisClient = null;
    return null;
  }

  redisClient = new Redis({ url, token });
  return redisClient;
}

export type CacheSource = "redis" | "nextjs-cache" | "db";

export const CACHE_KEYS = {
  portalConfig: "hackieee:portal:config:v2",
  tracks: "hackieee:portal:tracks:v1",
  teamsDirectory: "hackieee:teams:directory:v3",
  teamBundle: (teamId: string) => `hackieee:team:bundle:v5:${teamId}`,
  participantMembership: (regId: number) => `hackieee:member:v1:${regId}`,
  participantInvites: (regId: number) => `hackieee:pinvites:v3:${regId}`,
  registrationByEmail: (normalizedEmail: string) =>
    `hackieee:reg:email:v3:${encodeURIComponent(normalizedEmail)}`,
  adminUser: (normalizedEmail: string) =>
    `hackieee:admin:user:v1:${encodeURIComponent(normalizedEmail)}`,
  adminRegistrations: "hackieee:admin:registrations:v1",
  adminPortalSummaries: "hackieee:admin:portal-summaries:v2",
  kaggleRows: "hackieee:kaggle:rows:v1",
  kaggleRowsLastGood: "hackieee:kaggle:rows-last-good:v1",
  kaggleRoster: "hackieee:kaggle:roster:v1",
  participantAccountSyncMarker: (authUserId: string) =>
    `hackieee:pa:synced:v1:${authUserId}`,
  adminLoginMarker: (adminId: string) => `hackieee:admin:login-ts:v1:${adminId}`,
  jwtUser: (tokenHash: string) => `hackieee:auth:jwt:v1:${tokenHash}`,
} as const;

export const CACHE_TAGS = {
  portalConfig: "portal-config",
  tracks: "portal-tracks",
  teamsDirectory: "teams-directory",
  team: (teamId: string) => `team:${teamId}`,
  participantMembership: (regId: number) => `member:${regId}`,
  participantInvites: (regId: number) => `pinvites:${regId}`,
  registrationByEmail: (normalizedEmail: string) =>
    `reg-email:${encodeURIComponent(normalizedEmail)}`,
  adminUser: (normalizedEmail: string) =>
    `admin-user:${encodeURIComponent(normalizedEmail)}`,
  adminRegistrations: "admin-registrations",
  adminPortalSummaries: "admin-portal-summaries",
  kaggleRows: "kaggle-rows",
  kaggleRoster: "kaggle-roster",
} as const;

export const CACHE_TTLS = {
  portalConfigSeconds: 300,
  tracksSeconds: 300,
  teamsDirectorySeconds: 120,
  teamBundleSeconds: 120,
  participantMembershipSeconds: 120,
  participantInvitesSeconds: 60,
  registrationPositiveSeconds: 1800,
  registrationNegativeSeconds: 30,
  adminUserSeconds: 300,
  adminRegistrationsSeconds: 300,
  participantAccountSyncSeconds: 3600,
  adminLoginSyncSeconds: 900,
  jwtVerifySeconds: 600,
  kaggleRowsSeconds: 60,
  kaggleRowsLastGoodSeconds: 7 * 24 * 3600,
  kaggleRosterSeconds: 30,
} as const;

const NULL_SENTINEL = { __hackieeeCacheNull: true } as const;
const MAX_LOCAL_MARKERS = 4000;
const inFlightRequests = new Map<string, Promise<unknown>>();
const localThrottleMarkers = new Map<string, number>();
const localNegativeCache = new Map<string, number>();
const localJwtUserCache = new Map<string, { user: User; expiresAt: number }>();
const localValueCache = new Map<string, { value: unknown; expiresAt: number }>();

class DoNotCacheSignal<T> extends Error {
  readonly value: T;
  constructor(value: T) {
    super("DO_NOT_CACHE");
    this.value = value;
  }
}

function isNullSentinel(val: unknown): boolean {
  return (
    typeof val === "object" &&
    val !== null &&
    "__hackieeeCacheNull" in val &&
    (val as { __hackieeeCacheNull?: unknown }).__hackieeeCacheNull === true
  );
}

function setBoundedMapEntry<V>(map: Map<string, V>, key: string, value: V): void {
  if (map.size >= MAX_LOCAL_MARKERS) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

/**
 * Deduplicates concurrent cache misses on the same instance so a cold key
 * triggers only one upstream Supabase query (stampede protection).
 */
async function withSingleFlight<T>(flightKey: string, work: () => Promise<T>): Promise<T> {
  const existing = inFlightRequests.get(flightKey) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = work().finally(() => {
    inFlightRequests.delete(flightKey);
  });
  inFlightRequests.set(flightKey, promise);
  return promise;
}

interface ReadThroughOptions<T> {
  key: string;
  tag: string;
  ttlSeconds: number;
  fetcher: () => Promise<T>;
  cacheNullTtlSeconds?: number;
  bypassCache?: boolean;
  shouldCache?: (value: T) => boolean;
}

/**
 * Multi-tier read-through cache:
 * 1. Upstash Redis (shared cross-lambda L2 cache) when configured
 * 2. Next.js Data Cache (`unstable_cache`) fallback when Redis is unconfigured/unavailable
 * 3. Single-flight in-process deduplication on misses
 */
export async function readThroughCache<T>(
  options: ReadThroughOptions<T>
): Promise<{ data: T; source: CacheSource }> {
  const {
    key,
    tag,
    ttlSeconds,
    fetcher,
    cacheNullTtlSeconds = 0,
    bypassCache = false,
    shouldCache = () => true,
  } = options;

  const redis = getRedisClient();

  if (bypassCache) {
    const fresh = await withSingleFlight(`${key}:bypass`, fetcher);
    if (shouldCache(fresh)) {
      setBoundedMapEntry(localValueCache, key, {
        value: fresh,
        expiresAt: Date.now() + ttlSeconds * 1000,
      });
      if (redis) {
        try {
          if (fresh === null) {
            if (cacheNullTtlSeconds > 0) {
              await redis.set(key, NULL_SENTINEL, { ex: cacheNullTtlSeconds });
            } else {
              await redis.del(key);
            }
          } else {
            await redis.set(key, fresh, { ex: ttlSeconds });
          }
        } catch (err) {
          console.warn(`[Cache:${key}] Redis refresh warning:`, err);
        }
      }
      try {
        revalidateTag(tag, { expire: 0 });
      } catch {
        // Safe to ignore outside request/build context
      }
    }
    return { data: fresh, source: "db" };
  }

  const localCached = localValueCache.get(key);
  if (localCached && Date.now() < localCached.expiresAt) {
    return { data: localCached.value as T, source: "nextjs-cache" };
  }
  if (localCached) {
    localValueCache.delete(key);
  }

  if (redis) {
    try {
      const cached = await redis.get<unknown>(key);
      if (cached !== null && cached !== undefined) {
        if (isNullSentinel(cached)) {
          return { data: null as T, source: "redis" };
        }
        setBoundedMapEntry(localValueCache, key, {
          value: cached,
          expiresAt: Date.now() + ttlSeconds * 1000,
        });
        return { data: cached as T, source: "redis" };
      }

      const fresh = await withSingleFlight(key, async () => {
        const value = await fetcher();
        if (shouldCache(value)) {
          setBoundedMapEntry(localValueCache, key, {
            value,
            expiresAt: Date.now() + ttlSeconds * 1000,
          });
          try {
            if (value === null) {
              if (cacheNullTtlSeconds > 0) {
                await redis.set(key, NULL_SENTINEL, { ex: cacheNullTtlSeconds });
              }
            } else {
              await redis.set(key, value, { ex: ttlSeconds });
            }
          } catch (writeErr) {
            console.warn(`[Cache:${key}] Redis write warning:`, writeErr);
          }
        }
        return value;
      });

      return { data: fresh, source: "redis" };
    } catch (err) {
      console.warn(`[Cache:${key}] Redis fallback to Next.js cache:`, err);
    }
  }

  // Fallback: local negative micro-cache (when cacheNullTtlSeconds > 0) + Next.js Data Cache
  if (cacheNullTtlSeconds > 0) {
    const negExpiresAt = localNegativeCache.get(key);
    if (negExpiresAt && Date.now() < negExpiresAt) {
      return { data: null as T, source: "nextjs-cache" };
    }
    localNegativeCache.delete(key);
  }

  const cachedFn = unstable_cache(
    async () => {
      const value = await fetcher();
      if (!shouldCache(value)) {
        throw new DoNotCacheSignal(value);
      }
      if (value === null && cacheNullTtlSeconds !== ttlSeconds) {
        throw new DoNotCacheSignal(value);
      }
      return value;
    },
    [key],
    {
      revalidate: ttlSeconds,
      tags: [tag],
    }
  );

  try {
    const data = await withSingleFlight(key, cachedFn);
    if (shouldCache(data)) {
      setBoundedMapEntry(localValueCache, key, {
        value: data,
        expiresAt: Date.now() + ttlSeconds * 1000,
      });
    }
    return { data, source: "nextjs-cache" };
  } catch (err) {
    if (err instanceof DoNotCacheSignal) {
      const val = err.value as T;
      if (val === null && cacheNullTtlSeconds > 0) {
        setBoundedMapEntry(localNegativeCache, key, Date.now() + cacheNullTtlSeconds * 1000);
      }
      return { data: val, source: "nextjs-cache" };
    }
    throw err;
  }
}

/**
 * Invalidates one or more cache keys/tags across Next.js Data Cache,
 * Upstash Redis, and local negative/throttle markers.
 */
export async function invalidateCacheEntries(
  entries: Array<{ key?: string; tag?: string }>
): Promise<void> {
  const uniqueTags = new Set<string>();
  const uniqueKeys = new Set<string>();

  for (const entry of entries) {
    if (entry.tag) uniqueTags.add(entry.tag);
    if (entry.key) {
      uniqueKeys.add(entry.key);
      localNegativeCache.delete(entry.key);
      localValueCache.delete(entry.key);
    }
  }

  for (const tag of uniqueTags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch (err) {
      console.warn("[Cache] revalidateTag warning:", err);
    }
  }

  const redis = getRedisClient();
  if (redis && uniqueKeys.size > 0) {
    try {
      await redis.del(...Array.from(uniqueKeys));
    } catch (err) {
      console.warn("[Cache] Redis DEL warning:", err);
    }
  }
}

/**
 * Rate-limits non-critical background DB writes (such as last_login timestamps)
 * using Redis SET NX EX or a bounded in-memory map.
 */
export async function shouldRunThrottledTask(
  markerKey: string,
  ttlSeconds: number
): Promise<boolean> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const res = await redis.set(markerKey, "1", { ex: ttlSeconds, nx: true });
      return res === "OK";
    } catch (err) {
      console.warn("[Throttle] Redis error, using local fallback:", err);
    }
  }

  const now = Date.now();
  const expiresAt = localThrottleMarkers.get(markerKey);
  if (expiresAt && now < expiresAt) {
    return false;
  }
  setBoundedMapEntry(localThrottleMarkers, markerKey, now + ttlSeconds * 1000);
  return true;
}

// ── 0. Portal Config & Tracks Cache ──

const DEFAULT_PORTAL_CONFIG: PortalConfigData = {
  lock_at: DEFAULT_PORTAL_LOCK_AT,
  max_team_size: DEFAULT_MAX_TEAM_SIZE,
  max_pending_requests: DEFAULT_MAX_PENDING_REQUESTS,
};

const FALLBACK_TRACKS: DatabaseTrack[] = [
  {
    id: "fallback-ml",
    slug: "ml",
    name: "ML — Machine Learning",
    description:
      "Build predictive models, neural systems, or data pipelines. Leader Kaggle ID is compulsory (teammates optional).",
    requires_kaggle: true,
    is_active: true,
    sort_order: 1,
  },
  {
    id: "fallback-swe",
    slug: "swe",
    name: "SWE — Software Engineering",
    description:
      "Build full-stack products, developer platforms, or distributed systems following scheduled submission windows.",
    requires_kaggle: false,
    is_active: true,
    sort_order: 2,
  },
];

export async function getCachedPortalConfig(): Promise<PortalConfigData> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return DEFAULT_PORTAL_CONFIG;

  const res = await readThroughCache<PortalConfigData>({
    key: CACHE_KEYS.portalConfig,
    tag: CACHE_TAGS.portalConfig,
    ttlSeconds: CACHE_TTLS.portalConfigSeconds,
    fetcher: async () => {
      const { data, error } = await supabase
        .from("portal_config")
        .select("lock_at, max_team_size, max_pending_requests")
        .eq("id", 1)
        .maybeSingle();

      if (error || !data) {
        return DEFAULT_PORTAL_CONFIG;
      }
      return data as PortalConfigData;
    },
  });

  return res.data;
}

export async function getCachedActiveTracks(): Promise<DatabaseTrack[]> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return FALLBACK_TRACKS;

  const res = await readThroughCache<DatabaseTrack[]>({
    key: CACHE_KEYS.tracks,
    tag: CACHE_TAGS.tracks,
    ttlSeconds: CACHE_TTLS.tracksSeconds,
    fetcher: async () => {
      const { data, error } = await supabase
        .from("tracks")
        .select("id, slug, name, description, requires_kaggle, is_active, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (error || !data || data.length === 0) {
        return FALLBACK_TRACKS;
      }
      return data as DatabaseTrack[];
    },
  });

  return res.data;
}

// ── 1. Available Teams Directory Cache ──

async function fetchAvailableTeamsFromSupabase(): Promise<PublicTeamSummary[]> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("teams")
    .select(
      "id, team_code, name, title, avatar, description, track_id, track_preference, leader_name, leader_university, member_count, max_members, is_recruiting, is_locked, created_at"
    )
    .eq("is_recruiting", true)
    .eq("is_locked", false)
    .order("created_at", { ascending: false });

  if (error) {
    // Graceful fallback if migration columns haven't been executed yet
    if (
      error.message.includes("title") ||
      error.message.includes("avatar") ||
      error.message.includes("track_id")
    ) {
      const { data: legacyData, error: legacyErr } = await supabase
        .from("teams")
        .select(
          "id, team_code, name, description, track_preference, leader_name, leader_university, member_count, max_members, is_recruiting, is_locked, created_at"
        )
        .eq("is_recruiting", true)
        .eq("is_locked", false)
        .order("created_at", { ascending: false });

      if (legacyErr) {
        console.error("[Teams Cache] Failed querying public.teams:", legacyErr.message);
        return [];
      }
      return (legacyData || []) as PublicTeamSummary[];
    }
    console.error("[Teams Cache] Failed querying public.teams:", error.message);
    return [];
  }

  return (data || []) as PublicTeamSummary[];
}

export async function getCachedAvailableTeams(): Promise<{
  teams: PublicTeamSummary[];
  cacheSource: "redis" | "nextjs-cache";
}> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { teams: [], cacheSource: "nextjs-cache" };
  }

  const res = await readThroughCache<PublicTeamSummary[]>({
    key: CACHE_KEYS.teamsDirectory,
    tag: CACHE_TAGS.teamsDirectory,
    ttlSeconds: CACHE_TTLS.teamsDirectorySeconds,
    fetcher: fetchAvailableTeamsFromSupabase,
  });

  return {
    teams: res.data,
    cacheSource: res.source === "redis" ? "redis" : "nextjs-cache",
  };
}

export async function invalidateTeamsDirectoryCache(teamId?: string): Promise<void> {
  const entries: Array<{ key?: string; tag?: string }> = [
    { key: CACHE_KEYS.teamsDirectory, tag: CACHE_TAGS.teamsDirectory },
    // Track and roster changes decide who is on the ML leaderboard and who may open it.
    { key: CACHE_KEYS.kaggleRoster, tag: CACHE_TAGS.kaggleRoster },
  ];
  if (teamId) {
    entries.push({ key: CACHE_KEYS.teamBundle(teamId), tag: CACHE_TAGS.team(teamId) });
  }
  await invalidateCacheEntries(entries);
}

// ── 2. Per-Team Bundle Cache (team + members + pending invites/requests) ──

export interface CachedTeamBundle {
  team: Record<string, unknown> | null;
  members: Record<string, unknown>[];
  outgoingInvites: Record<string, unknown>[];
  incomingJoinRequests: Record<string, unknown>[];
  submission?: Record<string, unknown> | null;
}

export async function getCachedTeamBundle(teamId: string): Promise<CachedTeamBundle | null> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return null;

  const res = await readThroughCache<CachedTeamBundle | null>({
    key: CACHE_KEYS.teamBundle(teamId),
    tag: CACHE_TAGS.team(teamId),
    ttlSeconds: CACHE_TTLS.teamBundleSeconds,
    cacheNullTtlSeconds: CACHE_TTLS.teamBundleSeconds,
    fetcher: async () => {
      const [teamRes, membersRes, teamInvitesRes, submissionRes] = await Promise.all([
        supabase.from("teams").select("*").eq("id", teamId).maybeSingle(),
        supabase
          .from("team_members")
          .select(
            "id, role, joined_at, registration_row_id, kaggle_username, registrations:registration_row_id(id, registration_id, full_name, city, state, university, degree, branch, year_of_study, is_ieee_member, is_ieee_cs_member, linkedin_url, github_url)"
          )
          .eq("team_id", teamId)
          .order("joined_at", { ascending: true }),
        supabase
          .from("team_invites")
          .select(
            "id, team_id, invitee_email, invitee_registration_row_id, direction, status, message, created_at, requester:invitee_registration_row_id(id, registration_id, full_name, city, state, university, degree, branch, year_of_study, is_ieee_member, is_ieee_cs_member, linkedin_url, github_url)"
          )
          .eq("team_id", teamId)
          .eq("status", "pending")
          .order("created_at", { ascending: false }),
        supabase.from("project_submissions").select("*").eq("team_id", teamId).maybeSingle(),
      ]);

      if (!teamRes.data) {
        return null;
      }

      let membersData = membersRes.data as Record<string, unknown>[] | null;
      if (membersRes.error?.message.includes("kaggle_username")) {
        const legacyMembers = await supabase
          .from("team_members")
          .select(
            "id, role, joined_at, registration_row_id, registrations:registration_row_id(id, registration_id, full_name, city, state, university, degree, branch, year_of_study, is_ieee_member, is_ieee_cs_member, linkedin_url, github_url)"
          )
          .eq("team_id", teamId)
          .order("joined_at", { ascending: true });
        membersData = (legacyMembers.data || []) as Record<string, unknown>[];
      }

      // A verified Kaggle ID always wins over whatever was typed for this team.
      const verifiedKaggle = await loadVerifiedKaggleIds(
        (membersData || []).map((m) => Number(m.registration_row_id))
      ).catch((err: unknown) => {
        console.warn("[Team Bundle] Kaggle verification not read:", err);
        return null;
      });
      membersData = (membersData || []).map((m) => {
        const verified = verifiedKaggle?.get(Number(m.registration_row_id));
        return {
          ...m,
          kaggle_username: verified ?? m.kaggle_username ?? null,
          kaggle_verified: verifiedKaggle ? Boolean(verified) : null,
        };
      });

      const pendingRows = (teamInvitesRes.data || []) as Record<string, unknown>[];
      const submissionData =
        submissionRes.error || !submissionRes.data
          ? null
          : (submissionRes.data as Record<string, unknown>);

      return {
        team: teamRes.data as Record<string, unknown>,
        members: membersData,
        outgoingInvites: pendingRows.filter((row) => row.direction === "invite"),
        incomingJoinRequests: pendingRows.filter((row) => row.direction === "request"),
        submission: submissionData,
      };
    },
  });

  return res.data;
}

export async function invalidateTeamBundleCache(teamId: string): Promise<void> {
  await invalidateCacheEntries([
    { key: CACHE_KEYS.teamBundle(teamId), tag: CACHE_TAGS.team(teamId) },
  ]);
}

// ── 3. Participant Membership Cache ──

export interface CachedParticipantMembership {
  team_id: string;
  role: "leader" | "member";
  joined_at: string;
}

export async function getCachedParticipantMembership(
  regId: number
): Promise<CachedParticipantMembership | null> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return null;

  const res = await readThroughCache<CachedParticipantMembership | null>({
    key: CACHE_KEYS.participantMembership(regId),
    tag: CACHE_TAGS.participantMembership(regId),
    ttlSeconds: CACHE_TTLS.participantMembershipSeconds,
    cacheNullTtlSeconds: CACHE_TTLS.participantMembershipSeconds,
    fetcher: async () => {
      const { data, error } = await supabase
        .from("team_members")
        .select("team_id, role, joined_at")
        .eq("registration_row_id", regId)
        .maybeSingle();

      if (error) {
        console.warn("[Membership Cache] Query failed:", error.message);
        return null;
      }
      return (data as CachedParticipantMembership | null) ?? null;
    },
  });

  return res.data;
}

export async function invalidateParticipantMembershipCache(
  regIds: Array<number | null | undefined>
): Promise<void> {
  const entries = regIds
    .filter((id): id is number => typeof id === "number" && Number.isFinite(id))
    .map((id) => ({
      key: CACHE_KEYS.participantMembership(id),
      tag: CACHE_TAGS.participantMembership(id),
    }));
  if (entries.length > 0) {
    await invalidateCacheEntries(entries);
  }
}

// ── 4. Participant Incoming Invites & Sent Join Requests Cache ──

export interface CachedParticipantInvites {
  incomingInvites: Record<string, unknown>[];
  myJoinRequests: Record<string, unknown>[];
  error?: boolean;
}

export async function getCachedParticipantInvites(
  regId: number,
  emailCandidates: string[]
): Promise<CachedParticipantInvites> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { incomingInvites: [], myJoinRequests: [], error: true };
  }

  const sanitizedEmails = emailCandidates
    .map((e) => e.toLowerCase().trim().replace(/[,()]/g, ""))
    .filter(Boolean);

  const res = await readThroughCache<CachedParticipantInvites>({
    key: CACHE_KEYS.participantInvites(regId),
    tag: CACHE_TAGS.participantInvites(regId),
    ttlSeconds: CACHE_TTLS.participantInvitesSeconds,
    shouldCache: (value) => !value.error,
    fetcher: async () => {
      let incomingFilter = `invitee_registration_row_id.eq.${regId}`;
      for (const em of sanitizedEmails) {
        incomingFilter += `,invitee_email.ilike.${likeLiteral(em)}`;
      }

      const [incomingRes, sentRes] = await Promise.all([
        supabase
          .from("team_invites")
          .select(
            "id, team_id, invitee_email, direction, status, message, created_at, team:team_id(id, team_code, name, title, avatar, description, track_preference, leader_name, leader_university, member_count, max_members)"
          )
          .eq("direction", "invite")
          .eq("status", "pending")
          .or(incomingFilter)
          .order("created_at", { ascending: false }),
        supabase
          .from("team_invites")
          .select(
            "id, team_id, status, message, created_at, team:team_id(id, team_code, name, title, avatar, track_preference, leader_name, leader_university, member_count, max_members)"
          )
          .eq("direction", "request")
          .eq("status", "pending")
          .eq("invitee_registration_row_id", regId)
          .order("created_at", { ascending: false }),
      ]);

      let incomingData: unknown[] | null = incomingRes.data;
      let incomingError = incomingRes.error;
      if (
        incomingRes.error &&
        (incomingRes.error.message.includes("title") ||
          incomingRes.error.message.includes("avatar"))
      ) {
        const legacyIncoming = await supabase
          .from("team_invites")
          .select(
            "id, team_id, invitee_email, direction, status, message, created_at, team:team_id(id, team_code, name, description, track_preference, leader_name, leader_university, member_count, max_members)"
          )
          .eq("direction", "invite")
          .eq("status", "pending")
          .or(incomingFilter)
          .order("created_at", { ascending: false });
        incomingData = legacyIncoming.data;
        incomingError = legacyIncoming.error;
      }

      if (incomingError || sentRes.error) {
        console.error("[Participant Invites] Query failed:", {
          incoming: incomingError?.message,
          sentRequests: sentRes.error?.message,
          registrationRowId: regId,
        });
      }

      return {
        incomingInvites: (incomingData || []) as Record<string, unknown>[],
        myJoinRequests: (sentRes.data || []) as Record<string, unknown>[],
        error: Boolean(incomingError || sentRes.error),
      };
    },
  });

  return res.data;
}

export async function invalidateParticipantInvitesCache(
  regIds: Array<number | null | undefined>
): Promise<void> {
  const entries = regIds
    .filter((id): id is number => typeof id === "number" && Number.isFinite(id))
    .map((id) => ({
      key: CACHE_KEYS.participantInvites(id),
      tag: CACHE_TAGS.participantInvites(id),
    }));
  if (entries.length > 0) {
    await invalidateCacheEntries(entries);
  }
}

// ── 5. Verified Registration Lookup by Email Cache ──

export async function getCachedRegistrationByEmail(
  rawEmail: string,
  options?: { cacheNegativeSeconds?: number }
): Promise<{ registration: VerifiedRegistration | null; error?: string }> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { registration: null, error: "Supabase server credentials are not configured." };
  }

  const normalizedEmail = rawEmail.toLowerCase().trim().replace(/[,()]/g, "");
  if (!normalizedEmail) {
    return { registration: null };
  }

  let queryError: string | undefined;

  const res = await readThroughCache<VerifiedRegistration | null>({
    key: CACHE_KEYS.registrationByEmail(normalizedEmail),
    tag: CACHE_TAGS.registrationByEmail(normalizedEmail),
    ttlSeconds: CACHE_TTLS.registrationPositiveSeconds,
    cacheNullTtlSeconds: options?.cacheNegativeSeconds ?? 0,
    shouldCache: () => !queryError,
    fetcher: async () => {
      const { data: regRow, error: regErr } = await supabase
        .from("registrations")
        .select(
          "id, registration_id, email, college_email, full_name, phone, city, state, country, university, degree, branch, year_of_study, is_ieee_member, is_ieee_cs_member, linkedin_url, github_url"
        )
        .or(`email.ilike.${likeLiteral(normalizedEmail)},college_email.ilike.${likeLiteral(normalizedEmail)}`)
        .limit(1)
        .maybeSingle();

      if (regErr) {
        queryError = regErr.message;
        console.error("[Registration Cache] Lookup failed:", regErr.message);
        return null;
      }

      return (regRow as VerifiedRegistration | null) ?? null;
    },
  });

  return { registration: res.data, error: queryError };
}

export async function invalidateRegistrationEmailCache(
  emails: Array<string | null | undefined>
): Promise<void> {
  const entries = emails
    .map((e) => e?.toLowerCase().trim().replace(/[,()]/g, ""))
    .filter((e): e is string => Boolean(e))
    .map((e) => ({
      key: CACHE_KEYS.registrationByEmail(e),
      tag: CACHE_TAGS.registrationByEmail(e),
    }));

  if (entries.length > 0) {
    await invalidateCacheEntries(entries);
  }
}

// ── 6. Admin Whitelist & Registrations Dashboard Cache ──

export interface CachedAdminUser {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_active: boolean;
}

export async function getCachedAdminUser(email: string): Promise<CachedAdminUser | null> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return null;

  const normalizedEmail = email.toLowerCase().trim();
  const res = await readThroughCache<CachedAdminUser | null>({
    key: CACHE_KEYS.adminUser(normalizedEmail),
    tag: CACHE_TAGS.adminUser(normalizedEmail),
    ttlSeconds: CACHE_TTLS.adminUserSeconds,
    cacheNullTtlSeconds: 0,
    fetcher: async () => {
      const { data, error } = await supabase
        .from("admin_users")
        .select("id, email, full_name, role, is_active")
        .ilike("email", likeLiteral(normalizedEmail))
        .eq("is_active", true)
        .maybeSingle();

      if (error || !data) return null;
      return data as CachedAdminUser;
    },
  });

  return res.data;
}

export interface RegistrationRow {
  id: number;
  registration_id: string;
  email: string;
  full_name: string;
  phone: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  college_email?: string | null;
  university: string;
  degree: string;
  branch: string;
  year_of_study: string;
  graduation_year?: string | null;
  is_ieee_member: boolean;
  ieee_membership_number?: string | null;
  is_ieee_cs_member: boolean;
  linkedin_url?: string | null;
  github_url?: string | null;
  hear_about?: string | null;
  data?: Record<string, unknown>;
  created_at: string;
  updated_at?: string;
}

export async function getCachedAdminRegistrations(
  bypassCache = false
): Promise<{ registrations: RegistrationRow[]; cacheSource: CacheSource; error?: string }> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { registrations: [], cacheSource: "db", error: "Database unavailable" };
  }

  let fetchError: string | undefined;

  const res = await readThroughCache<RegistrationRow[]>({
    key: CACHE_KEYS.adminRegistrations,
    tag: CACHE_TAGS.adminRegistrations,
    ttlSeconds: CACHE_TTLS.adminRegistrationsSeconds,
    bypassCache,
    shouldCache: () => !fetchError,
    fetcher: async () => {
      const { data, error } = await supabase
        .from("registrations")
        .select(
          "id, registration_id, email, full_name, phone, city, state, country, college_email, university, degree, branch, year_of_study, graduation_year, is_ieee_member, ieee_membership_number, is_ieee_cs_member, linkedin_url, github_url, hear_about, created_at, updated_at"
        )
        .order("created_at", { ascending: false })
        .limit(1000);

      if (error) {
        fetchError = error.message;
        return [];
      }

      return (data || []) as RegistrationRow[];
    },
  });

  return {
    registrations: res.data,
    cacheSource: res.source,
    error: fetchError,
  };
}

export async function invalidateAdminRegistrationsCache(): Promise<void> {
  await invalidateCacheEntries([
    { key: CACHE_KEYS.adminRegistrations, tag: CACHE_TAGS.adminRegistrations },
  ]);
}

function getJwtRemainingSeconds(token: string): number | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      exp?: unknown;
    };
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) return null;
    return Math.floor(payload.exp - Date.now() / 1000);
  } catch {
    return null;
  }
}

/**
 * Verifies a Supabase JWT via `supabase.auth.getUser(token)` and caches the
 * verified User for up to 10 minutes (600s, capped by the token's `exp` claim)
 * to avoid hitting Supabase Auth on every request.
 */
export async function getCachedAuthUser(
  token: string
): Promise<{ user: User | null; error?: string }> {
  const trimmed = token.trim();
  if (!trimmed) {
    return { user: null, error: "Missing token" };
  }

  const remainingSeconds = getJwtRemainingSeconds(trimmed);
  if (remainingSeconds !== null && remainingSeconds <= 0) {
    return { user: null, error: "JWT expired" };
  }

  const ttlSeconds =
    remainingSeconds !== null
      ? Math.min(CACHE_TTLS.jwtVerifySeconds, Math.max(1, remainingSeconds))
      : CACHE_TTLS.jwtVerifySeconds;

  const tokenHash = createHash("sha256").update(trimmed).digest("hex");
  const cacheKey = CACHE_KEYS.jwtUser(tokenHash);
  const now = Date.now();

  const localEntry = localJwtUserCache.get(cacheKey);
  if (localEntry && now < localEntry.expiresAt) {
    return { user: localEntry.user };
  }
  if (localEntry) {
    localJwtUserCache.delete(cacheKey);
  }

  const redis = getRedisClient();
  if (redis) {
    try {
      const cachedUser = await redis.get<User>(cacheKey);
      if (cachedUser && cachedUser.id) {
        setBoundedMapEntry(localJwtUserCache, cacheKey, {
          user: cachedUser,
          expiresAt: now + ttlSeconds * 1000,
        });
        return { user: cachedUser };
      }
    } catch (err) {
      console.warn("[JWT Cache] Redis read warning:", err);
    }
  }

  return withSingleFlight(cacheKey, async () => {
    const supabaseUser = getSupabaseServerClient();
    const { data, error } = await supabaseUser.auth.getUser(trimmed);

    if (error || !data?.user) {
      return { user: null, error: error?.message || "Invalid or expired session." };
    }

    setBoundedMapEntry(localJwtUserCache, cacheKey, {
      user: data.user,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });

    if (redis) {
      try {
        await redis.set(cacheKey, data.user, { ex: ttlSeconds });
      } catch (writeErr) {
        console.warn("[JWT Cache] Redis write warning:", writeErr);
      }
    }

    return { user: data.user };
  });
}
