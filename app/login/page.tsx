"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseBrowserClient } from "@/app/lib/supabase/client";
import { ArrowRight, Lock, Mail, ShieldAlert, CheckCircle2, ArrowLeft, KeyRound } from "lucide-react";
import { useAuthNav } from "@/app/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        fill="#EA4335"
      />
    </svg>
  );
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { registrationOpen } = useAuthNav();
  const errorParam = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    errorParam === "auth_failed" ? "Authentication was cancelled or failed. Please try again." : null
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    try {
      setGoogleLoading(true);
      setErrorMessage(null);
      const supabase = getSupabaseBrowserClient();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/auth/callback?next=/portal`,
        },
      });
      if (error) throw error;
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Failed to sign in with Google";
      setErrorMessage(errorMsg);
      setGoogleLoading(false);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        if (error.message.toLowerCase().includes("invalid login credentials")) {
          throw new Error(
            "Invalid email or password. Make sure you use the email you registered with, or sign in directly with Google."
          );
        }
        throw error;
      }

      setSuccessMessage("Verified. Opening Participant Portal...");
      router.push("/portal");
      router.refresh();
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error
          ? err.message
          : "Invalid credentials. Please verify your registration email and password.";
      setErrorMessage(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto">
      <div className="mb-4 md:mb-0 md:absolute md:top-5 md:left-6 z-10">
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-9 gap-2 border-[#f8cf96]/22 bg-[#140e0a] text-[#f3e6cf] hover:bg-[#1f160e] hover:border-[#f8cf96]/40 hover:text-[#f8cf96]"
        >
          <Link href="/">
            <ArrowLeft className="h-4 w-4 text-[#e2822f]" />
            <span>Home</span>
          </Link>
        </Button>
      </div>

      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
        {/* Left Architectural Editorial Dossier */}
        <section className="lg:col-span-6 space-y-5">
          <div className="space-y-2.5">
            <h1 className="font-display text-4xl sm:text-5xl tracking-[0.04em] text-[#f8cf96] leading-[1.08]">
              HACKieee
            </h1>

            <p className="text-lg sm:text-xl font-medium tracking-tight text-[#f3e6cf]">
              Participants &amp; Team Formation Portal
            </p>

            <p className="text-sm leading-relaxed text-[#f3e6cf]/72 max-w-[46ch]">
              Sign in to the HackIEEE 2027 Participants Portal using the email from your
              registration. Create or join a team, select your competition track, and update your
              profile details before team formation closes.
            </p>
          </div>

          <dl className="border-t border-b border-[#f8cf96]/14 divide-y divide-[#f8cf96]/12 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="font-mono uppercase tracking-[0.14em] text-[#f3e6cf]/55">
                Team Size
              </dt>
              <dd className="font-medium text-[#f3e6cf]">Up to 4 Registered Members</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="font-mono uppercase tracking-[0.14em] text-[#f3e6cf]/55">
                Tracks
              </dt>
              <dd className="font-medium text-[#f3e6cf]">
                Machine Learning &amp; Software Engineering
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="font-mono uppercase tracking-[0.14em] text-[#f3e6cf]/55">
                Sign-In Options
              </dt>
              <dd className="font-medium text-[#f3e6cf]">
                Google OAuth or Registered Password
              </dd>
            </div>
          </dl>
        </section>

        {/* Right Sign-In Card */}
        <section className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto lg:mr-0">
          <div className="rounded-2xl border border-[#f8cf96]/22 bg-[#1a140e] p-1.5 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
              <div className="rounded-[calc(1rem-0.375rem)] border border-[#f8cf96]/12 bg-[#120d09] p-5 sm:p-6 space-y-3.5">
                <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[#f8cf96]/12">
                <div className="space-y-0.5">
                  <h2 className="text-2xl font-semibold tracking-tight text-[#f3e6cf]">
                    Sign In
                  </h2>
                  <p className="text-xs text-[#f3e6cf]/65">
                    Use your registered Google account or portal password.
                  </p>
                </div>
                <span className="rounded-md border border-[#f8cf96]/20 bg-[#1a140e] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#f8cf96]">
                  2027 Edition
                </span>
              </div>

            <Button
              type="button"
              variant="outline"
              onClick={handleGoogleSignIn}
              disabled={googleLoading || loading}
              className="w-full h-10 border-[#f8cf96]/20 bg-[#18110c] text-[#f3e6cf] hover:bg-[#221911] hover:border-[#f8cf96]/40 hover:text-[#f8cf96]"
            >
              <GoogleIcon />
              <span>{googleLoading ? "Opening Google..." : "Continue with Google"}</span>
            </Button>

            <div className="relative flex items-center justify-center py-0.5">
              <div className="w-full border-t border-[#f8cf96]/14" />
              <span className="absolute bg-[#120d09] px-3 text-[10px] uppercase font-mono tracking-[0.18em] text-[#f3e6cf]/50">
                Or Email &amp; Password
              </span>
            </div>

            {errorMessage && (
              <Alert variant="destructive">
                <ShieldAlert className="h-4 w-4" />
                <AlertTitle>Sign-In Failed</AlertTitle>
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}

            {successMessage && (
              <Alert className="border-[#f8cf96]/30 bg-[#1d150e] text-[#f3e6cf]">
                <CheckCircle2 className="h-4 w-4 text-[#f8cf96]" />
                <AlertTitle>Success</AlertTitle>
                <AlertDescription>{successMessage}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handlePasswordSignIn} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="login-email" className="text-xs text-[#f3e6cf]/85">
                  Registered Email Address
                </Label>
                <div className="relative">
                  <Mail className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#f3e6cf]/45 pointer-events-none" />
                  <Input
                    id="login-email"
                    type="email"
                    required
                    placeholder="you@nirmauni.ac.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-9 pl-9 bg-[#0b0906] border-[#f8cf96]/18 text-[#f3e6cf] placeholder:text-[#f3e6cf]/35"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="login-password" className="text-xs text-[#f3e6cf]/85">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#f3e6cf]/45 pointer-events-none" />
                  <Input
                    id="login-password"
                    type="password"
                    required
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-9 pl-9 bg-[#0b0906] border-[#f8cf96]/18 text-[#f3e6cf] placeholder:text-[#f3e6cf]/35"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full h-9 bg-[#f8cf96] text-[#1d130a] hover:bg-[#fad9ad] font-semibold"
              >
                <span>{loading ? "Signing In..." : "Sign In to Portal"}</span>
                {!loading && <ArrowRight className="h-4 w-4" />}
              </Button>
            </form>

            <div className="rounded-lg border border-[#f8cf96]/14 bg-[#18110c] px-3 py-2 text-xs">
              <div className="flex items-start gap-2 text-[#f3e6cf]/78">
                <KeyRound className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#e2822f]" />
                <p className="leading-snug">
                  <strong className="text-[#f3e6cf]">Forgot or first-time password?</strong>{" "}
                  External reset emails are disabled.{" "}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading || loading}
                    className="font-medium text-[#f8cf96] hover:underline cursor-pointer"
                  >
                    Sign in with Google →
                  </button>{" "}
                  and update your password anytime inside Profile Settings.
                </p>
              </div>
            </div>

            <p className="text-center text-xs text-[#f3e6cf]/60 pt-2.5 border-t border-[#f8cf96]/12">
              {registrationOpen ? (
                <>
                  Haven&apos;t registered yet?{" "}
                  <Link href="/register" className="text-[#f8cf96] hover:underline font-medium">
                    Register for HackIEEE 2027
                  </Link>
                </>
              ) : (
                <span>Registration for HackIEEE 2027 is currently closed.</span>
              )}
            </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="portal-dune relative min-h-[100dvh] w-full bg-[#0b0906] text-[#f3e6cf] px-6 sm:px-10 lg:px-14 py-4 flex items-center justify-center">
      <Suspense fallback={<div className="text-sm font-mono text-[#f3e6cf]/60">Loading portal sign-in...</div>}>
        <LoginFormContent />
      </Suspense>
    </main>
  );
}
