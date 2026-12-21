"use client";

import React, { useState } from "react";
import { Users, Compass, Clock, ArrowRight, ArrowLeft, CheckCircle2, ExternalLink } from "lucide-react";
import DiscordIcon from "@/app/components/portal/DiscordIcon";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

interface TutorialModalProps {
  open: boolean;
  onDismiss: () => void;
}

const STEPS = [
  {
    icon: Users,
    isDiscord: false,
    title: "1. Form or Join a Team (1–4 Members)",
    description:
      "You can either create a new team or request to join an open team from the directory. Going solo simply means creating a team of 1.",
    tip: "Invited teammates always accept before joining — nobody is added without consent.",
    where: "Overview, then Create a Team or Join a Team",
  },
  {
    icon: Compass,
    isDiscord: false,
    title: "2. Select Your Track (ML or SWE)",
    description:
      "Leaders pick ML or SWE in Tracks when available. Only the ML track requires a Kaggle ID (compulsory for the Leader).",
    tip: "SWE teams do not require any Kaggle ID.",
    where: "Tracks page (team leader)",
  },
  {
    icon: null,
    isDiscord: true,
    title: "3. Join & Verify on Discord (Mandatory)",
    description:
      "Every participant must join the HackIEEE Discord server and link their account using the Discord Verification card on the Portal Overview.",
    tip: "Generate your one-time code, run /verify in #verify, and use /sync in #portal-support if you change your team or track.",
    where: "Discord Verification card on Overview",
  },
  {
    icon: Clock,
    isDiscord: false,
    title: "4. Deadlines & Project Submission",
    description:
      "Roster and track changes remain open until organizers lock them, followed by final project submission.",
    tip: "You can replay this guide anytime from the Guide button in the header or sidebar.",
    where: "Submissions page (any team member can submit)",
  },
] as const;

export default function TutorialModal({ open, onDismiss }: TutorialModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const current = STEPS[stepIndex];
  const Icon = current.icon;
  const progressValue = ((stepIndex + 1) / STEPS.length) * 100;

  const handleClose = () => {
    setStepIndex(0);
    onDismiss();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) handleClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Quick Guide &bull; Step {stepIndex + 1} of {STEPS.length}
            </span>
          </div>
          <Progress value={progressValue} className="h-1.5 mt-2" />
          <ol className="flex items-center gap-1.5 pt-2" aria-label="Guide steps">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <button
                  type="button"
                  onClick={() => setStepIndex(i)}
                  aria-current={i === stepIndex ? "step" : undefined}
                  aria-label={`Go to step ${i + 1}`}
                  className={`h-7 min-w-7 rounded-md border px-2 font-mono text-[11px] ${
                    i === stepIndex
                      ? "border-[#f8cf96] bg-[#f8cf96] text-[#1e140a]"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {i + 1}
                </button>
              </li>
            ))}
          </ol>
          <div className="flex items-center gap-3 pt-3">
            {current.isDiscord ? (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#5865F2]/40 bg-[#5865F2] text-white">
                <DiscordIcon className="h-5 w-5" />
              </span>
            ) : (
              Icon && (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-muted text-foreground">
                  <Icon className="h-5 w-5" />
                </span>
              )
            )}
            <DialogTitle className="text-lg">{current.title}</DialogTitle>
          </div>
          <DialogDescription className="text-sm pt-2 leading-relaxed">
            {current.description}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground space-y-2">
          <p>{current.tip}</p>
          <p>
            <span className="font-mono uppercase tracking-wider text-[10px]">Where:</span>{" "}
            <span className="text-foreground">{current.where}</span>
          </p>
          {current.isDiscord && (
            <a
              href="https://discord.gg/gg6NkB7Kk"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[#8b96ff] hover:text-[#a8b0ff] transition-colors"
            >
              <span>Open HackIEEE Discord Server</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <DialogFooter className="flex-row items-center justify-between sm:justify-between gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={handleClose}>
            Skip
          </Button>
          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </Button>
            )}
            {stepIndex < STEPS.length - 1 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))}
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button type="button" size="sm" onClick={handleClose}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Got it
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
