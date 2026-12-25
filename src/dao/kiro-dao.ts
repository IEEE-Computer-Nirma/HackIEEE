import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { isMissingTable } from "./kaggle-dao";

export interface KiroStatus {
  /** False until supabase/kiro-schema.sql has been run and links are loaded. */
  available: boolean;
  open: boolean;
  remaining: number;
  link: string | null;
  claimedAt: string | null;
}

/** One participant's own link, whether claiming is open, and how many links are left. */
export async function loadKiroStatus(regId: number): Promise<KiroStatus> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Database unavailable.");
  const [own, total, free, config] = await Promise.all([
    supabase.from("kiro_links").select("link, claimed_at").eq("claimed_by", regId).maybeSingle(),
    supabase.from("kiro_links").select("id", { count: "exact", head: true }),
    supabase.from("kiro_links").select("id", { count: "exact", head: true }).eq("is_claimed", false),
    supabase.from("portal_config").select("kiro_claims_open").eq("id", 1).maybeSingle(),
  ]);

  if (isMissingTable(own.error)) {
    return { available: false, open: false, remaining: 0, link: null, claimedAt: null };
  }
  const error = own.error ?? total.error ?? free.error ?? config.error;
  if (error) throw new Error(error.message);

  return {
    available: Boolean(total.count),
    open: Boolean(config.data?.kiro_claims_open),
    remaining: free.count ?? 0,
    link: own.data?.link ?? null,
    claimedAt: own.data?.claimed_at ?? null,
  };
}
