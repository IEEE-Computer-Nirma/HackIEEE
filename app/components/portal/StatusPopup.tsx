"use client";

import { BellRing, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { STATUS_ICON } from "./NextStepsChecklist";
import StepActions from "./StepActions";
import { teamSizeWord, type Step } from "./next-steps";
import type { ActiveTeamDetails } from "./types";

function Pill({ good, children }: { good: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "rounded-full border px-2.5 py-1 text-xs font-medium",
        good ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300" : "border-[#e2822f]/45 bg-[#e2822f]/12 text-[#f0a868]"
      )}
    >
      {children}
    </span>
  );
}

/** Where someone stands and what is left. Opens with the portal, and from Notifications in the menu. */
export default function StatusPopup({
  steps,
  team,
  open,
  onOpenChange,
}: {
  steps: Step[];
  team: ActiveTeamDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const left = steps.filter((step) => step.remind).length;
  const discord = steps.find((step) => step.key === "discord");
  // The lock line stays after locking, so the leader sees it worked and can undo it.
  const shown = steps.filter((step) => step.remind || (step.key === "lock" && step.status === "done"));
  const teamLocked = steps.some((step) => step.key === "lock" && step.status === "done");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="portal-dune max-h-[88dvh] space-y-4 overflow-y-auto sm:max-w-lg">
        <div className="flex items-start gap-4 pr-6">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]">
            {left ? <BellRing className="h-5 w-5" aria-hidden="true" /> : <CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <DialogTitle className="text-base font-semibold">
              {left ? `${left} ${left === 1 ? "thing" : "things"} left to do` : "You are all set"}
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] leading-relaxed text-[#bfa988]">
              {left ? "This opens every time you visit the portal until everything is done." : "Nothing is waiting for you right now."}
            </DialogDescription>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" aria-label="Your status">
          {team ? (
            <>
              <Pill good>{teamSizeWord(team)}</Pill>
              <Pill good={teamLocked}>{teamLocked ? "Locked" : "Not locked"}</Pill>
            </>
          ) : (
            <Pill good={false}>No team</Pill>
          )}
          {discord && (discord.status === "done" || discord.remind) && (
            <Pill good={discord.status === "done"}>
              {discord.status === "done" ? "Discord verified" : "Discord not verified"}
            </Pill>
          )}
        </div>

        {shown.length > 0 && (
          <ul className="space-y-2">
            {shown.map((step) => (
              <li key={step.key} className="rounded-xl border border-[#3d301f] bg-[#130d09] p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 shrink-0">{STATUS_ICON[step.status]}</span>
                  <div className="min-w-0 space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {step.status === "done" ? "Your team is locked" : step.title}
                      </p>
                      <p className="mt-1 text-[13px] leading-relaxed text-[#bfa988]">{step.detail}</p>
                    </div>
                    <StepActions step={step} onNavigate={() => onOpenChange(false)} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex justify-end">
          <Button type="button" variant="ghost" className="h-9 rounded-lg" onClick={() => onOpenChange(false)}>
            {left ? "Later" : "Close"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
