"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Eye, EyeOff, ArrowRight, Loader2, CheckCircle2, ShieldAlert } from "lucide-react";
import { getSupabaseBrowserClient } from "@/app/lib/supabase/client";
import { resetPasswordSchema } from "@/app/lib/team-schema";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [sessionReady, setSessionReady] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const verifyRecoverySession = async () => {
      const supabase = getSupabaseBrowserClient();
      const { data } = await supabase.auth.getUser();
      setSessionReady(Boolean(data?.user));
    };
    verifyRecoverySession();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message || "Invalid password.");
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });

      if (error) throw error;

      setSuccessMessage("Password updated successfully! Opening your Participant Portal...");
      setTimeout(() => {
        router.push("/portal");
        router.refresh();
      }, 700);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update password. Please request a fresh recovery link."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-[#0b0906] text-[#f3e6cf] py-16 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between text-xs font-mono text-[#f3e6cf]/60">
          <Link href="/login" className="hover:text-[#f8cf96] transition-colors">
            ← Back to Sign In
          </Link>
          <span className="uppercase tracking-widest text-[#e2822f]">
            Set Password
          </span>
        </div>

        <Card className="rounded-[26px] border-[rgba(248,207,150,0.18)] bg-[#140e0a] text-[#f3e6cf] shadow-2xl">
          <CardHeader className="space-y-2 pb-4">
            <CardTitle className="text-2xl font-bold text-[#f8cf96] tracking-tight">
              Choose a New Password
            </CardTitle>
            <CardDescription className="text-[#f3e6cf]/70 text-sm">
              Set a strong password (at least 8 characters) that you can remember for your HackIEEE 2027 Participant Portal.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {sessionReady === false && (
              <Alert variant="destructive" className="bg-red-950/30 border-red-500/40 text-red-200">
                <ShieldAlert className="h-4 w-4 text-red-300" />
                <AlertTitle>Recovery Session Missing or Expired</AlertTitle>
                <AlertDescription>
                  Please request a fresh password reset link from{" "}
                  <Link href="/forgot-password" className="underline font-semibold text-white">
                    Forgot Password
                  </Link>
                  .
                </AlertDescription>
              </Alert>
            )}

            {errorMessage && (
              <Alert variant="destructive" className="bg-red-950/30 border-red-500/40 text-red-200">
                <ShieldAlert className="h-4 w-4 text-red-300" />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}

            {successMessage && (
              <Alert className="bg-emerald-950/30 border-emerald-500/40 text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <AlertTitle>Password Updated</AlertTitle>
                <AlertDescription>{successMessage}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label
                  htmlFor="new-password"
                  className="text-xs font-mono uppercase tracking-wider text-[#f8cf96]/80"
                >
                  New Password
                </Label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#f3e6cf]/40 pointer-events-none"
                  />
                  <Input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 pr-10 h-11 rounded-xl bg-white/5 border-white/15 text-white placeholder:text-white/30 focus-visible:ring-[#e2822f]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#f3e6cf]/50 hover:text-[#f8cf96] cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="confirm-password"
                  className="text-xs font-mono uppercase tracking-wider text-[#f8cf96]/80"
                >
                  Confirm Password
                </Label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#f3e6cf]/40 pointer-events-none"
                  />
                  <Input
                    id="confirm-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-10 h-11 rounded-xl bg-white/5 border-white/15 text-white placeholder:text-white/30 focus-visible:ring-[#e2822f]"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading || sessionReady === false}
                className="w-full h-11 rounded-xl bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold tracking-wide transition-all cursor-pointer"
              >
                {loading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    <span>Save Password & Continue</span>
                    <ArrowRight size={16} className="ml-2" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
