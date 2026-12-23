import { getSupabaseAdminClient } from "@/app/lib/supabase/server";

export interface KaggleLinkRow {
  registration_row_id: number;
  /** Set only after the ownership check, so non-null means verified. */
  kaggle_username: string | null;
  verified_at: string | null;
  pending_username: string | null;
  verification_code: string | null;
  code_expires_at: string | null;
}

const LINK_COLUMNS =
  "registration_row_id, kaggle_username, verified_at, pending_username, verification_code, code_expires_at";

export const PG_UNIQUE_VIOLATION = "23505";

/** True until supabase/kaggle-schema.sql has been run. */
export function isMissingTable(error: { code?: string } | null | undefined): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export async function findKaggleLink(regId: number) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return { link: null, error: { code: "NO_CLIENT", message: "Database unavailable." } };
  const { data, error } = await supabase
    .from("kaggle_links")
    .select(LINK_COLUMNS)
    .eq("registration_row_id", regId)
    .maybeSingle();
  return { link: (data as KaggleLinkRow | null) ?? null, error };
}

/**
 * Verified Kaggle IDs by registration row id. Null while the table does not
 * exist yet; any other database error is thrown.
 */
export async function loadVerifiedKaggleIds(regIds: number[]): Promise<Map<number, string> | null> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("kaggle_links")
    .select("registration_row_id, kaggle_username")
    .in("registration_row_id", regIds)
    .not("kaggle_username", "is", null);
  if (error) {
    if (isMissingTable(error)) return null;
    throw new Error(`Could not read verified Kaggle IDs: ${error.message}`);
  }
  return new Map(
    (data ?? []).map((row) => [Number(row.registration_row_id), String(row.kaggle_username)])
  );
}
