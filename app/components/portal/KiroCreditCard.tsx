"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Check, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { KiroStatus } from "@/src/dao/kiro-dao";

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

/** One Kiro credit link per participant, first come first served. Hidden until claiming opens. */
export default function KiroCreditCard() {
  const [status, setStatus] = useState<KiroStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(
    () =>
      fetch("/api/portal/kiro", { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) throw new Error();
          setStatus((await res.json()) as KiroStatus);
          setError(null);
        })
        .catch(() => setError("Could not load Kiro credits. Please refresh the page.")),
    []
  );

  // Coming back to the tab checks again, so nobody has to reload when claiming opens.
  const claimed = Boolean(status?.link);
  useEffect(() => {
    if (claimed) return;
    void load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [claimed, load]);

  const handleClaim = async () => {
    setClaiming(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/kiro", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatus((prev) => prev && { ...prev, link: data.link, claimedAt: data.claimedAt });
    } catch (err) {
      await load();
      setError((err instanceof Error && err.message) || "Could not claim a link. Please try again.");
    } finally {
      setClaiming(false);
    }
  };

  const handleCopy = async () => {
    if (!status?.link) return;
    try {
      await navigator.clipboard.writeText(status.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the link and copy it by hand.");
    }
  };

  if (!error && !status?.link && !status?.open) return null;
  const canClaim = status && !status.link && status.open && status.remaining > 0;

  return (
    <section
      aria-labelledby="kiro-credits-title"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-start gap-3.5">
          <Image src="/collab/kiro-logo.svg" alt="" width={44} height={44} className="shrink-0" />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="kiro-credits-title" className="text-sm font-semibold tracking-tight text-foreground">
                Kiro credits
              </h2>
              {status?.link && (
                <Badge
                  variant="outline"
                  className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-[11px] text-emerald-400"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Claimed
                </Badge>
              )}
            </div>

            {status?.link ? (
              <>
                <code className="block w-fit max-w-full break-all rounded-lg border border-border bg-background/90 px-3 py-1.5 font-mono text-xs text-[#f8cf96]">
                  {status.link}
                </code>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {status.claimedAt && `Claimed on ${formatWhen(status.claimedAt)}. `}
                  This link is only for you, so please do not share it.
                </p>
              </>
            ) : status ? (
              <p className="max-w-[58ch] text-xs leading-relaxed text-muted-foreground">
                {status.remaining === 0 ? (
                  "All links have been claimed."
                ) : (
                  <>
                    One link per participant, first come, first served.{" "}
                    {status.open ? (
                      <span className="font-medium text-[#f8cf96]">
                        {status.remaining} {status.remaining === 1 ? "link" : "links"} left.
                      </span>
                    ) : (
                      "Claiming is not open right now."
                    )}
                  </>
                )}
              </p>
            ) : null}

            {error && (canClaim || !status) && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </div>
        </div>

        {status?.link ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={handleCopy}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Copy link"}</span>
            </Button>
            <Button asChild size="sm">
              <a href={status.link} target="_blank" rel="noopener noreferrer">
                <span>Open Kiro</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </Button>
          </div>
        ) : (
          canClaim && (
            <Button type="button" size="sm" className="shrink-0" onClick={handleClaim} disabled={claiming}>
              {claiming ? "Claiming..." : "Claim my link"}
            </Button>
          )
        )}
      </div>
    </section>
  );
}
