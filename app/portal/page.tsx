"use client";

import React from "react";
import Link from "next/link";
import {
  PlusCircle,
  Search,
  Compass,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Crown,
  Lock,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { KAGGLE_COMPETITION_URL, resolveSubmissionEligibility } from "@/app/lib/submission-eligibility";
import { usePortal } from "@/app/components/portal/PortalProvider";
import InviteNotifications from "@/app/components/portal/InviteNotifications";
import DeadlineCountdown from "@/app/components/portal/DeadlineCountdown";
import TeamAvatarBadge from "@/app/components/portal/TeamAvatarBadge";
import DiscordLinkCard from "@/app/components/portal/DiscordLinkCard";
import NextStepsChecklist from "@/app/components/portal/NextStepsChecklist";
import { useDiscordLink } from "@/app/components/portal/useDiscordLink";

export default function PortalOverviewPage() {
  const { portalData, availableTeams, respondToInvite } = usePortal();
  const discord = useDiscordLink();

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
  const teamCreationOpen = flags?.teamCreationOpen ?? true;
  const teamJoiningOpen = flags?.teamJoiningOpen ?? true;
  const trackSelectionOpen = flags?.trackSelectionOpen ?? true;
  const submissionOpen = Boolean(submissionWindow?.open);
  const showTracksRoute = trackSelectionOpen || isLocked;
  const showSubmissionsRoute = Boolean(team);
  const isMlTeam =
    resolveSubmissionEligibility({
      trackSlug: team?.track?.slug,
      requiresKaggle: team?.track?.requires_kaggle,
      trackPreference: team?.track_preference,
      devTheme: team?.dev_theme,
    }).kind === "ml";

  // ── Solo Onboarding View ──
  if (!team) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
              Welcome, {participant.full_name}
            </h1>
            <p className="text-sm text-muted-foreground mt-1 max-w-[60ch]">
              Create a new team (solo or up to {portalConfig.maxTeamSize} members) or send a join
              request to an open squad before the lock deadline.
            </p>
          </div>
          <div className="sm:hidden">
            <DeadlineCountdown lockAt={timeline.teamLockDate} isLocked={isLocked} compact />
          </div>
        </div>

        {isLocked && (
          <Alert variant="destructive">
            <Lock className="h-4 w-4" />
            <AlertTitle>Team Formation Locked</AlertTitle>
            <AlertDescription>
              Organizers have locked team formation. Creating or joining teams is now closed.
            </AlertDescription>
          </Alert>
        )}

        <InviteNotifications
          invites={incomingInvites}
          hasTeam={false}
          isLocked={isLocked || !teamJoiningOpen}
          onRespond={respondToInvite}
          showInlineCard
          error={portalData.inviteStatusError}
        />

        <NextStepsChecklist data={portalData} discord={discord} />

        {/* Visible Action Cards (only when the corresponding feature flag is active) */}
        {(teamCreationOpen || teamJoiningOpen) && !isLocked ? (
          <div
            className={`grid grid-cols-1 ${
              teamCreationOpen && teamJoiningOpen ? "md:grid-cols-2" : ""
            } gap-5 pt-2`}
          >
            {teamCreationOpen && (
              <div className="rounded-xl border border-[#f8cf96]/22 bg-[#16100b] p-6 flex flex-col justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                    <span className="uppercase tracking-wider text-[#e2822f]">New Squad</span>
                    <span>1–{portalConfig.maxTeamSize} Members</span>
                  </div>
                  <h2 className="text-lg font-semibold flex items-center gap-2 text-foreground">
                    <PlusCircle className="h-4 w-4 text-[#f8cf96]" />
                    <span>Create a Team</span>
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Pick a team name and description. Going solo means creating a 1-member team.
                    You can invite teammates anytime.
                  </p>
                </div>

                <div>
                  <Button asChild size="sm">
                    <Link href="/portal/create">
                      Create a Team
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            )}

            {teamJoiningOpen && (
              <div className="rounded-xl border border-border bg-card p-6 flex flex-col justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                    <span className="uppercase tracking-wider text-[#e2822f]">Open Directory</span>
                    <span>{availableTeams.length} open</span>
                  </div>
                  <h2 className="text-lg font-semibold flex items-center gap-2 text-foreground">
                    <Search className="h-4 w-4 text-[#f8cf96]" />
                    <span>Join a Team</span>
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Browse recruiting squads and send up to {portalConfig.maxPendingRequests} pending
                    join requests with a brief introduction.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Button asChild variant="outline" size="sm">
                    <Link href="/portal/join">
                      Browse Open Teams
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  {myJoinRequests.length > 0 && (
                    <span className="text-xs font-mono text-muted-foreground">
                      {myJoinRequests.length}/{portalConfig.maxPendingRequests} pending
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="border-t border-border pt-4 text-sm text-muted-foreground">
            {isLocked
              ? "Team formation is locked. You can still inspect your profile details or incoming notices."
              : "Team formation is currently closed."}
          </div>
        )}

        <DiscordLinkCard discord={discord} />
      </div>
    );
  }

  // ── Active Team Workspace Overview ──
  const checklist = team.checklist;
  const isComplete = checklist?.isComplete ?? false;
  const slotProgress = Math.min(100, (team.member_count / team.max_members) * 100);
  const isLeader = team.myRole === "leader";
  const showTrackMetric = showTracksRoute || Boolean(team.track || team.track_preference);

  return (
    <div className="space-y-7">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <TeamAvatarBadge avatar={team.avatar} size="lg" />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight truncate">
                {team.name}
              </h1>
              <span className="font-mono text-xs text-muted-foreground">{team.team_code}</span>
            </div>
            {team.title && (
              <p className="text-sm text-muted-foreground truncate mt-0.5">{team.title}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:shrink-0">
          <Button asChild variant="outline" size="sm" className="flex-1 sm:flex-initial">
            <Link href="/portal/team">Manage Team</Link>
          </Button>
          {isLeader && (
            <Button asChild size="sm" className="flex-1 sm:flex-initial">
              <Link href="/portal/leader">
                <Crown className="h-3.5 w-3.5" />
                <span>Leader Console</span>
                {team.incomingJoinRequests.length > 0 && (
                  <span className="ml-1 rounded bg-[#1d130a]/20 px-1.5 py-0.5 font-mono text-[10px]">
                    {team.incomingJoinRequests.length}
                  </span>
                )}
              </Link>
            </Button>
          )}
        </div>
      </div>

      {isLocked && (
        <Alert variant="destructive">
          <Lock className="h-4 w-4" />
          <AlertTitle>Rosters &amp; Tracks Locked</AlertTitle>
          <AlertDescription>
            Organizers have locked rosters. Your team roster and track selection can no longer change.
          </AlertDescription>
        </Alert>
      )}

      <NextStepsChecklist data={portalData} discord={discord} />

      {/* Key Metrics Hairline Strip */}
      <div
        className={`border-y border-border grid grid-cols-1 ${
          showTrackMetric ? "md:grid-cols-3" : "md:grid-cols-2"
        } divide-y md:divide-y-0 md:divide-x divide-border`}
      >
        <div className="py-4 md:pr-6 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono uppercase tracking-wider text-muted-foreground">
              Capacity
            </span>
            <span className="font-mono font-medium text-foreground">
              {team.member_count} / {team.max_members}
            </span>
          </div>
          <Progress value={slotProgress} className="h-1.5" />
          <p className="text-xs text-muted-foreground">
            {team.member_count >= team.max_members
              ? "Squad at capacity."
              : `${team.max_members - team.member_count} open slot(s) remaining.`}
          </p>
        </div>

        {showTrackMetric && (
          <div className="py-4 md:px-6 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Track
              </span>
              {showTracksRoute && (
                <Link
                  href="/portal/tracks"
                  className="text-xs font-medium text-[#f8cf96] hover:underline inline-flex items-center gap-1"
                >
                  <Compass className="h-3 w-3" />
                  {!isLeader || isLocked ? "View" : "Switch"}
                </Link>
              )}
            </div>
            <p className="text-sm font-semibold text-foreground">
              {team.track?.name || team.track_preference || "Not Selected"}
            </p>
            <p className="text-xs text-muted-foreground">
              {team.track?.requires_kaggle
                ? "ML track • Leader Kaggle ID required"
                : team.track
                  ? "Software Engineering track active"
                  : "Select ML or SWE before the deadline"}
            </p>
            {team.track?.requires_kaggle && (
              <a
                href="https://www.kaggle.com/competitions/hack-ieee-ml-challenge/overview"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-medium text-[#7dd9ff] hover:underline"
              >
                Open Kaggle ML Challenge →
              </a>
            )}
          </div>
        )}

        <div className="py-4 md:pl-6 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="block font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Schedule
            </span>
            {showSubmissionsRoute && (
              <Link href="/portal/submissions" className="text-xs font-medium text-[#f8cf96] hover:underline">
                {team.submission ? "Receipt" : submissionOpen ? "Submit →" : "Submissions"}
              </Link>
            )}
          </div>
          <DeadlineCountdown lockAt={timeline.teamLockDate} isLocked={isLocked} />
        </div>
      </div>

      {/* Asymmetric Main Workspace: Readiness (left 7) + Roster Snapshot (right 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight">Workspace Readiness</h2>
            <Badge
              variant={
                !checklist?.hasTrack && !trackSelectionOpen
                  ? "secondary"
                  : isComplete
                    ? "success"
                    : "warning"
              }
            >
              {!checklist?.hasTrack && !trackSelectionOpen
                ? "Active"
                : isComplete
                  ? "Complete"
                  : "Action Needed"}
            </Badge>
          </div>

          <div className="border-t border-border pt-4 space-y-4">
            {!checklist?.hasTrack && !trackSelectionOpen ? (
              <div className="flex items-start gap-3 text-sm">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                <p className="text-foreground">
                  Your squad is registered and ready. Manage your roster anytime from My Team.
                </p>
              </div>
            ) : isComplete ? (
              <div className="flex items-start gap-3 text-sm">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <p className="font-medium text-foreground">
                    Your team meets all track requirements.
                  </p>
                  {checklist?.requiresKaggle &&
                    (checklist.optionalMissingTeammates?.length ?? 0) > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Optional:{" "}
                        {checklist?.optionalMissingTeammates.map((m) => m.fullName).join(", ")} can
                        still add a Kaggle handle on{" "}
                        <Link href="/portal/tracks" className="text-[#f8cf96] hover:underline">
                          Tracks
                        </Link>
                        .
                      </p>
                    )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {checklist?.missingItems.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-sm"
                  >
                    <AlertTriangle className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}

                {showTracksRoute &&
                  ((trackSelectionOpen && !checklist?.hasTrack) ||
                    checklist?.leaderMissingKaggle) && (
                    <Button asChild size="sm">
                      <Link href="/portal/tracks">
                        {!checklist?.hasTrack ? "Select a Track" : "Add Leader Kaggle ID"}
                      </Link>
                    </Button>
                  )}
              </div>
            )}

            {/* Project Submission Status Row (hidden completely until Submissions is unlocked, locked, or submitted) */}
            {showSubmissionsRoute && (
              <div className="border-t border-border pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                    Project Submission Window
                  </p>
                  {isMlTeam ? (
                    <p className="text-xs text-muted-foreground">
                      ML challenge projects are submitted on Kaggle, not on the portal.
                    </p>
                  ) : team.submission ? (
                    <p className="text-sm font-medium text-emerald-400 truncate">
                      Submitted: {team.submission.project_title}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {submissionWindow?.reason || "Submission window closed."}
                    </p>
                  )}
                </div>
                {isMlTeam ? (
                  <Button asChild size="sm" variant="outline" className="shrink-0">
                    <a href={KAGGLE_COMPETITION_URL} target="_blank" rel="noopener noreferrer">
                      Open Kaggle
                    </a>
                  </Button>
                ) : (
                  <Button
                    asChild
                    size="sm"
                    variant={submissionOpen && !team.submission ? "default" : "outline"}
                    className="shrink-0"
                  >
                    <Link href="/portal/submissions">
                      {team.submission
                        ? submissionOpen
                          ? "Edit Submission"
                          : "View Receipt"
                        : "Submit Project"}
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight">Squad Members</h2>
            <Link href="/portal/team" className="text-xs text-[#f8cf96] hover:underline">
              Full Roster →
            </Link>
          </div>

          <div className="border-t border-border divide-y divide-border">
            {team.members.map((m) => {
              const name = m.registrations?.full_name || "Member";
              return (
                <div key={m.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{name}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.role === "leader" ? "Leader" : "Member"}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground shrink-0">
                    {checklist?.requiresKaggle && m.kaggle_username
                      ? `@${m.kaggle_username}`
                      : m.registrations?.registration_id}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <DiscordLinkCard discord={discord} />
    </div>
  );
}
