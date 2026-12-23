"use client";

import React, { useState } from "react";
import { BadgeCheck, Check, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { FIELD_CLASS } from "@/app/components/portal/form-styles";
import { useKaggleLink } from "@/app/components/portal/useKaggleLink";
import { SHOW_ML_LEADERBOARD } from "@/app/lib/leaderboard-view";
import { KAGGLE_USERNAME_REGEX } from "@/app/lib/team-schema";
import { cn } from "@/lib/utils";

function formatClock(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#4d3d28] bg-[#1d150e] font-mono text-[11px] text-[#f8cf96]"
      >
        {n}
      </span>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5">
        <p className="text-[13px] font-medium leading-snug text-foreground">{title}</p>
        {children}
      </div>
    </li>
  );
}

/** Lets a participant prove that a Kaggle account is theirs by putting a one-time code in its bio. */
export default function KaggleVerifyCard({
  savedUsername,
  isLeader,
  isLocked,
  onVerified,
}: {
  /** The ID already typed for this team, offered as the starting point. */
  savedUsername: string;
  isLeader: boolean;
  isLocked: boolean;
  onVerified: () => Promise<void> | void;
}) {
  const { state, busy, error, setError, start, check } = useKaggleLink();
  const [draft, setDraft] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  const username = draft ?? state?.pendingUsername ?? savedUsername;
  const showCode = Boolean(state?.code) && !editing;
  const showVerified = Boolean(state?.verifiedUsername) && !editing && !state?.code;

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = username.trim();
    if (!clean) return setError("Enter your Kaggle ID.");
    if (!KAGGLE_USERNAME_REGEX.test(clean)) {
      return setError("A Kaggle ID only has letters, numbers, hyphens and underscores.");
    }
    if (await start(clean)) {
      setEditing(false);
      setDraft(null);
    }
  };

  const handleCheck = async () => {
    const next = await check();
    if (!next) return;
    toast.success(`${next.verifiedUsername} is verified as your Kaggle ID.`);
    await onVerified();
  };

  const handleCopy = async () => {
    if (!state?.code) return;
    try {
      await navigator.clipboard.writeText(state.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the code and copy it by hand.");
    }
  };

  return (
    <div id="kaggle-verification" className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h3 className="text-sm font-semibold text-foreground">Your Kaggle ID</h3>

      {!state ? (
        error ? null : (
          <div className="mt-4 space-y-2" aria-label="Loading your Kaggle verification">
            <Skeleton className="h-4 w-2/3 bg-[#1f170f]" />
            <Skeleton className="h-10 w-full bg-[#1f170f]" />
          </div>
        )
      ) : !state.available ? (
        <p className="mt-1 text-[13px] leading-relaxed text-[#bfa988]">
          Verification opens soon. Come back here to prove your Kaggle ID is yours.
        </p>
      ) : showVerified ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-sm">
            <BadgeCheck className="h-5 w-5 shrink-0 text-[#8fcf9a]" aria-hidden="true" />
            <span className="truncate font-mono text-foreground">{state.verifiedUsername}</span>
            <span className="shrink-0 text-[13px] text-[#8fcf9a]">Verified</span>
          </p>
          {!isLocked && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 rounded-lg"
              onClick={() => {
                setDraft("");
                setEditing(true);
              }}
            >
              Use a different ID
            </Button>
          )}
        </div>
      ) : showCode ? (
        <>
          <p className="mt-1 text-[13px] leading-relaxed text-[#bfa988]">
            Prove that <span className="font-mono text-foreground">{state.pendingUsername}</span> is yours. It takes
            about a minute.
            {state.verifiedUsername && ` Until then, ${state.verifiedUsername} stays your verified ID.`}
          </p>
          <ol className="mt-5 space-y-5">
            <Step n={1} title="Copy this code">
              <div className="flex flex-wrap items-center gap-2">
                <code className="select-all rounded-lg border border-[#4d3d28] bg-[#120d09] px-3 py-2 font-mono text-[13px] tracking-wide text-[#f8cf96]">
                  {state.code}
                </code>
                <Button type="button" size="sm" variant="outline" className="h-9 rounded-lg" onClick={handleCopy}>
                  {copied ? <Check className="h-3.5 w-3.5 text-[#8fcf9a]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </Step>
            <Step n={2} title="Paste it at the very start of your Kaggle bio and save">
              <Button asChild size="sm" variant="outline" className="h-9 rounded-lg">
                <a
                  href={`https://www.kaggle.com/${encodeURIComponent(state.pendingUsername ?? "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open my Kaggle profile
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            </Step>
            <Step n={3} title="Come back and verify">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="h-9 rounded-lg"
                  disabled={busy !== null}
                  onClick={handleCheck}
                >
                  {busy === "check" ? "Checking Kaggle..." : "Verify my ID"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-9 rounded-lg"
                  disabled={busy !== null}
                  onClick={() => {
                    setError(null);
                    setEditing(true);
                  }}
                >
                  Change ID
                </Button>
              </div>
            </Step>
          </ol>
          <p className="mt-5 text-xs leading-relaxed text-[#8f7f66]">
            The code works until {formatClock(state.codeExpiresAt)}. Once you are verified you can remove it from your
            bio.
          </p>
        </>
      ) : (
        <>
          <p className="mt-1 text-[13px] leading-relaxed text-[#bfa988]">
            {isLeader
              ? SHOW_ML_LEADERBOARD
                ? "Your team needs a verified Kaggle ID from you to appear on the leaderboard."
                : "The ML track needs a verified Kaggle ID from you as team leader."
              : "Verify yours if you are part of your team's Kaggle entry. Everyone in that entry must be verified."}
          </p>
          <form onSubmit={handleStart} className="mt-4 space-y-2">
            <Label htmlFor="kaggle-id" className="text-[13px] text-[#d9c7a8]">
              Kaggle ID
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="kaggle-id"
                value={username}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="your-kaggle-id"
                maxLength={60}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={busy !== null || (isLocked && !savedUsername)}
                aria-describedby="kaggle-id-help"
                className={cn(FIELD_CLASS, "font-mono sm:flex-1")}
              />
              <Button type="submit" className="h-10 rounded-lg" disabled={busy !== null || (isLocked && !savedUsername)}>
                {busy === "start" ? "Checking Kaggle..." : "Get my code"}
              </Button>
              {editing && (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-10 rounded-lg"
                  disabled={busy !== null}
                  onClick={() => {
                    setError(null);
                    setDraft(null);
                    setEditing(false);
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
            <p id="kaggle-id-help" className="text-xs text-[#8f7f66]">
              The name after kaggle.com/ in your profile link.
            </p>
          </form>
        </>
      )}

      {error && (
        <p role="alert" className="mt-4 text-[13px] leading-relaxed text-[#f4a58c]">
          {error}
        </p>
      )}
    </div>
  );
}
