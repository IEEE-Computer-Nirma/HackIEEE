"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SHOW_ML_LEADERBOARD } from "@/app/lib/leaderboard-view";
import { resolveSubmissionEligibility } from "@/app/lib/submission-eligibility";
import type { PortalMePayload } from "@/app/components/portal/types";
import type { DiscordLinkController } from "@/app/components/portal/useDiscordLink";

type StepStatus = "done" | "todo" | "waiting";

interface Step {
  key: string;
  title: string;
  detail: string;
  status: StepStatus;
  action?: { label: string; href: string };
}

/**
 * Per-person catch-up list derived from live portal state, so anyone who skipped
 * a step (Discord, track, leader Kaggle ID) sees exactly what is left and where to do it.
 */
export function buildNextSteps(
  data: PortalMePayload,
  discord: Pick<DiscordLinkController, "isLinked" | "loading">
): Step[] {
  const { team, flags, timeline } = data;
  const locked = timeline.teamFormationLocked;
  const creationOpen = (flags?.teamCreationOpen ?? true) && !locked;
  const joiningOpen = (flags?.teamJoiningOpen ?? true) && !locked;
  const trackOpen = (flags?.trackSelectionOpen ?? true) && !locked;
  const isLeader = team?.myRole === "leader";
  const steps: Step[] = [];

  steps.push(
    team
      ? {
          key: "team",
          title: "Be on a team",
          detail: `You are on ${team.name} (${team.team_code}).`,
          status: "done",
        }
      : {
          key: "team",
          title: "Be on a team",
          detail:
            creationOpen || joiningOpen
              ? "Create a team (going solo means a 1-member team) or join an open squad."
              : "Team formation is currently closed.",
          status: creationOpen || joiningOpen ? "todo" : "waiting",
          action: creationOpen
            ? { label: "Create a Team", href: "/portal/create" }
            : joiningOpen
              ? { label: "Browse Open Teams", href: "/portal/join" }
              : undefined,
        }
  );

  steps.push({
    key: "discord",
    title: "Link your Discord",
    detail: discord.isLinked
      ? "Linked. Your participant, track and team roles sync on Discord."
      : "Required for every participant. Join the server, then link your account below.",
    status: discord.loading ? "waiting" : discord.isLinked ? "done" : "todo",
    action: discord.isLinked || discord.loading
      ? undefined
      : { label: "Link Discord", href: "#discord-verification" },
  });

  if (team) {
    const eligibility = resolveSubmissionEligibility({
      trackSlug: team.track?.slug,
      requiresKaggle: team.track?.requires_kaggle,
      trackPreference: team.track_preference,
      devTheme: team.dev_theme,
    });
    const trackDone = eligibility.kind === "ml" || eligibility.kind === "swe";
    const trackDetail = trackDone
      ? `Your team is on ${team.track?.name || team.track_preference}.`
      : eligibility.kind === "swe-no-theme"
        ? "Software Engineering is chosen, but not a theme yet (Healthcare, Sustainability or FinTech)."
        : "Your team has not chosen ML or one of the three SWE themes yet.";

    steps.push({
      key: "track",
      title: "Choose your team's track",
      detail: trackDone
        ? trackDetail
        : !trackOpen
          ? `${trackDetail} Track selection is currently closed.`
          : isLeader
            ? trackDetail
            : `${trackDetail} Only the team leader can choose it.`,
      status: trackDone ? "done" : trackOpen && isLeader ? "todo" : "waiting",
      action: !trackDone && trackOpen && isLeader ? { label: "Choose Track", href: "/portal/tracks" } : undefined,
    });

    if (team.checklist?.requiresKaggle) {
      const { leaderMissingKaggle: missing, leaderKaggleUnverified: unverified } = team.checklist;
      const kaggleLink = "/portal/tracks#kaggle-verification";
      const canAct = isLeader && !(missing && locked);
      steps.push({
        key: "kaggle",
        title: isLeader ? "Verify your Kaggle ID" : "Leader Kaggle ID",
        detail: missing
          ? isLeader
            ? "The ML track needs your Kaggle ID, and a quick check that it is yours."
            : `Waiting on ${team.leader_name} to add their Kaggle ID.`
          : unverified
            ? isLeader
              ? SHOW_ML_LEADERBOARD
                ? "Prove your Kaggle ID is yours so your team appears on the leaderboard."
                : "Prove your Kaggle ID is yours. It takes about a minute."
              : `Waiting on ${team.leader_name} to verify their Kaggle ID.`
            : SHOW_ML_LEADERBOARD
              ? "Done. Follow your rank on the Leaderboard page."
              : "Done. Build and submit on Kaggle.",
        status: !missing && !unverified ? "done" : canAct ? "todo" : "waiting",
        action:
          (missing || unverified) && canAct
            ? { label: missing ? "Add Kaggle ID" : "Verify Kaggle ID", href: kaggleLink }
            : undefined,
      });

      const me = team.members.find((m) => m.registration_row_id === data.participant.id);
      if (!isLeader && me?.kaggle_username && me.kaggle_verified === false) {
        steps.push({
          key: "my-kaggle",
          title: "Verify your Kaggle ID",
          detail: "Your ID is saved but not verified yet. Everyone in your team's Kaggle entry has to be verified.",
          status: "todo",
          action: { label: "Verify Kaggle ID", href: kaggleLink },
        });
      }
    }
  }

  return steps;
}

