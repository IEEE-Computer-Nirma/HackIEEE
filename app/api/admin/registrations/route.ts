import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient, getSupabaseServerClient } from "@/app/lib/supabase/server";
import {
  CACHE_KEYS,
  CACHE_TTLS,
  getCachedAdminRegistrations,
  getCachedAdminUser,
  shouldRunThrottledTask,
} from "@/app/lib/db-cache";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabaseAdmin = getSupabaseAdminClient();

    if (!supabaseAdmin) {
      return NextResponse.json(
        {
          success: false,
          error: "Supabase client is not configured on the server. Check environment variables.",
        },
        { status: 500 }
      );
    }

    // 1. Strict Authentication Verification
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized: Missing authentication token. Please sign in with Google.",
        },
        { status: 401 }
      );
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const supabaseUser = getSupabaseServerClient();
    const { data: userData, error: userError } = await supabaseUser.auth.getUser(token);

    if (userError || !userData?.user?.email) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized: Invalid or expired session. Please sign in again.",
        },
        { status: 401 }
      );
    }

    const userEmail = userData.user.email.toLowerCase().trim();

    // 2. Cached Whitelist Verification against admin_users table
    const adminRecord = await getCachedAdminUser(userEmail);

    if (!adminRecord) {
      return NextResponse.json(
        {
          success: false,
          error: `Access Denied: The account "${userEmail}" is not authorized. You must be in the organizer whitelist.`,
          userEmail,
        },
        { status: 403 }
      );
    }

    // Throttled last_login timestamp update (at most once per 15 min per admin)
    void shouldRunThrottledTask(
      CACHE_KEYS.adminLoginMarker(adminRecord.id),
      CACHE_TTLS.adminLoginSyncSeconds
    ).then((shouldUpdate) => {
      if (!shouldUpdate) return;
      supabaseAdmin
        .from("admin_users")
        .update({ last_login: new Date().toISOString() })
        .eq("id", adminRecord.id)
        .then();
    });

    // 3. Query Parameters
    const url = new URL(req.url);
    const search = url.searchParams.get("search")?.trim().toLowerCase();
    const college = url.searchParams.get("college")?.trim();
    const membership = url.searchParams.get("membership")?.trim().toLowerCase();
    const rawLimit = Number.parseInt(url.searchParams.get("limit") || "2000", 10);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 2000;
    const bypassCache = url.searchParams.get("refresh") === "1";

    // 4. Cached Registrations Roster Read (filters applied in memory)
    const { registrations: cachedRows, cacheSource, error } =
      await getCachedAdminRegistrations(bypassCache);

    if (error) {
      console.error("[Admin API] Failed to fetch registrations:", error);
      return NextResponse.json(
        { success: false, error },
        { status: 500 }
      );
    }

    let results = cachedRows;

    if (college) {
      results = results.filter((r) => r.university === college);
    }

    if (membership === "ieee") {
      results = results.filter((r) => Boolean(r.is_ieee_member));
    } else if (membership === "non-ieee") {
      results = results.filter((r) => !r.is_ieee_member);
    } else if (membership === "ieee-cs") {
      results = results.filter((r) => Boolean(r.is_ieee_cs_member));
    }

    // Optional server-side text search across multiple fields
    if (search && results.length > 0) {
      results = results.filter((r) => {
        const text = [
          r.registration_id,
          r.full_name,
          r.email,
          r.college_email || "",
          r.phone,
          r.university,
          r.branch,
        ]
          .join(" ")
          .toLowerCase();
        return text.includes(search);
      });
    }

    results = results.slice(0, limit);

    return NextResponse.json(
      {
        success: true,
        cacheSource,
        admin: {
          email: adminRecord.email,
          fullName: adminRecord.full_name || userData.user.user_metadata?.full_name || "Organizer",
          role: adminRecord.role || "organizer",
        },
        count: results.length,
        registrations: results,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error("[Admin API] Error in registrations handler:", err);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
