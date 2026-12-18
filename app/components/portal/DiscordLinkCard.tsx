"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, ExternalLink, Link2, RefreshCw, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const DISCORD_INVITE_URL = "https://discord.gg/gg6NkB7Kk";

interface DiscordLinkState {
  linked: boolean;
  discordUsername: string | null;
  verifiedAt: string | null;
  code: string | null;
  codeExpiresAt: string | null;
}

export default function DiscordLinkCard() {
  const [state, setState] = useState<DiscordLinkState | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/portal/discord", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load Discord status");
      const data = (await res.json()) as DiscordLinkState;
      setState(data);
    } catch {
      setError("Could not load Discord verification status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleGenerateCode = async () => {
    try {
      setActionLoading(true);
      setError(null);
      const res = await fetch("/api/portal/discord", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate code");
      }
      setState(data as DiscordLinkState);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate code");
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnlink = async () => {
    try {
      setActionLoading(true);
      setError(null);
      const res = await fetch("/api/portal/discord", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to unlink Discord");
      setState({
        linked: false,
        discordUsername: null,
        verifiedAt: null,
        code: null,
        codeExpiresAt: null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to unlink Discord");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopyCommand = async () => {
    if (!state?.code) return;
    await navigator.clipboard.writeText(state.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-border bg-card/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1.5 min-w-0">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-[#f8cf96] shrink-0" />
          <p className="text-sm font-semibold tracking-tight">Discord Verification</p>
          {state?.linked ? (
            <Badge
              variant="outline"
              className="border-emerald-500/40 text-emerald-400 text-[11px]"
            >
              Linked
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[11px] text-muted-foreground">
              Not Linked
            </Badge>
          )}
        </div>

        {loading ? (
          <p className="text-xs text-muted-foreground">Checking Discord link status...</p>
        ) : state?.linked ? (
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>
              Verified as{" "}
              <span className="font-mono text-foreground">@{state.discordUsername}</span>.
              Run <code className="font-mono text-[#f8cf96]">/sync</code> in Discord anytime
              after changing teams or tracks.
            </span>
          </p>
        ) : state?.code ? (
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Copy this verification code and follow the instructions in{" "}
              <span className="font-mono text-foreground">#verify</span> on Discord (expires in 10 min):
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <code className="px-2.5 py-1 rounded bg-background border border-border font-mono text-xs text-[#f8cf96]">
                {state.code}
              </code>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopyCommand}
                className="h-7 text-xs"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? "Copied" : "Copy Code"}</span>
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Generate a one-time code to unlock participant, track, and team leader roles on
            Discord without sharing your email or ID.
          </p>
        )}

        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>

      {!loading && (
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {state?.linked ? (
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
              <Button asChild size="sm" variant="outline">
                <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">
                  <span>Join Discord</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={state?.code ? "outline" : "default"}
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
  );
}
