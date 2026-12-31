"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  Check,
  Clock,
  Code2,
  Compass,
  Copy,
  Crown,
  FileCheck2,
  Lock,
  PlusCircle,
  Search,
  Send,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SHOW_ML_LEADERBOARD } from "@/app/lib/leaderboard-view";
import {
  KAGGLE_COMPETITION_URL,
  resolveSubmissionEligibility,
} from "@/app/lib/submission-eligibility";
import { DEV_TRACK_THEME_DETAILS } from "@/app/lib/team-schema";
import { usePortal } from "@/app/components/portal/PortalProvider";
import InviteNotifications from "@/app/components/portal/InviteNotifications";
import TeamAvatarBadge from "@/app/components/portal/TeamAvatarBadge";
import RoleBadge from "@/app/components/portal/RoleBadge";
import DiscordLinkCard from "@/app/components/portal/DiscordLinkCard";
import KiroCreditCard from "@/app/components/portal/KiroCreditCard";
import BadgesCard from "@/app/components/portal/BadgesCard";
import PortalVideoCard from "@/app/components/portal/PortalVideoCard";
import NextStepsChecklist from "@/app/components/portal/NextStepsChecklist";
import { buildNextSteps } from "@/app/components/portal/next-steps";
import { DANGER_BUTTON_CLASS } from "@/app/components/portal/form-styles";
import { cn } from "@/lib/utils";

type IconType = React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "?"
  );
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-2xl border border-border bg-card", className)}>{children}</section>;
}

function CardHeader({
  title,
  description,
  aside,
}: {
  title: string;
  description?: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] leading-relaxed text-[#8f7f66]">{description}</p>}
      </div>
      {aside}
    </div>
  );
}

function IconTile({ icon: Icon, tone = "accent" }: { icon: IconType; tone?: "accent" | "warning" | "muted" }) {
  return (
    <span
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
        tone === "accent" && "border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]",
        tone === "warning" && "border-[#e2822f]/35 bg-[#e2822f]/10 text-[#e2822f]",
        tone === "muted" && "border-[#3d301f] bg-[#130d09] text-[#8f7f66]"
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </span>
  );
}

function StatusPill({ tone, children }: { tone: "success" | "warning" | "neutral"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
        tone === "success" && "border-[#8fcf9a]/30 bg-[#8fcf9a]/10 text-[#8fcf9a]",
        tone === "warning" && "border-[#e2822f]/35 bg-[#e2822f]/10 text-[#f0a868]",
        tone === "neutral" && "border-[#3d301f] text-[#bfa988]"
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          tone === "success" && "bg-[#8fcf9a]",
          tone === "warning" && "bg-[#e2822f]",
          tone === "neutral" && "bg-[#8f7f66]"
        )}
        aria-hidden="true"
      />
      {children}
    </span>
  );
}

