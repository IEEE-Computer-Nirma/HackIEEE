"use client";

import React, { useState } from "react";
import { Check, CheckCircle2, Copy, ExternalLink, RefreshCw, ShieldCheck, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import DiscordIcon from "@/app/components/portal/DiscordIcon";
import type { DiscordLinkController } from "@/app/components/portal/useDiscordLink";

const DISCORD_INVITE_URL = "https://discord.gg/gg6NkB7Kk";

export default function DiscordLinkCard({ discord }: { discord: DiscordLinkController }) {
  const { state, loading, actionLoading, error, isLinked } = discord;
  const [copied, setCopied] = useState(false);
  const handleGenerateCode = discord.generateCode;
  const handleUnlink = discord.unlink;

  const handleCopyCode = async () => {
    if (!state?.code) return;
    await navigator.clipboard.writeText(state.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      id="discord-verification"
      className={`scroll-mt-24 rounded-2xl border bg-card p-5 sm:p-6 ${
        isLinked ? "border-border" : "border-[#5865F2]/35"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#5865F2]/50 bg-[#5865F2] text-white">
            <DiscordIcon className="h-6 w-6" />
          </div>

          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-semibold tracking-tight text-foreground">
                Discord Verification
              </p>
              {isLinked ? (
                <Badge
                  variant="outline"
                  className="border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-[11px] gap-1"
                >
                  <ShieldCheck className="h-3 w-3" />
                  <span>Linked</span>
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="border-[#5865F2]/40 bg-[#5865F2]/10 text-[#9aa4ff] text-[11px]"
                >
                  Required
                </Badge>
              )}
            </div>

            {loading ? (
              <p className="text-xs text-muted-foreground">Checking Discord link status...</p>
            ) : isLinked ? (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>
                  Verified as{" "}
                  <span className="font-mono font-medium text-foreground">
                    @{state?.discordUsername}
                  </span>
                  . Run <code className="font-mono text-[#f8cf96]">/sync</code> in{" "}
                  <span className="font-mono text-foreground">#portal-support</span> anytime
                  after changing teams or tracks.
                </span>
              </p>
            ) : state?.code ? (
              <div className="space-y-2 pt-0.5">
                <p className="text-xs text-muted-foreground">
                  Copy this verification code and follow the instructions in{" "}
                  <span className="font-mono text-foreground">#verify</span> on Discord
                  (expires in 10 min):
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <code className="px-3 py-1.5 rounded-lg bg-background/90 border border-[#5865F2]/35 font-mono text-xs font-semibold tracking-[0.18em] text-[#f8cf96]">
                    {state.code}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopyCode}
                    className="h-8 text-xs border-border/80"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copied ? "Copied" : "Copy Code"}</span>
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground leading-relaxed max-w-[58ch]">
                Join the official HackIEEE Discord server and link your account to unlock
                participant, track, and team leader channels without sharing your email or ID.
              </p>
            )}

            {error && <p className="text-xs text-destructive pt-0.5">{error}</p>}
          </div>
        </div>

        {!loading && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap sm:pl-2">
            {isLinked ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleUnlink}
                disabled={actionLoading}
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>Unlink</span>
              </Button>
            ) : (
              <>
                <Button
                  asChild
                  size="sm"
                  className="bg-[#5865F2] hover:bg-[#4752C4] text-white border-0 shadow-sm"
                >
                  <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">
                    <DiscordIcon className="h-3.5 w-3.5" />
                    <span>Join Discord</span>
                    <ExternalLink className="h-3 w-3 opacity-80" />
                  </a>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={state?.code ? "outline" : "secondary"}
                  onClick={handleGenerateCode}
                  disabled={actionLoading}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${actionLoading ? "animate-spin" : ""}`} />
                  <span>{state?.code ? "New Code" : "Link Discord"}</span>
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
