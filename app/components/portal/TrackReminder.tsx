"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, BrainCircuit, Compass, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { TeamChecklist } from "@/app/components/portal/types";
import { SHOW_ML_LEADERBOARD } from "@/app/lib/leaderboard-view";
import type { SubmissionEligibility } from "@/app/lib/submission-eligibility";

/** Cleared on sign-out so the reminder shows again on the next sign-in. */
export const TRACK_REMINDER_SESSION_KEY = "hackieee-track-reminder-seen:v1";

type ReminderKind = "no-track" | "swe-no-theme" | "ml-no-kaggle" | "ml-unverified";

export function getTrackReminderKind(
  eligibility: SubmissionEligibility,
  checklist: TeamChecklist | null | undefined
): ReminderKind | null {
  if (eligibility.kind === "no-track") return "no-track";
  if (eligibility.kind === "swe-no-theme") return "swe-no-theme";
  if (eligibility.kind === "ml" && checklist?.leaderMissingKaggle) return "ml-no-kaggle";
  if (eligibility.kind === "ml" && checklist?.leaderKaggleUnverified) return "ml-unverified";
  return null;
}

const COPY: Record<ReminderKind, { icon: typeof Compass; title: string; leader: string; member: string }> = {
  "no-track": {
    icon: Compass,
    title: "Your team has not picked a track",
    leader:
      "Choose Software Engineering or the ML challenge so your team knows what to build before 2 January.",
    member:
      "Your team leader still needs to choose Software Engineering or the ML challenge on the Tracks page.",
  },
  "swe-no-theme": {
    icon: Layers,
    title: "Pick your SWE theme",
    leader:
      "Your team is on Software Engineering but has not chosen Healthcare, Sustainability or FinTech. A theme is needed to submit.",
    member:
      "Your team is on Software Engineering, but your leader still needs to choose Healthcare, Sustainability or FinTech.",
  },
  "ml-no-kaggle": {
    icon: BrainCircuit,
    title: "Add the leader's Kaggle ID",
    leader: "The ML challenge runs on Kaggle, so your Kaggle ID is required as team leader.",
    member: "The ML challenge needs your team leader's Kaggle ID. Ask them to add it on the Tracks page.",
  },
  "ml-unverified": {
    icon: BadgeCheck,
    title: "Kaggle ID not verified yet",
    leader: SHOW_ML_LEADERBOARD
      ? "Prove your Kaggle ID is yours so your team can appear on the live leaderboard. It takes about a minute."
      : "The ML track needs proof that your Kaggle ID is yours. It takes about a minute.",
    member:
      "Your team leader still needs to verify their Kaggle ID. Verify yours too if you are part of the Kaggle entry.",
  },
};

function readSeen(): boolean {
  try {
    return window.sessionStorage.getItem(TRACK_REMINDER_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export default function TrackReminder({
  kind,
  isLeader,
  suppressed,
}: {
  kind: ReminderKind | null;
  isLeader: boolean;
  /** True while another dialog (the guide) is open or the user is already on Tracks. */
  suppressed: boolean;
}) {
  const [seen, setSeen] = useState(readSeen);

  const dismiss = () => {
    setSeen(true);
    try {
      window.sessionStorage.setItem(TRACK_REMINDER_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  if (!kind) return null;
  const copy = COPY[kind];
  const Icon = copy.icon;

  return (
    <Dialog open={!seen && !suppressed} onOpenChange={(open) => !open && dismiss()}>
      <DialogContent className="portal-dune sm:max-w-md">
        <div className="flex items-start gap-4 pr-6">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <DialogTitle className="text-base font-semibold">{copy.title}</DialogTitle>
            <DialogDescription className="mt-1.5 text-[13px] leading-relaxed text-[#bfa988]">
              {isLeader ? copy.leader : copy.member}
            </DialogDescription>
          </div>
        </div>
        <p className="mt-5 rounded-lg bg-[#130d09] px-3 py-2 text-xs text-[#8f7f66]">
          This reminder appears each time you sign in until it is done.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" className="h-9 rounded-lg" onClick={dismiss}>
            Later
          </Button>
          <Button asChild className="h-9 rounded-lg" onClick={dismiss}>
            <Link href="/portal/tracks">{kind.startsWith("ml-") ? "Go to Kaggle ID" : isLeader ? "Choose track" : "View tracks"}</Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
