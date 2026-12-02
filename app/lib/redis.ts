import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { revalidateTag, unstable_cache } from "next/cache";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import type { PublicTeamSummary } from "@/app/lib/team-schema";

export const TEAMS_DIRECTORY_CACHE_KEY = "hackieee:teams:directory:v1";
export const TEAMS_DIRECTORY_CACHE_TAG = "teams-directory";
export const TEAMS_DIRECTORY_TTL_SECONDS = 120;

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

// ── Rate Limiting (Upstash Redis with local in-memory fallback) ──
const localRateStore = new Map<string, { count: number; resetAt: number }>();

const limiters = new Map<string, Ratelimit>();

function getUpstashLimiter(prefix: string, maxRequests: number, windowSec: number): Ratelimit | null {
  const redis = getRedisClient();
  if (!redis) return null;

  const mapKey = `${prefix}:${maxRequests}:${windowSec}`;
  let limiter = limiters.get(mapKey);
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(maxRequests, `${windowSec} s`),
      prefix: `hackieee:rl:${prefix}`,
      analytics: false,
    });
    limiters.set(mapKey, limiter);
  }
  return limiter;
}

export async function checkRateLimit(params: {
  bucket: "login" | "reset" | "invite" | "join-request" | "team-create";
  identifier: string;
  limit: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const { bucket, identifier, limit, windowSeconds } = params;
  const cleanId = identifier.toLowerCase().trim() || "anonymous";

  try {
    const upstash = getUpstashLimiter(bucket, limit, windowSeconds);
    if (upstash) {
      const res = await upstash.limit(cleanId);
      const retryAfterSeconds = Math.max(1, Math.ceil((res.reset - Date.now()) / 1000));
      return {
        allowed: res.success,
        remaining: res.remaining,
        retryAfterSeconds,
      };
    }
  } catch (err) {
    console.warn(`[RateLimit:${bucket}] Upstash error, using local fallback:`, err);
  }

  // In-memory sliding window fallback for single-instance / local dev
  const now = Date.now();
  const key = `${bucket}:${cleanId}`;
  const entry = localRateStore.get(key);

  if (!entry || now > entry.resetAt) {
    localRateStore.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: windowSeconds };
  }

  if (entry.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return {
    allowed: true,
    remaining: limit - entry.count,
    retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
  };
}

// ── Available Teams Directory Cache (Upstash Redis + Next.js Data Cache) ──

async function fetchAvailableTeamsFromSupabase(): Promise<PublicTeamSummary[]> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("teams")
    .select(
      "id, team_code, name, description, track_preference, leader_name, leader_university, member_count, max_members, is_recruiting, is_locked, created_at"
    )
    .eq("is_recruiting", true)
    .eq("is_locked", false)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[Teams Cache] Failed querying public.teams:", error.message);
    return [];
  }

  return (data || []) as PublicTeamSummary[];
}

const getNextCachedTeams = unstable_cache(
  fetchAvailableTeamsFromSupabase,
  ["available-teams-directory"],
  {
    revalidate: TEAMS_DIRECTORY_TTL_SECONDS,
    tags: [TEAMS_DIRECTORY_CACHE_TAG],
  }
);

/**
 * Reads recruiting teams from Upstash Redis first (sub-10ms shared across lambdas),
 * falling back to Next.js Data Cache + Supabase when Redis is cold or unconfigured.
 */
export async function getCachedAvailableTeams(): Promise<{
  teams: PublicTeamSummary[];
  cacheSource: "redis" | "nextjs-cache";
}> {
  const redis = getRedisClient();

  if (redis) {
    try {
      const cached = await redis.get<PublicTeamSummary[]>(TEAMS_DIRECTORY_CACHE_KEY);
      if (Array.isArray(cached)) {
        return { teams: cached, cacheSource: "redis" };
      }

      const fresh = await fetchAvailableTeamsFromSupabase();
      await redis.set(TEAMS_DIRECTORY_CACHE_KEY, fresh, {
        ex: TEAMS_DIRECTORY_TTL_SECONDS,
      });
      return { teams: fresh, cacheSource: "redis" };
    } catch (err) {
      console.warn("[Teams Cache] Redis read fallback to Next.js cache:", err);
    }
  }

  const teams = await getNextCachedTeams();
  return { teams, cacheSource: "nextjs-cache" };
}

/**
 * Invalidates both Upstash Redis and Next.js Data Cache tags immediately after any
 * team creation, join, leave, kick, disband, or recruiting status update.
 */
export async function invalidateTeamsDirectoryCache(teamId?: string): Promise<void> {
  try {
    revalidateTag(TEAMS_DIRECTORY_CACHE_TAG, "max");
    if (teamId) {
      revalidateTag(`team:${teamId}`, "max");
    }
  } catch (err) {
    console.warn("[Teams Cache] revalidateTag warning:", err);
  }

  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.del(TEAMS_DIRECTORY_CACHE_KEY);
    } catch (err) {
      console.warn("[Teams Cache] Redis DEL warning:", err);
    }
  }
}
