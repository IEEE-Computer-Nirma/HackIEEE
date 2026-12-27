"use client";

import type { ReactNode } from "react";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import type { PortalMePayload } from "@/app/components/portal/types";
import type { DiscordLinkController } from "@/app/components/portal/useDiscordLink";
import { buildNextSteps, type StepStatus } from "./next-steps";
import StepActions from "./StepActions";

export const STATUS_ICON: Record<StepStatus, ReactNode> = {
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
            <StepActions step={step} />
          </li>
        ))}
      </ol>
    </section>
  );
}
