"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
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
      const missing = Boolean(team.checklist.leaderMissingKaggle);
      steps.push({
        key: "kaggle",
        title: "Leader Kaggle ID (ML track)",
        detail: !missing
          ? "Saved. Teammates can optionally add theirs on Tracks."
          : isLeader
            ? "The ML track needs the team leader's Kaggle ID."
            : `Waiting on ${team.leader_name} to add their Kaggle ID.`,
        status: !missing ? "done" : isLeader && !locked ? "todo" : "waiting",
        action: missing && isLeader && !locked ? { label: "Add Kaggle ID", href: "/portal/tracks" } : undefined,
      });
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
    <section aria-labelledby="next-steps-title" className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
        <div>
          <h2 id="next-steps-title" className="text-base font-semibold tracking-tight">
            Your next steps
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Finish these so you are counted in on the portal and on Discord.
          </p>
        </div>
        <span className="font-mono text-xs text-muted-foreground shrink-0">
          {doneCount} of {steps.length} done
        </span>
      </div>
      <ol className="divide-y divide-border">
        {steps.map((step) => (
          <li key={step.key} className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3.5">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span className="mt-0.5 shrink-0">{STATUS_ICON[step.status]}</span>
              <div className="min-w-0">
                <p className={`text-sm font-medium ${step.status === "done" ? "text-muted-foreground" : "text-foreground"}`}>
                  {step.title}
                  <span className="sr-only"> ({STATUS_TEXT[step.status]})</span>
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">{step.detail}</p>
              </div>
            </div>
            {step.action && (
              <Button asChild size="sm" variant="outline" className="shrink-0 self-start sm:self-center">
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
