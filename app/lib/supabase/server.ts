import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export function sanitizeSupabaseUrl(rawUrl?: string): string {
  return (rawUrl || "https://placeholder.supabase.co")
    .replace(/\/rest\/v1\/?$/, "")
    .replace(/\/+$/, "");
}

/**
 * Cookie-backed SSR Supabase client for Next.js Server Components & Route Handlers.
 * Automatically reads and refreshes httpOnly JWT auth cookies.
 */
export async function getSupabaseSSRClient() {
  const cookieStore = await cookies();
  const supabaseUrl = sanitizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key";

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Ignore cookie writes inside read-only Server Components
        }
      },
    },
  });
}

export function getSupabaseServerClient() {
  const supabaseUrl = sanitizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key";

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
    },
  });
}

/**
 * Returns a Supabase client with administrative / service-role privileges.
 * Privileged server reads, writes, and portal RPCs must never fall back to the
 * public anon key, which is subject to participant RLS policies.
 * Automatically sanitizes URLs ending in /rest/v1.
 */
export function getSupabaseAdminClient() {
  let supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) {
    supabaseUrl = supabaseUrl.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  // A raw HMAC signing secret is not a Supabase API key and must not be
  // substituted with the public anon key for privileged server operations.
  const isRawJwtSecret =
    Boolean(serviceKey) &&
    !serviceKey!.startsWith("eyJ") &&
    !serviceKey!.startsWith("sb_") &&
    serviceKey!.endsWith("==");

  if (
    !supabaseUrl ||
    !serviceKey ||
    supabaseUrl.trim() === "" ||
    serviceKey.trim() === "" ||
    supabaseUrl.includes("placeholder.supabase.co") ||
    isRawJwtSecret
  ) {
    return null;
  }

  return createClient(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
