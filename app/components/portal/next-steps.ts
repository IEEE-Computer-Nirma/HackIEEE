import { TEAM_DEADLINE } from "@/app/data/event";
import { SHOW_ML_LEADERBOARD } from "@/app/lib/leaderboard-view";
import { resolveSubmissionEligibility } from "@/app/lib/submission-eligibility";
import type { ActiveTeamDetails, PortalMePayload } from "@/app/components/portal/types";
import type { DiscordLinkController } from "@/app/components/portal/useDiscordLink";

export type StepStatus = "done" | "todo" | "waiting";

export interface Step {
  key: "team" | "lock" | "discord" | "track" | "kaggle" | "my-kaggle";
  title: string;
  detail: string;
  status: StepStatus;
  /** Counts in Notifications and brings the pop-up back until it is done. */
  remind: boolean;
  actions?: Array<{ label: string; href: string }>;
  /** The leader can make the team private ("lock") or public ("open") right here. */
  visibility?: "lock" | "open";
}

/** "Solo", "Duo", "Trio" or "Full team". */
export function teamSizeWord(team: Pick<ActiveTeamDetails, "member_count" | "max_members">): string {
  if (team.member_count >= team.max_members) return "Full team";
  return ["Solo", "Duo", "Trio"][Math.max(team.member_count, 1) - 1] ?? `${team.member_count} members`;
}

/** Private or full means locked, public means not locked: the same rule as /admin. */
function buildLockStep(team: ActiveTeamDetails, changesClosed: boolean): Step {
  const isLeader = team.myRole === "leader";
  const word = teamSizeWord(team).toLowerCase();
  const asWord = word === "solo" ? "solo" : `a ${word}`;
  const seats = Math.max(0, team.max_members - team.member_count);
  const step = { key: "lock", title: "Lock your team" } as const;

  if (seats === 0) {
    return { ...step, status: "done", remind: false, detail: "Your team is full, so it is locked." };
  }
  if (!team.is_recruiting) {
    return {
      ...step,
      status: "done",
      remind: false,
      detail: `Your team is locked as ${asWord}. Nobody can ask to join.${isLeader && !changesClosed ? " Need teammates? Open it again." : ""}`,
      visibility: isLeader && !changesClosed ? "open" : undefined,
    };
  }
  if (changesClosed) {
    return { ...step, status: "done", remind: false, detail: "Organizers have closed team changes, so your team is final." };
  }

  const title = `You are ${asWord} and your team is not locked`;
  if (!isLeader) {
    return {
      ...step,
      title,
      status: "waiting",
      remind: true,
      detail: `Only your leader, ${team.leader_name}, can lock it. Please remind them before ${TEAM_DEADLINE}.`,
    };
  }

  const waiting = team.incomingJoinRequests.length;
  const requests = waiting
    ? `${waiting} ${waiting === 1 ? "person is" : "people are"} waiting to join, so answer them first. `
    : "";
  return {
    ...step,
    title,
    status: "todo",
    remind: true,
    detail: `${requests}${word === "solo" ? "Going alone" : "Team final"}? Lock it before ${TEAM_DEADLINE}. Need up to ${seats} more ${seats === 1 ? "teammate" : "teammates"}? Keep it open.`,
    actions: waiting ? [{ label: "Review requests", href: "/portal/leader" }] : undefined,
    visibility: "lock",
  };
}

/**
 * What each person still has to do, worked out from live portal state. The pop-up,
 * the Notifications menu and "Your next steps" are all written from this list.
 */
export function buildNextSteps(
  data: PortalMePayload,
  discord: Pick<DiscordLinkController, "isLinked" | "loading" | "state">
): Step[] {
  const { team, flags, timeline } = data;
  const locked = timeline.teamFormationLocked;
  const creationOpen = (flags?.teamCreationOpen ?? true) && !locked;
  const joiningOpen = (flags?.teamJoiningOpen ?? true) && !locked;
  const trackOpen = (flags?.trackSelectionOpen ?? true) && !locked;
  const isLeader = team?.myRole === "leader";
  const steps: Step[] = [];

  if (team) {
    steps.push({
      key: "team",
      title: "Be on a team",
      detail: `You are on ${team.name} (${team.team_code}).`,
      status: "done",
      remind: false,
    });
    steps.push(buildLockStep(team, locked));
  } else {
    const open = creationOpen || joiningOpen;
    steps.push({
      key: "team",
      title: "You need a team to take part",
      detail: open
        ? `Make one now: solo, duo, trio or a full team of four. Going solo? Create a team with only you in it. Without a team by ${TEAM_DEADLINE}, you will be disqualified.`
        : "Team formation is currently closed.",
      status: open ? "todo" : "waiting",
      remind: open,
      actions: [
        ...(creationOpen ? [{ label: "Create a team", href: "/portal/create" }] : []),
        ...(joiningOpen ? [{ label: "Browse open teams", href: "/portal/join" }] : []),
      ],
    });
  }

  // Until the status has loaded we do not know, so nobody is told they are unverified by mistake.
  const discordKnown = discord.state !== null;
  steps.push({
    key: "discord",
    title: "Verify on Discord",
    detail: discord.isLinked
      ? "Verified. Run /sync in #general whenever your team or track changes."
      : discordKnown || discord.loading
        ? "Compulsory for every participant. Join the server, get your code, run /verify in #verify, then /sync in #general."
        : "We could not check your Discord status. Please refresh the page.",
    status: discord.isLinked ? "done" : discordKnown ? "todo" : "waiting",
    remind: discordKnown && !discord.isLinked,
    actions:
      discordKnown && !discord.isLinked
        ? [{ label: "Verify on Discord", href: "/portal#discord-verification" }]
        : undefined,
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
      title: eligibility.kind === "swe-no-theme" ? "Choose your team's SWE theme" : "Choose your team's track",
      detail: trackDone
        ? trackDetail
        : !trackOpen
          ? `${trackDetail} Track selection is currently closed.`
          : isLeader
            ? `${trackDetail} Choose before ${TEAM_DEADLINE}.`
            : `${trackDetail} Only your leader, ${team.leader_name}, can choose it before ${TEAM_DEADLINE}.`,
      status: trackDone ? "done" : trackOpen && isLeader ? "todo" : "waiting",
      remind: !trackDone && trackOpen,
      actions:
        !trackDone && trackOpen
          ? [{ label: isLeader ? (eligibility.kind === "swe-no-theme" ? "Choose theme" : "Choose track") : "View tracks", href: "/portal/tracks" }]
          : undefined,
    });

    if (team.checklist?.requiresKaggle) {
      const { leaderMissingKaggle: missing, leaderKaggleUnverified: unverified } = team.checklist;
      const kaggleLink = "/portal/tracks#kaggle-verification";
      const canAct = isLeader && !(missing && locked);
      const pending = missing || unverified;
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
        status: !pending ? "done" : canAct ? "todo" : "waiting",
        remind: pending && !locked,
        actions: pending && canAct ? [{ label: missing ? "Add Kaggle ID" : "Verify Kaggle ID", href: kaggleLink }] : undefined,
      });

      const me = team.members.find((m) => m.registration_row_id === data.participant.id);
      if (!isLeader && me?.kaggle_username && me.kaggle_verified === false) {
        steps.push({
          key: "my-kaggle",
          title: "Verify your Kaggle ID",
          detail: "Your ID is saved but not verified yet. Everyone in your team's Kaggle entry has to be verified.",
          status: "todo",
          remind: true,
          actions: [{ label: "Verify Kaggle ID", href: kaggleLink }],
        });
      }
    }
  }

  return steps;
}
