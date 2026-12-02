import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { isLoginOpen } from "@/app/flags";
import { forgotPasswordSchema } from "@/app/lib/team-schema";
import { checkRateLimit } from "@/app/lib/redis";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { sendPasswordRecoveryEmail } from "@/services/email";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal login is currently closed." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid email address." },
        { status: 400 }
      );
    }

    const inputEmail = parsed.data.email;
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    // Strict rate limiting on both IP and target email to protect SMTP quota & prevent abuse
    const [ipRl, emailRl] = await Promise.all([
      checkRateLimit({ bucket: "reset", identifier: `ip:${clientIp}`, limit: 10, windowSeconds: 900 }),
      checkRateLimit({ bucket: "reset", identifier: `mail:${inputEmail}`, limit: 3, windowSeconds: 900 }),
    ]);

    if (!ipRl.allowed || !emailRl.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many password reset attempts. Please wait a few minutes and try again.",
        },
        { status: 429 }
      );
    }

    // Generic response prevents email enumeration attacks
    const genericOk = NextResponse.json({
      success: true,
      message:
        "If a HackIEEE 2027 registration matches that email, a secure password reset link has been sent.",
    });

    const supabaseAdmin = getSupabaseAdminClient();
    if (!supabaseAdmin) {
      return NextResponse.json({ success: false, error: "Server configuration missing." }, { status: 500 });
    }

    // 1. Verify participant actually exists in public.registrations (personal or college email)
    const { data: regRow, error: regErr } = await supabaseAdmin
      .from("registrations")
      .select("id, registration_id, email, college_email, full_name")
      .or(`email.ilike.${inputEmail},college_email.ilike.${inputEmail}`)
      .limit(1)
      .maybeSingle();

    if (regErr || !regRow) {
      return genericOk;
    }

    const authEmail = regRow.email.toLowerCase().trim();

    // 2. Ensure an auth.users record exists (bridges legacy registrants who have no auth row yet)
    const tempRandomPassword = crypto.randomBytes(24).toString("base64url");
    await supabaseAdmin.auth.admin
      .createUser({
        email: authEmail,
        password: tempRandomPassword,
        email_confirm: true,
        user_metadata: {
          full_name: regRow.full_name,
          registration_id: regRow.registration_id,
        },
      })
      .catch(() => {
        // Already exists — expected for accounts provisioned with password or OAuth
      });

    // 3. Generate single-use Supabase recovery token & send directly via Nodemailer SMTP
    const origin = new URL(req.url).origin;
    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email: authEmail,
      options: {
        redirectTo: `${origin}/auth/callback?next=/reset-password`,
      },
    });

    if (linkErr || !linkData?.properties?.hashed_token) {
      console.error("[Forgot Password] generateLink failed:", linkErr?.message);
      return NextResponse.json(
        { success: false, error: "Could not generate recovery link. Please try Google Sign-In or contact support." },
        { status: 500 }
      );
    }

    const hashedToken = encodeURIComponent(linkData.properties.hashed_token);
    const resetUrl = `${origin}/auth/callback?token_hash=${hashedToken}&type=recovery&next=/reset-password`;

    const mailRes = await sendPasswordRecoveryEmail({
      name: regRow.full_name,
      email: authEmail,
      resetUrl,
    });

    if (!mailRes.success) {
      console.error("[Forgot Password] Email dispatch failed:", mailRes.error);
      return NextResponse.json(
        { success: false, error: "Failed to send reset email right now. Please try again or sign in with Google." },
        { status: 502 }
      );
    }

    return genericOk;
  } catch (err) {
    console.error("[Forgot Password] Unexpected error:", err);
    return NextResponse.json(
      { success: false, error: "Unexpected error processing password reset request." },
      { status: 500 }
    );
  }
}
