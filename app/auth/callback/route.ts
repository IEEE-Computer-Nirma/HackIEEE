import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { isLoginOpen, isRegistrationOpen } from "@/app/flags";
import { sanitizeSupabaseUrl } from "@/app/lib/supabase/server";

export const dynamic = "force-dynamic";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/portal";
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const next = safeNextPath(searchParams.get("next"));
  const isAdminAuth = next.startsWith("/admin");

  // Participant auth route checking
  if (!isAdminAuth) {
    const isRegisterTarget = next.startsWith("/register") || next.startsWith("/registration");
    const isLoginTarget =
      next.startsWith("/login") ||
      next.startsWith("/portal") ||
      next.startsWith("/reset-password");

    const [regOpen, logOpen] = await Promise.all([
      isRegistrationOpen(),
      isLoginOpen(),
    ]);

    if (isRegisterTarget && !regOpen) {
      return NextResponse.redirect(`${origin}/register`);
    }

    if (isLoginTarget && !logOpen) {
      return NextResponse.redirect(`${origin}/`);
    }

    if (!regOpen && !logOpen) {
      return NextResponse.redirect(`${origin}/`);
    }
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (code || (tokenHash && type)) {
    const supabaseUrl = sanitizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    const response = NextResponse.redirect(`${origin}${next}`);

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return response;
      }
      console.error("[Auth Callback] Code exchange error:", error.message);
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      if (!error) {
        return response;
      }
      console.error("[Auth Callback] OTP verify error:", error.message);
    }
  }

  return NextResponse.redirect(
    `${origin}${isAdminAuth ? "/admin?error=auth_failed" : "/login?error=auth_failed"}`
  );
}
