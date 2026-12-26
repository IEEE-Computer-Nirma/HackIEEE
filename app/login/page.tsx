"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseBrowserClient } from "@/app/lib/supabase/client";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  ShieldAlert,
} from "lucide-react";
import { useAuthNav } from "@/app/components/AuthProvider";
import { FIELD_CLASS } from "@/app/components/portal/form-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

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
  const [showPassword, setShowPassword] = useState(false);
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

  const PasswordToggleIcon = showPassword ? EyeOff : Eye;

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
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-start gap-3.5 px-5 pt-5 sm:px-6 sm:pt-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]">
                <LogIn className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2.5">
                  <h2 className="text-lg font-semibold leading-6 tracking-tight text-foreground">Sign In</h2>
                  <span className="whitespace-nowrap rounded-md border border-[#3d301f] bg-[#130d09] px-2 py-0.5 font-mono text-[11px] text-[#f8cf96]">
                    2027 Edition
                  </span>
                </div>
                <p className="mt-1 text-balance text-[13px] leading-relaxed text-[#bfa988]">
                  Use your registered Google account or portal password.
                </p>
              </div>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <Button
                type="button"
                variant="outline"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || loading}
                className="h-11 w-full gap-2.5 rounded-lg bg-[#130d09] shadow-none hover:bg-[#1f160e]"
              >
                <GoogleIcon />
                <span>{googleLoading ? "Opening Google..." : "Continue with Google"}</span>
              </Button>

              <div className="flex items-center gap-3 text-xs text-[#a08e70]">
                <span className="h-px flex-1 bg-border" />
                Or Email &amp; Password
                <span className="h-px flex-1 bg-border" />
              </div>

              {errorMessage && (
                <Alert variant="destructive">
                  <ShieldAlert className="h-4 w-4" />
                  <AlertTitle>Sign-In Failed</AlertTitle>
                  <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
              )}

              {successMessage && (
                <Alert className="border-[#8fcf9a]/30 bg-[#8fcf9a]/10 text-foreground">
                  <CheckCircle2 className="h-4 w-4 !text-[#8fcf9a]" />
                  <AlertTitle>Success</AlertTitle>
                  <AlertDescription>{successMessage}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handlePasswordSignIn} className="space-y-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="login-email" className="text-[13px] font-medium text-[#d9c7a8]">
                    Registered Email Address
                  </Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8f7f66]" />
                    <Input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@nirmauni.ac.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={cn(FIELD_CLASS, "h-11 pl-9 placeholder:text-[#8f7f66]")}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="login-password" className="text-[13px] font-medium text-[#d9c7a8]">
                    Password
                  </Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8f7f66]" />
                    <Input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={cn(FIELD_CLASS, "h-11 pl-9 pr-11 placeholder:text-[#8f7f66]")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="Show password"
                      aria-pressed={showPassword}
                      className="absolute right-1 top-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-[#8f7f66] hover:bg-[#1d150e] hover:text-[#f8cf96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <PasswordToggleIcon className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="h-11 w-full rounded-lg font-semibold shadow-none"
                >
                  <span>{loading ? "Signing In..." : "Sign In to Portal"}</span>
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </Button>
              </form>

              <div className="flex items-start gap-3 rounded-xl border border-[#3d301f] bg-[#130d09] px-4 py-3.5">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#e2822f]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-foreground">Forgot or first-time password?</p>
                  <p className="mt-0.5 text-pretty text-xs leading-relaxed text-[#bfa988]">
                    External reset emails are disabled.{" "}
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={googleLoading || loading}
                      className="cursor-pointer font-medium text-[#f8cf96] hover:underline"
                    >
                      Sign in with Google
                      <ArrowRight className="ml-1 inline h-3 w-3" aria-hidden="true" />
                    </button>{" "}
                    and update your password anytime inside Profile Settings.
                  </p>
                </div>
              </div>
            </div>

            <p className="text-balance border-t border-border bg-[#130d09] px-5 py-4 text-center text-[13px] text-[#bfa988] sm:px-6">
              {registrationOpen ? (
                <>
                  Haven&apos;t registered yet?{" "}
                  <Link href="/register" className="font-medium text-[#f8cf96] hover:underline">
                    Register for HackIEEE 2027
                  </Link>
                </>
              ) : (
                <span>Registration for HackIEEE 2027 is currently closed.</span>
              )}
            </p>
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
