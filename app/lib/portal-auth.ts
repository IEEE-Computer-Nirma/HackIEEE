import type { NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";
import {
  getSupabaseAdminClient,
  getSupabaseSSRClient,
} from "@/app/lib/supabase/server";
import {
  CACHE_KEYS,
  CACHE_TTLS,
  getCachedAuthUser,
  getCachedRegistrationByEmail,
  shouldRunThrottledTask,
} from "@/app/lib/db-cache";

export interface VerifiedRegistration {
  id: number;
  registration_id: string;
  email: string;
  college_email: string | null;
  full_name: string;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  university: string;
  degree: string;
  branch: string;
  year_of_study: string;
  is_ieee_member: boolean;
  is_ieee_cs_member: boolean;
  linkedin_url?: string | null;
  github_url?: string | null;
}

export type PortalAuthResult =
  | {
      ok: true;
      user: User;
      registration: VerifiedRegistration;
    }
  | {
      ok: false;
      status: 401 | 403 | 500;
      code: "UNAUTHENTICATED" | "NOT_REGISTERED" | "CONFIG_ERROR";
      error: string;
      userEmail?: string;
    };

/**
 * Strict server-side JWT verification for Participant Portal APIs & Server Components.
 * Security guarantees:
 * 1. Never trusts unverified cookies or client-supplied email/userId fields.
 * 2. Always validates the cryptographic JWT via `supabase.auth.getUser()`.
 * 3. Matches authenticated email strictly against verified `public.registrations`.
 * 4. Lazily syncs `public.participant_accounts` for RLS & Supabase Realtime.
 */
export async function requireVerifiedParticipant(req?: NextRequest): Promise<PortalAuthResult> {
  const supabaseAdmin = getSupabaseAdminClient();
  if (!supabaseAdmin) {
    return {
      ok: false,
      status: 500,
      code: "CONFIG_ERROR",
      error: "Supabase server credentials are not configured.",
    };
  }

  let verifiedUser: User | null = null;

  // Support Authorization: Bearer <jwt> when explicitly passed, otherwise read httpOnly SSR cookies
  const authHeader = req?.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.replace("Bearer ", "").trim();
    const { user } = await getCachedAuthUser(token);
    if (user) {
      verifiedUser = user;
    }
  }

  if (!verifiedUser) {
    const supabaseSSR = await getSupabaseSSRClient();
    const { data: sessionData } = await supabaseSSR.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    if (accessToken) {
      const { user } = await getCachedAuthUser(accessToken);
      if (user) {
        verifiedUser = user;
      }
    }
    if (!verifiedUser) {
      const { data, error } = await supabaseSSR.auth.getUser();
      if (!error && data?.user) {
        verifiedUser = data.user;
      }
    }
  }

  if (!verifiedUser || !verifiedUser.email) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHENTICATED",
      error: "Authentication required. Please sign in to access your HackIEEE portal.",
    };
  }

  const normalizedEmail = verifiedUser.email.toLowerCase().trim();

  // Cached lookup against verified public.registrations (supports personal or college email)
  const { registration: regRow, error: regErr } = await getCachedRegistrationByEmail(normalizedEmail);

  if (regErr) {
    console.error("[Portal Auth] Registration lookup failed:", regErr);
    return {
      ok: false,
      status: 500,
      code: "CONFIG_ERROR",
      error: "Failed to verify participant registration status.",
    };
  }

  if (!regRow) {
    return {
      ok: false,
      status: 403,
      code: "NOT_REGISTERED",
      userEmail: normalizedEmail,
      error: `No HackIEEE 2027 registration was found for ${normalizedEmail}.`,
    };
  }

  // Throttled non-blocking upsert into participant_accounts (once per hour per user)
  void shouldRunThrottledTask(
    CACHE_KEYS.participantAccountSyncMarker(verifiedUser.id),
    CACHE_TTLS.participantAccountSyncSeconds
  ).then((shouldSync) => {
    if (!shouldSync) return;
    supabaseAdmin
      .from("participant_accounts")
      .upsert(
        {
          auth_user_id: verifiedUser.id,
          registration_row_id: regRow.id,
          registration_id: regRow.registration_id,
          primary_email: regRow.email.toLowerCase().trim(),
          last_login_at: new Date().toISOString(),
        },
        { onConflict: "auth_user_id" }
      )
      .then(({ error: linkErr }) => {
        if (linkErr) {
          console.warn("[Portal Auth] participant_accounts link warning:", linkErr.message);
        }
      });
  });

  return {
    ok: true,
    user: verifiedUser,
    registration: regRow,
  };
}
