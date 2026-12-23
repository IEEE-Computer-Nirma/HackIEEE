"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  BrainCircuit,
  Compass,
  Hammer,
  ExternalLink,
  FolderGit2,
  Info,
  MapPin,
  Users,
} from "lucide-react";
import DiscordIcon from "@/app/components/portal/DiscordIcon";
import { SHOW_ML_LEADERBOARD } from "@/app/lib/leaderboard-view";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface TutorialModalProps {
  open: boolean;
  onDismiss: () => void;
}

interface StepRow {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  label: string;
  text: string;
  emphasis?: boolean;
}

interface GuideStep {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean | "true" | "false" }> | null;
  isDiscord: boolean;
  label: string;
  caption: string;
  title: string;
  description: string;
  rows: StepRow[];
  closing?: string;
}

const where = (text: string): StepRow => ({ icon: MapPin, label: "Where", text, emphasis: true });
const note = (text: string): StepRow => ({ icon: Info, label: "Note", text });

const STEPS: GuideStep[] = [
  {
    icon: Users,
    isDiscord: false,
    label: "Form or join a team",
    caption: "1–4 members",
    title: "Form or Join a Team (1–4 Members)",
    description:
      "You can either create a new team or request to join an open team from the directory. Going solo simply means creating a team of 1.",
    rows: [where("Overview, then Create a Team or Join a Team"), note("Invited teammates always accept before joining — nobody is added without consent.")],
  },
  {
    icon: Compass,
    isDiscord: false,
    label: "Select your track",
    caption: "ML or SWE",
    title: "Select Your Track (ML or SWE)",
    description:
      "Leaders pick ML or SWE in Tracks when available. Only the ML track requires a Kaggle ID, which each person verifies as their own.",
    rows: [where("Tracks page (team leader)"), note("SWE teams do not require any Kaggle ID.")],
  },
  {
    icon: Hammer,
    isDiscord: false,
    label: "Build your project",
    caption: "Until 2 Jan",
    title: "Build Your Project (Until 2 January)",
    description:
      "Once your team is formed and your track is selected, start building. You can work on your project until 2 January 2027. Submissions open on 3 January.",
    rows: [
      {
        icon: FolderGit2,
        label: "SWE",
        text: "Create a public GitHub repository and start development. When submissions open on 3 January, you submit this repository.",
        emphasis: true,
      },
      {
        icon: BrainCircuit,
        label: "ML",
        text: `Verify your Kaggle ID on the Tracks page, then build and submit on Kaggle.${
          SHOW_ML_LEADERBOARD ? " Follow your rank on the Leaderboard page." : ""
        }`,
        emphasis: true,
      },
    ],
    closing: "That's all. Good luck!",
  },
  {
    icon: null,
    isDiscord: true,
    label: "Verify on Discord",
    caption: "Mandatory",
    title: "Join & Verify on Discord (Mandatory)",
    description:
      "Every participant must join the HackIEEE Discord server and link their account using the Discord Verification card on the Portal Overview.",
    rows: [where("Discord Verification card on Overview"), note("Generate your one-time code, run /verify in #verify, and use /sync in #portal-support if you change your team or track.")],
  },
  {
    icon: Clock,
    isDiscord: false,
    label: "Submit your project",
    caption: "Opens 3 Jan",
    title: "Submit Your Project (Opens 3 January)",
    description:
      "Project submissions go live on 3 January 2027. Roster and track changes remain open until organizers lock them.",
    rows: [where("Submissions page (any team member can submit)"), note("You can replay this guide anytime from the Guide button in the header or sidebar.")],
  },
]

const TITLE_ID = "portal-guide-title";
const DESCRIPTION_ID = "portal-guide-description";

