"use client";

import * as React from "react";
import CohortExplorer from "./CohortExplorer";
import CohortFlow from "./CohortFlow";
import { MAX_TEAM_SIZE } from "@/app/lib/admin-teams";
import {
  biggestDrop,
  buildJourney,
  summarizeComposition,
  type CohortParticipant,
  type JourneyStep,
} from "@/app/lib/admin-cohorts";

interface CohortInsightsProps {
  registrations: CohortParticipant[];
}

const HIGHLIGHT = "#10b981";
const BAR = "#a1a1aa";

const DROP_SENTENCE: Record<JourneyStep["key"], (lost: number) => string> = {
  registered: () => "",
  "in-team": (n) => `${n} registered but have not joined a team yet.`,
  track: (n) => `${n} are in a team that has not picked a track.`,
  full: (n) => `${n} are in a team that still has open seats.`,
  submitted: (n) => `${n} are in full teams that have not submitted.`,
};

function share(part: number, whole: number) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

export default function CohortInsights({ registrations }: CohortInsightsProps) {
  const steps = React.useMemo(() => buildJourney(registrations), [registrations]);
  const composition = React.useMemo(() => summarizeComposition(registrations), [registrations]);

  // Until anyone submits, submissions are not open yet; leave that step out of the drop-off call.
  const submittedStep = steps[steps.length - 1];
  const drop = biggestDrop(submittedStep.people === 0 ? steps.slice(0, -1) : steps);
  const registered = steps[0].people;

  const tiles = [
    {
      label: "Mixed-college teams",
      value: `${composition.mixedCollegeTeams}`,
      detail: `of ${composition.teamsWithTeammates} teams with 2+ members`,
    },
    {
      label: "Teams with an IEEE member",
      value: `${composition.teamsWithIeeeMember}`,
      detail: `of ${composition.totalTeams} teams`,
    },
    {
      label: "Average team size",
      value: composition.averageTeamSize.toFixed(1),
      detail: `members, out of ${MAX_TEAM_SIZE}`,
    },
    {
      label: "From outside India",
      value: `${composition.internationalPeople}`,
      detail: `participants, ${composition.countries} ${composition.countries === 1 ? "country" : "countries"} in all`,
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-5">
        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 xl:col-span-3">
          <h2 className="text-sm font-semibold text-zinc-100">Participant journey</h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Each step counts the people who also passed every step before it.
          </p>

          <ol className="mt-4 space-y-2.5">
            {steps.map((step) => {
              const isDrop = drop?.to.key === step.key;
              return (
                <li
                  key={step.key}
                  className="grid grid-cols-[8.5rem_minmax(0,1fr)_2.5rem_2.75rem] items-center gap-3 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_3rem_3rem]"
                >
                  <span className={isDrop ? "text-zinc-100" : "text-zinc-300"}>{step.label}</span>
                  <span className="h-2 rounded-full bg-zinc-800">
                    <span
                      className="block h-2 rounded-full"
                      style={{
                        width: `${share(step.people, registered)}%`,
                        backgroundColor: isDrop ? HIGHLIGHT : BAR,
                      }}
                    />
                  </span>
                  <span className="text-right tabular-nums text-zinc-100">{step.people}</span>
                  <span className="text-right tabular-nums text-xs text-zinc-500">
                    {share(step.people, registered)}%
                  </span>
                </li>
              );
            })}
          </ol>

          <p className="mt-4 border-t border-zinc-800/80 pt-3 text-xs text-zinc-400">
            {drop ? (
              <>
                <span className="font-medium text-emerald-300">Biggest drop:</span> {DROP_SENTENCE[drop.to.key](drop.lost)}
              </>
            ) : (
              "No drop-off so far."
            )}
          </p>
        </section>

        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 xl:col-span-2">
          <h2 className="text-sm font-semibold text-zinc-100">Team make-up</h2>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5">
            {tiles.map((tile) => (
              <div key={tile.label} className="min-w-0">
                <dt className="text-xs text-zinc-400">{tile.label}</dt>
                <dd className="mt-1 text-2xl font-semibold text-zinc-50">{tile.value}</dd>
                <dd className="text-xs text-zinc-500">{tile.detail}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <CohortFlow registrations={registrations} />
      <CohortExplorer registrations={registrations} />
    </div>
  );
}
