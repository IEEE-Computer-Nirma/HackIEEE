"use client";

import React, { useState } from "react";
import { Users, Compass, Clock, ArrowRight, ArrowLeft, CheckCircle2 } from "lucide-react";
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
    title: "1. Form or Join a Team (1–4 Members)",
    description:
      "You can either create a new team or request to join an open team from the directory. Going solo simply means creating a team of 1.",
    tip: "Invited teammates always accept before joining — nobody is added without consent.",
  },
  {
    icon: Compass,
    title: "2. Select Your Track (ML or SWE)",
    description:
      "Leaders pick ML or SWE in Tracks when available. Only the ML track requires a Kaggle ID (compulsory for the Leader).",
    tip: "SWE teams do not require any Kaggle ID.",
  },
  {
    icon: Clock,
    title: "3. Deadlines & Project Submission",
    description:
      "Roster and track changes remain open until the deadline, followed by final project submission.",
    tip: "You can replay this guide anytime from the Guide button in the header or sidebar.",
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
          <div className="flex items-center gap-3 pt-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-muted text-foreground">
              <Icon className="h-5 w-5" />
            </span>
            <DialogTitle className="text-lg">{current.title}</DialogTitle>
          </div>
          <DialogDescription className="text-sm pt-2 leading-relaxed">
            {current.description}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
          {current.tip}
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
