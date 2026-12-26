import { Ratelimit } from "@upstash/ratelimit";
import {
  CACHE_KEYS,
  CACHE_TAGS,
  CACHE_TTLS,
  getCachedAvailableTeams,
  getRedisClient,
  invalidateTeamsDirectoryCache,
} from "@/app/lib/db-cache";

export const TEAMS_DIRECTORY_CACHE_KEY = CACHE_KEYS.teamsDirectory;
export const TEAMS_DIRECTORY_CACHE_TAG = CACHE_TAGS.teamsDirectory;
export const TEAMS_DIRECTORY_TTL_SECONDS = CACHE_TTLS.teamsDirectorySeconds;

export { getRedisClient, getCachedAvailableTeams, invalidateTeamsDirectoryCache };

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
  bucket:
    | "login"
    | "reset"
    | "invite"
    | "join-request"
    | "team-create"
    | "check-email"
    | "submission-ping"
    | "submission-save"
    | "kaggle-verify"
    | "kiro-claim";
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
