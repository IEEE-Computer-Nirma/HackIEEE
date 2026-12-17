import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { checkRateLimit } from "@/app/lib/redis";
import { getSupabaseAdminClient, getSupabaseServerClient } from "@/app/lib/supabase/server";
import { changePasswordSchema } from "@/app/lib/team-schema";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const rl = await checkRateLimit({
    bucket: "reset",
    identifier: `pwchange:${auth.user.id}`,
    limit: 8,
    windowSeconds: 900,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: "Too many password update attempts. Please wait a few minutes and try again.",
      },
      { status: 429 }
    );
  }

  const supabaseAdmin = getSupabaseAdminClient();
  if (!supabaseAdmin) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid password input.",
      },
      { status: 400 }
    );
  }

  const providers = Array.isArray(auth.user.app_metadata?.providers)
    ? (auth.user.app_metadata.providers as string[])
    : [];
  const identities = Array.isArray(auth.user.identities) ? auth.user.identities : [];
  const hasPassword =
    providers.includes("email") || identities.some((id) => id.provider === "email");

  if (hasPassword) {
    const currentPassword = parsed.data.currentPassword || "";
    if (!currentPassword) {
      return NextResponse.json(
        { success: false, error: "Please enter your current password first." },
        { status: 400 }
      );
    }

    const userEmail = auth.user.email?.toLowerCase().trim();
    if (!userEmail) {
      return NextResponse.json(
        { success: false, error: "Unable to verify account email." },
        { status: 400 }
      );
    }

    const verifyClient = getSupabaseServerClient();
    const { error: verifyErr } = await verifyClient.auth.signInWithPassword({
      email: userEmail,
      password: currentPassword,
    });

    if (verifyErr) {
      return NextResponse.json(
        { success: false, error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    if (parsed.data.newPassword === currentPassword) {
      return NextResponse.json(
        { success: false, error: "New password must be different from your current password." },
        { status: 400 }
      );
    }
  }

  const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(auth.user.id, {
    password: parsed.data.newPassword,
  });

  if (updateErr) {
    console.error("[Portal Password API] Failed to update password:", updateErr);
    return NextResponse.json(
      { success: false, error: "Could not update the password right now. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    hasPassword: true,
    message: hasPassword
      ? "Password changed successfully."
      : "Portal password set successfully. You can now sign in with email and password.",
  });
}
