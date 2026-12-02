"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, ArrowRight, Loader2, CheckCircle2, ShieldAlert } from "lucide-react";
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

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Unable to send password reset email.");
      }

      setSuccessMessage(data.message);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to send password reset request."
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
            Account Recovery
          </span>
        </div>

        <Card className="rounded-[26px] border-[rgba(248,207,150,0.18)] bg-[#140e0a] text-[#f3e6cf] shadow-2xl">
          <CardHeader className="space-y-2 pb-4">
            <CardTitle className="text-2xl font-bold text-[#f8cf96] tracking-tight">
              Forgot or First-Time Password?
            </CardTitle>
            <CardDescription className="text-[#f3e6cf]/70 text-sm leading-relaxed">
              Enter your registered personal or college email. We&apos;ll send a single-use link to set a new portal password.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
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
                <AlertTitle>Check Your Inbox</AlertTitle>
                <AlertDescription>{successMessage}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label
                  htmlFor="forgot-email"
                  className="text-xs font-mono uppercase tracking-wider text-[#f8cf96]/80"
                >
                  Registered Email Address
                </Label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#f3e6cf]/40 pointer-events-none"
                  />
                  <Input
                    id="forgot-email"
                    type="email"
                    required
                    placeholder="deep@computer.org"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 h-11 rounded-xl bg-white/5 border-white/15 text-white placeholder:text-white/30 focus-visible:ring-[#e2822f]"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold tracking-wide transition-all cursor-pointer"
              >
                {loading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    <span>Send Recovery Link</span>
                    <ArrowRight size={16} className="ml-2" />
                  </>
                )}
              </Button>
            </form>

            <p className="text-center text-xs text-[#f3e6cf]/55 pt-2 border-t border-white/10">
              Remembered it or want instant sign-in?{" "}
              <Link href="/login" className="text-[#f8cf96] hover:underline font-semibold">
                Sign in with Google or Password
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