function StepMarker({ index, state }: { index: number; state: "done" | "current" | "upcoming" }) {
  if (state === "done") {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f8cf96] text-[#1e140a]">
        <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] ${
        state === "current"
          ? "border-[#f8cf96] text-[#f8cf96]"
          : "border-[#3d301f] text-[#8f7f66]"
      }`}
    >
      {index + 1}
    </span>
  );
}

export default function TutorialModal({ open, onDismiss }: TutorialModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const isLast = stepIndex === STEPS.length - 1;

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
      <DialogContent
        aria-labelledby={TITLE_ID}
        aria-describedby={DESCRIPTION_ID}
        className="max-w-3xl p-0 overflow-hidden"
      >
        <div className="grid md:grid-cols-[232px_1fr]">
          {/* Step rail */}
          <nav
            aria-label="Guide steps"
            className="hidden md:flex flex-col gap-6 bg-[#120c08] px-4 py-6"
          >
            <div className="px-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e2822f]">
                Getting started
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">Portal guide</p>
            </div>
            <ol className="flex flex-col gap-1">
              {STEPS.map((step, i) => {
                const state = i < stepIndex ? "done" : i === stepIndex ? "current" : "upcoming";
                return (
                  <li key={step.label}>
                    <button
                      type="button"
                      onClick={() => setStepIndex(i)}
                      aria-current={state === "current" ? "step" : undefined}
                      className={`flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left ${
                        state === "current" ? "bg-[#1d150e]" : "hover:bg-[#1a130d]"
                      }`}
                    >
                      <StepMarker index={i} state={state} />
                      <span className="min-w-0">
                        <span
                          className={`block truncate text-sm ${
                            state === "current"
                              ? "font-medium text-foreground"
                              : state === "done"
                                ? "text-[#bfa988]"
                                : "text-[#8f7f66]"
                          }`}
                        >
                          {step.label}
                        </span>
                        <span className="block text-xs text-[#8f7f66]">{step.caption}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="mt-auto px-2 text-xs text-[#8f7f66]">
              Replay anytime from <span className="text-[#bfa988]">Guide</span>.
            </p>
          </nav>

          {/* Step panel */}
          <div className="flex flex-col p-6 sm:p-8 md:min-h-[420px]">
            {/* Compact progress for small screens, where the rail is hidden */}
            <div className="mb-6 mr-8 flex gap-1.5 md:hidden" aria-hidden="true">
              {STEPS.map((step, i) => (
                <span
                  key={step.label}
                  className={`h-1 flex-1 rounded-full ${i <= stepIndex ? "bg-[#f8cf96]" : "bg-[#3d301f]"}`}
                />
              ))}
            </div>

            {/* All steps share one grid cell, so the panel keeps the height of the longest step. */}
            <div className="grid flex-1">
              {STEPS.map((step, i) => {
                const active = i === stepIndex;
                const StepIcon = step.icon;
                return (
                  <section
                    key={step.label}
                    aria-hidden={active ? undefined : true}
                    className={`[grid-area:1/1] flex flex-col ${active ? "" : "invisible"}`}
                  >
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#8f7f66]">
                      Step {i + 1} of {STEPS.length}
                    </p>

                    <div className="mt-4 flex items-start gap-4">
                      {step.isDiscord ? (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#8b96ff]/50 bg-[#5865F2] text-white">
                          <DiscordIcon className="h-5 w-5" />
                        </span>
                      ) : (
                        StepIcon && (
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]">
                            <StepIcon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                          </span>
                        )
                      )}
                      <h2
                        id={active ? TITLE_ID : undefined}
                        className="pt-2 text-xl font-semibold leading-snug tracking-tight text-foreground"
                      >
                        {step.title}
                      </h2>
                    </div>

                    <p
                      id={active ? DESCRIPTION_ID : undefined}
                      className="mt-4 max-w-[52ch] text-sm leading-relaxed text-[#bfa988]"
                    >
                      {step.description}
                    </p>

                    <dl className="mt-6 space-y-3 text-sm">
                      {step.rows.map((row) => {
                        const RowIcon = row.icon;
                        return (
                          <div key={row.label} className="flex items-start gap-3">
                            <dt className="flex items-center gap-2 pt-px text-[#8f7f66] shrink-0 w-[72px]">
                              <RowIcon className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="text-xs">{row.label}</span>
                            </dt>
                            <dd className={row.emphasis ? "text-foreground" : "text-[#bfa988]"}>{row.text}</dd>
                          </div>
                        );
                      })}
                    </dl>

                    {step.closing && (
                      <p className="mt-6 text-sm font-medium text-[#f8cf96]">{step.closing}</p>
                    )}

                    {step.isDiscord && (
                      <a
                        href="https://discord.gg/gg6NkB7Kk"
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={active ? undefined : -1}
                        className="mt-6 inline-flex w-fit items-center gap-2 rounded-lg bg-[#5865F2] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#4752C4]"
                      >
                        <DiscordIcon className="h-4 w-4" />
                        Open HackIEEE Discord Server
                        <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                      </a>
                    )}
                  </section>
                );
              })}
            </div>

            <div className="mt-8 flex items-center justify-between gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={handleClose}>
                Skip guide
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
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    isLast ? handleClose() : setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))
                  }
                >
                  {isLast ? "Got it" : "Next"}
                  {isLast ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
