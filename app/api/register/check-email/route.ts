import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { isRegistrationOpen } from "@/app/flags";
import {
  CACHE_TTLS,
  getCachedRegistrationByEmail,
} from "@/app/lib/db-cache";
import { checkRateLimit } from "@/app/lib/redis";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const active = await isRegistrationOpen();
  if (!active) {
    return NextResponse.json(
      {
        error: "HackIEEE registrations are currently closed.",
      },
      { status: 404 }
    );
  }

  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    const rl = await checkRateLimit({
      bucket: "check-email",
      identifier: `ip:${clientIp}`,
      limit: 30,
      windowSeconds: 60,
    });

    if (!rl.allowed) {
      return NextResponse.json(
        {
          exists: false,
          conflicts: { personalEmail: false, collegeEmail: false },
          error: "Too many email checks. Please wait a moment.",
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawPersonal =
      typeof body.personalEmail === "string" ? body.personalEmail.trim().toLowerCase() : "";
    const rawCollege =
      typeof body.collegeEmail === "string" ? body.collegeEmail.trim().toLowerCase() : "";

    if (!rawPersonal && !rawCollege) {
      return NextResponse.json({
        exists: false,
        conflicts: { personalEmail: false, collegeEmail: false },
      });
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      // If Supabase client is not available, allow continuation
      return NextResponse.json({
        exists: false,
        conflicts: { personalEmail: false, collegeEmail: false },
        warning: "Database verification unavailable",
      });
    }

    const [personalRes, collegeRes] = await Promise.all([
      rawPersonal
        ? getCachedRegistrationByEmail(rawPersonal, {
            cacheNegativeSeconds: CACHE_TTLS.registrationNegativeSeconds,
          })
        : Promise.resolve({ registration: null }),
      rawCollege
        ? getCachedRegistrationByEmail(rawCollege, {
            cacheNegativeSeconds: CACHE_TTLS.registrationNegativeSeconds,
          })
        : Promise.resolve({ registration: null }),
    ]);

    const personalConflict = Boolean(personalRes.registration);
    const collegeConflict = Boolean(collegeRes.registration);
    const exists = personalConflict || collegeConflict;

    return NextResponse.json({
      exists,
      conflicts: {
        personalEmail: personalConflict,
        collegeEmail: collegeConflict,
      },
      message: exists
        ? "This email, or this particular email ID, is already being used for registration."
        : null,
    });
  } catch (err: unknown) {
    console.error("[Check Email API] Unexpected error:", err);
    return NextResponse.json(
      {
        exists: false,
        conflicts: { personalEmail: false, collegeEmail: false },
        error: "Failed to verify email availability",
      },
      { status: 500 }
    );
  }
}
