import { KIRO_CLOSES_AT } from "@/app/data/event";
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

/** One participant's own link, whether claiming is open, and how many links are left. */
export async function loadKiroStatus(regId: number): Promise<KiroStatus> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Database unavailable.");
  const [own, total, free, config] = await Promise.all([
    supabase.from("kiro_links").select("link, claimed_at").eq("claimed_by", regId).maybeSingle(),
    supabase.from("kiro_links").select("id", { count: "exact", head: true }),
    supabase.from("kiro_links").select("id", { count: "exact", head: true }).eq("is_claimed", false),
    supabase.from("portal_config").select("kiro_opens_at").eq("id", 1).maybeSingle(),
  ]);

  if (isMissingTable(own.error)) {
    return { open: false, remaining: 0, link: null, claimedAt: null };
  }
  const error = own.error ?? total.error ?? free.error ?? config.error;
  if (error) throw new Error(error.message);

  return {
    open: Boolean(total.count) && kiroIsOpen(config.data?.kiro_opens_at),
    remaining: free.count ?? 0,
    link: own.data?.link ?? null,
    claimedAt: own.data?.claimed_at ?? null,
  };
}