function StatTile({
  label,
  value,
  detail,
  href,
  linkLabel,
  children,
}: {
  label: string;
  value: React.ReactNode;
  detail: React.ReactNode;
  href?: string;
  linkLabel?: string;
  children?: React.ReactNode;
}) {
  const external = href?.startsWith("http");
  return (
    <div className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-[#8f7f66]">{label}</p>
        {href && linkLabel && (
          <Link
            href={href}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#f8cf96] hover:underline"
          >
            {linkLabel}
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        )}
      </div>
      <p className="mt-1.5 truncate text-base font-semibold text-foreground">{value}</p>
      {children}
      <p className="mt-auto pt-2 text-xs leading-relaxed text-[#8f7f66]">{detail}</p>
    </div>
  );
}

function Notice({
  icon,
  tone = "warning",
  title,
  children,
  action,
}: {
  icon: IconType;
  tone?: "accent" | "warning";
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:p-5"
    >
      <IconTile icon={icon} tone={tone} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <div className="mt-0.5 text-[13px] leading-relaxed text-[#bfa988]">{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

function CopyCodeChip({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          toast.success("Team code copied.");
          setTimeout(() => setCopied(false), 1600);
        } catch {
          toast.error("Could not copy the team code.");
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-md border border-[#3d301f] bg-[#130d09] px-2 py-0.5 font-mono text-[11px] text-[#bfa988] hover:border-[#4d3d28] hover:text-[#f8cf96]"
      aria-label={`Copy team code ${code}`}
    >
      {code}
      {copied ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
    </button>
  );
}

export default function PortalOverviewPage() {
  const { portalData, discord, availableTeams, respondToInvite, patchPortalData, refreshAll } = usePortal();

  if (!portalData) return null;

  const {
    participant,
    team,
    incomingInvites,
    myJoinRequests,
    portalConfig,
    timeline,
    flags,
    submissionWindow,
  } = portalData;
  const isLocked = timeline.teamFormationLocked;
  const teamCreationOpen = (flags?.teamCreationOpen ?? true) && !isLocked;
  const teamJoiningOpen = (flags?.teamJoiningOpen ?? true) && !isLocked;
  const trackSelectionOpen = flags?.trackSelectionOpen ?? true;
  const submissionOpen = Boolean(submissionWindow?.open);
  const firstName = participant.full_name.split(/\s+/)[0] || participant.full_name;
  const submissionOpensLabel =
    submissionWindow?.scheduleEnabled && submissionWindow.startAt
      ? `Opens ${formatShortDate(submissionWindow.startAt)}`
      : "Opens 3 Jan";

  // ── No team yet: onboarding, invitations and pending requests ──
  if (!team) {
    const pendingRequests = myJoinRequests.filter((r) => r.status === "pending");
    const hasInvites = incomingInvites.length > 0;
    const subtitle = hasInvites
      ? `You have ${incomingInvites.length} team invitation${incomingInvites.length === 1 ? "" : "s"} waiting for your answer.`
      : pendingRequests.length > 0
        ? `Waiting on ${pendingRequests.length} team leader${pendingRequests.length === 1 ? "" : "s"} to answer your request. You can also start your own team.`
        : `You are not on a team yet. Create one (1 to ${portalConfig.maxTeamSize} members, solo counts) or join an open team.`;

    const withdrawRequest = (id: string) => {
      patchPortalData((data) => ({
        ...data,
        myJoinRequests: data.myJoinRequests.filter((r) => r.id !== id),
      }));
      void respondToInvite(id, "withdraw").then((ok) => {
        if (!ok) void refreshAll();
      });
    };

    return (
      <div className="space-y-8">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome, {firstName}</h1>
          <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">{subtitle}</p>
        </header>

        {isLocked && (
          <Notice icon={Lock} title="Team formation is locked">
            Organizers have locked team formation, so creating or joining teams is closed.
          </Notice>
        )}

        {(hasInvites || portalData.inviteStatusError) && (
          <InviteNotifications
            invites={incomingInvites}
            hasTeam={false}
            isLocked={!teamJoiningOpen}
            onRespond={respondToInvite}
            showInlineCard
        showPopup={false}
            error={portalData.inviteStatusError}
          />
        )}

        {pendingRequests.length > 0 && (
          <Card>
            <CardHeader
              title="Your join requests"
              description="The team leader decides. You join automatically once they accept."
              aside={
                <span className="shrink-0 font-mono text-xs text-[#8f7f66]">
                  {pendingRequests.length}/{portalConfig.maxPendingRequests} used
                </span>
              }
            />
            <ul className="space-y-2 p-5 sm:p-6">
              {pendingRequests.map((req) => (
                <li
                  key={req.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#2c2217] bg-[#130d09] p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <TeamAvatarBadge avatar={req.team?.avatar} size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <span className="text-sm font-semibold text-foreground">{req.team?.name || "Team"}</span>
                        {req.team?.team_code && (
                          <span className="font-mono text-[11px] text-[#8f7f66]">{req.team.team_code}</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#8f7f66]">
                        {req.team ? (
                          <>
                            Leader <span className="text-[#d9c7a8]">{req.team.leader_name}</span> ·{" "}
                            {req.team.member_count}/{req.team.max_members} members
                          </>
                        ) : (
                          "Team details unavailable"
                        )}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <StatusPill tone="warning">Waiting for leader</StatusPill>
                        <span className="text-[11px] text-[#6f604b]">Sent {formatShortDate(req.created_at)}</span>
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className={`h-8 shrink-0 self-start rounded-lg sm:self-center ${DANGER_BUTTON_CLASS}`}
                    disabled={isLocked}
                    onClick={() => withdrawRequest(req.id)}
                  >
                    Withdraw
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {(teamCreationOpen || teamJoiningOpen) && (
          <div className={cn("grid gap-4", teamCreationOpen && teamJoiningOpen && "md:grid-cols-2")}>
            {teamCreationOpen && (
              <Card className="flex flex-col p-5 sm:p-6">
                <IconTile icon={PlusCircle} />
                <h2 className="mt-4 text-base font-semibold text-foreground">Create a team</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#8f7f66]">
                  Name your team, pick a track and invite up to {portalConfig.maxTeamSize - 1} teammates.
                  You become the leader. Going solo is a team of 1.
                </p>
                <div className="mt-auto pt-5">
                  <Button asChild className="h-9 rounded-lg">
                    <Link href="/portal/create">
                      Create a team
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </Card>
            )}
            {teamJoiningOpen && (
              <Card className="flex flex-col p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <IconTile icon={Search} />
                  <span className="font-mono text-xs text-[#8f7f66]">
                    {availableTeams.length} open team{availableTeams.length === 1 ? "" : "s"}
                  </span>
                </div>
                <h2 className="mt-4 text-base font-semibold text-foreground">Join an existing team</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#8f7f66]">
                  Browse teams that are recruiting and send up to {portalConfig.maxPendingRequests} join
                  requests with a short intro.
                </p>
                <div className="mt-auto pt-5">
                  <Button asChild variant="outline" className="h-9 rounded-lg">
                    <Link href="/portal/join">
                      Browse open teams
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </Card>
            )}
          </div>
        )}

        {!teamCreationOpen && !teamJoiningOpen && !isLocked && (
          <Notice icon={Clock} tone="accent" title="Team formation is closed right now">
            Organizers will reopen creating and joining teams. Your invitations still show up here.
          </Notice>
        )}

        <BadgesCard />
        <NextStepsChecklist data={portalData} discord={discord} />
        <DiscordLinkCard discord={discord} />
        <KiroCreditCard />
        <PortalVideoCard />
      </div>
    );
  }

  // ── On a team: leader or member workspace ──
  const isLeader = team.myRole === "leader";
  const checklist = team.checklist;
  const seatsLeft = Math.max(0, team.max_members - team.member_count);
  const requestCount = team.incomingJoinRequests.length;
  const eligibility = resolveSubmissionEligibility({
    trackSlug: team.track?.slug,
    requiresKaggle: team.track?.requires_kaggle,
    trackPreference: team.track_preference,
    devTheme: team.dev_theme,
  });
  const isMlTeam = eligibility.kind === "ml";
  const steps = buildNextSteps(portalData, discord);
  const allStepsDone = steps.every((s) => s.status === "done");

  const trackValue =
    eligibility.kind === "ml"
      ? "Machine Learning"
      : eligibility.kind === "swe" || eligibility.kind === "swe-no-theme"
        ? "Software Engineering"
        : "Not chosen yet";
  const trackDetail =
    eligibility.kind === "ml"
      ? checklist?.leaderMissingKaggle
        ? "Leader Kaggle ID still needed"
        : checklist?.leaderKaggleUnverified
          ? "Leader Kaggle ID not verified yet"
          : "Built and scored on Kaggle"
      : eligibility.kind === "swe"
        ? DEV_TRACK_THEME_DETAILS[eligibility.theme].title
        : eligibility.kind === "swe-no-theme"
          ? "Theme not chosen yet"
          : isLeader
            ? "Pick ML or one of the three SWE themes"
            : "Your leader picks the track";
  const TrackIcon = eligibility.kind === "ml" ? BrainCircuit : eligibility.kind === "no-track" ? Compass : Code2;

  const showLeaderboard = SHOW_ML_LEADERBOARD && isMlTeam;
  const submissionValue = showLeaderboard
    ? "Live standings"
    : isMlTeam
      ? "On Kaggle"
      : team.submission
        ? "Submitted"
        : submissionOpen
          ? "Open now"
          : submissionOpensLabel;
  const submissionDetail = showLeaderboard
    ? "Submit on Kaggle, follow your rank here"
    : isMlTeam
      ? "ML projects are submitted on Kaggle"
      : team.submission
        ? `${team.submission.project_title}`
        : submissionOpen
          ? "Any team member can submit"
          : "Build until 2 Jan";

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <TeamAvatarBadge avatar={team.avatar} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight">{team.name}</h1>
              <CopyCodeChip code={team.team_code} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <RoleBadge role={isLeader ? "leader" : "member"} />
              <span className="text-[#bfa988]">{isLeader ? "You lead this team" : `Led by ${team.leader_name}`}</span>
            </p>
            {team.title && <p className="mt-1 text-[13px] text-[#8f7f66]">{team.title}</p>}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button asChild variant="outline" className="h-9 flex-1 rounded-lg sm:flex-initial">
            <Link href="/portal/team">My team</Link>
          </Button>
          {isLeader && (
            <Button asChild className="h-9 flex-1 rounded-lg sm:flex-initial">
              <Link href="/portal/leader">
                <Crown className="h-3.5 w-3.5" />
                Leader console
                {requestCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-[#1e140a]/15 px-1.5 font-mono text-[11px]">{requestCount}</span>
                )}
              </Link>
            </Button>
          )}
        </div>
      </header>

      {isLocked && (
        <Notice icon={Lock} title="Rosters and tracks are locked">
          Organizers have locked team formation. Your roster and track can no longer change.
        </Notice>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile
          label="Members"
          value={`${team.member_count} of ${team.max_members}`}
          detail={seatsLeft === 0 ? "Team is full" : `${seatsLeft} seat${seatsLeft === 1 ? "" : "s"} open`}
        >
          <div className="mt-2.5 flex gap-1" aria-hidden="true">
            {Array.from({ length: team.max_members }, (_, i) => (
              <span
                key={i}
                className={cn("h-1.5 flex-1 rounded-full", i < team.member_count ? "bg-[#f8cf96]" : "bg-[#2c2217]")}
              />
            ))}
          </div>
        </StatTile>
        <StatTile
          label="Track"
          value={
            <span className="inline-flex items-center gap-2">
              <TrackIcon className="h-4 w-4 shrink-0 text-[#f8cf96]" aria-hidden="true" />
              <span className="truncate">{trackValue}</span>
            </span>
          }
          detail={trackDetail}
          href={trackSelectionOpen || isLocked || eligibility.kind !== "no-track" ? "/portal/tracks" : undefined}
          linkLabel={isLeader && trackSelectionOpen && !isLocked ? (eligibility.kind === "no-track" ? "Choose" : "Change") : "View"}
        />
        <StatTile
          label={showLeaderboard ? "Leaderboard" : "Submission"}
          value={submissionValue}
          detail={<span className="block truncate">{submissionDetail}</span>}
          href={showLeaderboard ? "/portal/leaderboard" : isMlTeam ? KAGGLE_COMPETITION_URL : "/portal/submissions"}
          linkLabel={showLeaderboard ? "View" : isMlTeam ? "Kaggle" : team.submission ? "Receipt" : submissionOpen ? "Submit" : "Details"}
        />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {isLeader && requestCount > 0 && (
            <Notice
              icon={UserPlus}
              tone="accent"
              title={`${requestCount} ${requestCount === 1 ? "person wants" : "people want"} to join`}
              action={
                <Button asChild size="sm" className="h-8 rounded-lg">
                  <Link href="/portal/leader">Review requests</Link>
                </Button>
              }
            >
              Accept or decline from the Leader console.
              {seatsLeft === 0 && " Your team is full, so you can only decline for now."}
            </Notice>
          )}

          {allStepsDone ? (
            <Card className="p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <IconTile icon={Check} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-foreground">Your team is all set</h2>
                    <StatusPill tone="success">Ready</StatusPill>
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#8f7f66]">
                    {isMlTeam
                      ? `Team, track, Kaggle ID and Discord are done, and your team is locked. Build and submit on Kaggle${
                          SHOW_ML_LEADERBOARD ? ", and follow your rank on the Leaderboard" : ""
                        }.`
                      : "Team, track and Discord are done, and your team is locked. Build in your public GitHub repo until 2 January. Submissions open on 3 January."}
                  </p>
                  {checklist?.requiresKaggle && (checklist.optionalMissingTeammates?.length ?? 0) > 0 && (
                    <p className="mt-2 text-xs text-[#8f7f66]">
                      Optional: {checklist.optionalMissingTeammates.map((m) => m.fullName).join(", ")} can still add
                      and verify a Kaggle ID on{" "}
                      <Link href="/portal/tracks" className="text-[#f8cf96] hover:underline">
                        Tracks
                      </Link>
                      .
                    </p>
                  )}
                </div>
              </div>
            </Card>
          ) : (
            <NextStepsChecklist data={portalData} discord={discord} />
          )}

          {!isMlTeam && submissionOpen && (
            <Notice
              icon={team.submission ? FileCheck2 : Send}
              tone="accent"
              title={team.submission ? "Submission received" : "Submissions are open"}
              action={
                <Button asChild size="sm" className="h-8 rounded-lg">
                  <Link href="/portal/submissions">{team.submission ? "Edit submission" : "Submit project"}</Link>
                </Button>
              }
            >
              {team.submission
                ? `${team.submission.project_title}. You can still edit it while the window is open.`
                : "Any team member can submit your public GitHub repo and demo."}
            </Notice>
          )}

          <BadgesCard />
          <DiscordLinkCard discord={discord} />
          <KiroCreditCard />
        </div>

        <Card>
          <CardHeader
            title="Squad"
            aside={
              <Link href="/portal/team" className="shrink-0 text-xs font-medium text-[#f8cf96] hover:underline">
                Manage
              </Link>
            }
          />
          <ul className="space-y-2 p-5 sm:p-6">
            {team.members.map((m) => {
              const name = m.registrations?.full_name || "Member";
              const isMe = m.registrations?.registration_id === participant.registration_id;
              return (
                <li key={m.id} className="flex items-center gap-3 rounded-xl bg-[#130d09] p-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#3d301f] bg-[#1d150e] text-[11px] font-semibold text-[#f8cf96]"
                    aria-hidden="true"
                  >
                    {initials(name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-medium text-foreground">{name}</span>
                      {isMe && <span className="shrink-0 text-[11px] text-[#8f7f66]">(you)</span>}
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-[#8f7f66]">
                      <RoleBadge role={m.role} size="xs" />
                      <span className="truncate font-mono">
                        {checklist?.requiresKaggle && m.kaggle_username
                          ? `@${m.kaggle_username}`
                          : m.registrations?.registration_id}
                      </span>
                    </span>
                  </span>
                </li>
              );
            })}
            {Array.from({ length: seatsLeft }, (_, i) => (
              <li
                key={`seat-${i}`}
                className="flex items-center gap-3 rounded-xl border border-dashed border-[#3d301f] p-3 text-[13px] text-[#6f604b]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-[#3d301f]">
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                Open seat
              </li>
            ))}
          </ul>
          {isLeader && seatsLeft > 0 && teamJoiningOpen && (
            <div className="px-5 pb-5 sm:px-6 sm:pb-6">
              <Button asChild variant="outline" size="sm" className="h-8 w-full rounded-lg">
                <Link href="/portal/leader">
                  <UserPlus className="h-3.5 w-3.5" />
                  Invite a teammate
                </Link>
              </Button>
            </div>
          )}
        </Card>
      </div>

      <PortalVideoCard />
    </div>
  );
}