const STATUS_ICON: Record<StepStatus, ReactNode> = {
  done: <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />,
  todo: <Circle className="h-4 w-4 text-[#e2822f]" aria-hidden="true" />,
  waiting: <Clock className="h-4 w-4 text-[#8f7f66]" aria-hidden="true" />,
};

const STATUS_TEXT: Record<StepStatus, string> = {
  done: "Done",
  todo: "To do",
  waiting: "Waiting",
};

export default function NextStepsChecklist({
  data,
  discord,
}: {
  data: PortalMePayload;
  discord: DiscordLinkController;
}) {
  const steps = buildNextSteps(data, discord);
  const doneCount = steps.filter((s) => s.status === "done").length;
  const allDone = doneCount === steps.length;

  if (allDone && data.team) return null;

  return (
    <section aria-labelledby="next-steps-title" className="rounded-2xl border border-border bg-card">
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="next-steps-title" className="text-sm font-semibold text-foreground">
              Your next steps
            </h2>
            <p className="mt-0.5 text-[13px] text-[#8f7f66]">
              Finish these so you are counted in on the portal and on Discord.
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs text-[#8f7f66]">
            {doneCount}/{steps.length} done
          </span>
        </div>
        <div className="mt-4 flex gap-1" aria-hidden="true">
          {steps.map((step) => (
            <span
              key={step.key}
              className={`h-1.5 flex-1 rounded-full ${step.status === "done" ? "bg-[#f8cf96]" : "bg-[#2c2217]"}`}
            />
          ))}
        </div>
      </div>
      <ol className="space-y-2 p-5 sm:p-6">
        {steps.map((step, index) => (
          <li
            key={step.key}
            className={`flex flex-col gap-3 rounded-xl border px-4 py-3.5 sm:min-h-[72px] sm:flex-row sm:items-center ${
              step.status === "todo" ? "border-[#3d301f] bg-[#130d09]" : "border-transparent bg-[#130d09]/60"
            }`}
          >
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span className="mt-0.5 shrink-0">{STATUS_ICON[step.status]}</span>
              <div className="min-w-0">
                <p
                  className={`text-sm font-medium ${
                    step.status === "done" ? "text-[#8f7f66] line-through decoration-[#4d3d28]" : "text-foreground"
                  }`}
                >
                  <span className="mr-1.5 font-mono text-[11px] text-[#6f604b]">{index + 1}.</span>
                  {step.title}
                  <span className="sr-only"> ({STATUS_TEXT[step.status]})</span>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#8f7f66]">{step.detail}</p>
              </div>
            </div>
            {step.action && (
              <Button asChild size="sm" variant="outline" className="h-8 shrink-0 self-start rounded-lg sm:self-center">
                {step.action.href.startsWith("#") ? (
                  <a href={step.action.href}>{step.action.label}</a>
                ) : (
                  <Link href={step.action.href}>{step.action.label}</Link>
                )}
              </Button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
