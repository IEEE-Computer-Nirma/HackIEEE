"use client";

import React from "react";
import Link from "next/link";
import {
  PlusCircle,
  Search,
  Users,
  Compass,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Crown,
  Lock,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { usePortal } from "@/app/components/portal/PortalProvider";
import InviteNotifications from "@/app/components/portal/InviteNotifications";
import DeadlineCountdown from "@/app/components/portal/DeadlineCountdown";
import TeamAvatarBadge from "@/app/components/portal/TeamAvatarBadge";

export default function PortalOverviewPage() {
  const { portalData, availableTeams, respondToInvite } = usePortal();

  if (!portalData) return null;

  const { participant, team, incomingInvites, myJoinRequests, portalConfig, timeline, flags } =
    portalData;
  const isLocked = timeline.teamFormationLocked;
  const teamCreationOpen = flags?.teamCreationOpen ?? true;

  // ── Solo Onboarding View ──
  if (!team) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Welcome, {participant.full_name}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Choose whether to create your own squad or join an open team before the lock deadline.
            </p>
          </div>
          <DeadlineCountdown lockAt={timeline.teamLockDate} isLocked={isLocked} />
        </div>

        {isLocked && (
          <Alert variant="destructive">
            <Lock className="h-4 w-4" />
            <AlertTitle>Team Formation Locked</AlertTitle>
            <AlertDescription>
              The deadline has passed. Creating or joining teams is now closed.
            </AlertDescription>
          </Alert>
        )}

        <InviteNotifications
          invites={incomingInvites}
          hasTeam={false}
          isLocked={isLocked}
          onRespond={respondToInvite}
          showInlineCard
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between gap-2 mb-2">
                <Badge variant="secondary">Path 1</Badge>
                <span className="text-xs font-mono text-muted-foreground">1–4 Members</span>
              </div>
              <CardTitle className="text-xl flex items-center gap-2">
                <PlusCircle className="h-5 w-5" />
                Create a Team
              </CardTitle>
              <CardDescription className="leading-relaxed">
                Start a new team with a unique name, short description, and track.{" "}
                <strong className="text-foreground">
                  Going solo means creating a team of 1.
                </strong>{" "}
                You can also invite teammates by registration email.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {isLocked || !teamCreationOpen ? (
                <div className="space-y-2">
                  <Button className="w-full" disabled>
                    Create a Team
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    {isLocked
                      ? "Disabled because the team formation deadline has passed."
                      : "Disabled because team creation is currently closed."}
                  </p>
                </div>
              ) : (
                <Button asChild className="w-full">
                  <Link href="/portal/create">
                    Create a Team
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between gap-2 mb-2">
                <Badge variant="outline">Path 2</Badge>
                <span className="text-xs font-mono text-muted-foreground">
                  {availableTeams.length} open {availableTeams.length === 1 ? "team" : "teams"}
                </span>
              </div>
              <CardTitle className="text-xl flex items-center gap-2">
                <Search className="h-5 w-5" />
                Join a Team
              </CardTitle>
              <CardDescription className="leading-relaxed">
                Browse open recruiting teams, inspect their track and seats remaining, and send a
                join request with a short message. You can have up to{" "}
                {portalConfig.maxPendingRequests} pending requests at a time.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-2">
              {myJoinRequests.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Active join requests:{" "}
                  <strong className="text-foreground">
                    {myJoinRequests.length} of {portalConfig.maxPendingRequests}
                  </strong>
                </p>
              )}
              <Button asChild variant="outline" className="w-full">
                <Link href="/portal/join">
                  Browse Open Teams
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // ── Active Team Dashboard View ──
  const checklist = team.checklist;
  const isComplete = checklist?.isComplete ?? false;
  const slotProgress = Math.min(100, (team.member_count / team.max_members) * 100);
  const isLeader = team.myRole === "leader";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <TeamAvatarBadge avatar={team.avatar} size="lg" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight">{team.name}</h1>
              <Badge variant="outline" className="font-mono text-xs">
                {team.team_code}
              </Badge>
              <Badge variant={isComplete ? "success" : "warning"}>
                {isComplete ? "Complete" : "Incomplete"}
              </Badge>
            </div>
            {team.title && (
              <p className="text-sm text-muted-foreground mt-0.5">{team.title}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button asChild variant="outline" size="sm">
            <Link href="/portal/team">
              <Users className="h-4 w-4" />
              Manage Team
            </Link>
          </Button>
          {isLeader && (
            <Button asChild size="sm">
              <Link href="/portal/leader">
                <Crown className="h-4 w-4" />
                Leader Console
                {team.incomingJoinRequests.length > 0 && (
                  <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
                    {team.incomingJoinRequests.length}
                  </Badge>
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
            The deadline has passed. Your team roster and track selection are now locked.
          </AlertDescription>
        </Alert>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-mono uppercase">
              Member Slots
            </CardDescription>
            <CardTitle className="text-2xl">
              {team.member_count} of {team.max_members}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={slotProgress} className="h-2" />
            <p className="text-xs text-muted-foreground">
              {team.member_count >= team.max_members
                ? "Team is at maximum capacity."
                : `${team.max_members - team.member_count} open slot(s) remaining.`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-mono uppercase">
              Selected Track
            </CardDescription>
            <CardTitle className="text-lg leading-snug">
              {team.track?.name || team.track_preference || "Not Selected"}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-2">
            {team.track ? (
              <Badge variant={team.track.requires_kaggle ? "warning" : "secondary"}>
                {team.track.requires_kaggle ? "Kaggle ID Required" : "No Kaggle ID Required"}
              </Badge>
            ) : (
              <span className="text-xs text-muted-foreground">Pick a track before lock</span>
            )}
            <Button asChild variant="ghost" size="sm">
              <Link href="/portal/tracks">
                <Compass className="h-3.5 w-3.5" />
                {isLeader ? "Change" : "View"}
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-mono uppercase">
              Lock Countdown
            </CardDescription>
            <CardTitle className="text-lg">Submission Readiness</CardTitle>
          </CardHeader>
          <CardContent>
            <DeadlineCountdown lockAt={timeline.teamLockDate} isLocked={isLocked} />
          </CardContent>
        </Card>
      </div>

      {/* Checklist of What Is Still Missing */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <CardTitle className="text-lg">Readiness Checklist</CardTitle>
              <CardDescription>
                Everything required for your team before the deadline lock.
              </CardDescription>
            </div>
            <Badge variant={isComplete ? "success" : "warning"}>
              {isComplete ? "Complete" : "Incomplete"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {isComplete ? (
            <div className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
              <div>
                <p className="font-medium">Your team is complete and ready!</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Track selected and all required member details are filled in.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {checklist?.missingItems.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3.5 text-sm"
                >
                  <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}

              <div className="flex flex-wrap gap-2 pt-1">
                {!checklist?.hasTrack && isLeader && (
                  <Button asChild size="sm">
                    <Link href="/portal/tracks">Choose a Track</Link>
                  </Button>
                )}
                {checklist?.requiresKaggle &&
                  (checklist.missingKaggleMembers.length ?? 0) > 0 && (
                    <Button asChild size="sm" variant="outline">
                      <Link href="/portal/tracks">Update Kaggle Usernames</Link>
                    </Button>
                  )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
