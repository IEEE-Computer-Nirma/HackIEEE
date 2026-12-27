import { KIRO_CLOSES_AT } from "@/app/data/event";
import { CACHE_KEYS, CACHE_TAGS, CACHE_TTLS, readThroughCache } from "@/app/lib/db-cache";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { isMissingTable } from "./kaggle-dao";

export interface KiroStatus {
  /** True from portal_config.kiro_opens_at until KIRO_CLOSES_AT, once links are loaded. */
  open: boolean;
  remaining: number;
  link: string | null;
  claimedAt: string | null;
}

/** The closing time lives in the code, not in the database, so the claim route must check it. */
export function kiroHasClosed(): boolean {
  return Date.now() >= Date.parse(KIRO_CLOSES_AT);
}

/** An empty opening time means closed. claim_kiro_link() checks the opening time in the database too. */
export function kiroIsOpen(opensAt: string | null | undefined): boolean {
  if (process.env.NODE_ENV === "development") return true; // localhost only: shows the card before it opens
  return Boolean(opensAt) && Date.parse(opensAt!) <= Date.now() && !kiroHasClosed();
}

/** The same for everyone, so it may be cached. Never add links or names here: real links stay in Supabase. */
interface KiroShared {
  total: number;
  remaining: number;
  opensAt: string | null;
}

function database() {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Database unavailable.");
  return supabase;
}

/** Counts and opening time, read from the database at most every few seconds however many people are waiting. */
async function loadKiroShared(): Promise<KiroShared> {
  const { data } = await readThroughCache<KiroShared>({
    key: CACHE_KEYS.kiroShared,
    tag: CACHE_TAGS.kiroShared,
    ttlSeconds: CACHE_TTLS.kiroSharedSeconds,
    fetcher: async () => {
      const supabase = database();
      const [total, free, config] = await Promise.all([
        supabase.from("kiro_links").select("id", { count: "exact", head: true }),
        supabase.from("kiro_links").select("id", { count: "exact", head: true }).eq("is_claimed", false),
        supabase.from("portal_config").select("kiro_opens_at").eq("id", 1).maybeSingle(),
      ]);
      const error = total.error ?? free.error ?? config.error;
      // A missing count must not be saved as 0, or everyone would read "all claimed".
      if (error || total.count === null || free.count === null) {
        throw new Error(error?.message ?? "Kiro links could not be counted.");
      }
      return { total: total.count, remaining: free.count, opensAt: config.data?.kiro_opens_at ?? null };
    },
  });
  return data;
}

/** Always read fresh, and never cached. */
async function loadOwnLink(regId: number) {
  return database().from("kiro_links").select("link, claimed_at").eq("claimed_by", regId).maybeSingle();
}

/** One participant's own link, whether claiming is open, and how many links are left. */
export async function loadKiroStatus(regId: number): Promise<KiroStatus> {
  const own = await loadOwnLink(regId);
  if (isMissingTable(own.error)) return { open: false, remaining: 0, link: null, claimedAt: null };
  if (own.error) throw new Error(own.error.message);

  const shared = await loadKiroShared();
  return {
    open: shared.total > 0 && kiroIsOpen(shared.opensAt),
    remaining: shared.remaining,
    link: own.data?.link ?? null,
    claimedAt: own.data?.claimed_at ?? null,
  };
}

/**
 * True when every link is gone and this person has none, so the claim can be refused without
 * queueing in the database. When in doubt it says false and claim_kiro_link() decides.
 */
export async function kiroIsSoldOutFor(regId: number): Promise<boolean> {
  try {
    const shared = await loadKiroShared();
    if (shared.total === 0 || shared.remaining > 0) return false;
    const own = await loadOwnLink(regId);
    return !own.error && !own.data;
  } catch {
    return false;
  }
}
