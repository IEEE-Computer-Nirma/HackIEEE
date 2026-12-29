import { createBrowserClient } from "@supabase/ssr";
import { supabasePublicKey } from "@/app/lib/supabase/public-key";

let clientInstance: ReturnType<typeof createBrowserClient> | null = null;

export function getSupabaseBrowserClient() {
  if (clientInstance) return clientInstance;

  let supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
  supabaseUrl = supabaseUrl.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");

  clientInstance = createBrowserClient(supabaseUrl, supabasePublicKey());

  return clientInstance;
}
