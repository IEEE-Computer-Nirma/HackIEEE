import { getSupabaseAdminClient } from "@/app/lib/supabase/server";

export interface RpcMutationResult {
  success: boolean;
  error?: string;
  [key: string]: unknown;
}

export async function callPortalRpc(
  fnName: string,
  args: Record<string, unknown>
): Promise<{ data: RpcMutationResult | null; error: { message: string; code?: string } | null }> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return {
      data: null,
      error: { message: "Database unavailable." },
    };
  }

  const { data, error } = await supabase.rpc(fnName, args);
  if (error) {
    return {
      data: null,
      error: { message: error.message, code: error.code },
    };
  }

  return {
    data: (data as RpcMutationResult | null) ?? null,
    error: null,
  };
}
