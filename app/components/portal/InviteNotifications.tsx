"use client";

import React, { useMemo, useState } from "react";
import { Bell, Check, X, Users, Sparkles, Clock, Compass, UserCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePortal } from "./PortalProvider";
import TeamAvatarBadge from "./TeamAvatarBadge";
import type { IncomingInviteRow } from "./types";

interface InviteNotificationsProps {
  invites: IncomingInviteRow[];
  hasTeam: boolean;
  isLocked: boolean;
  onRespond: (inviteId: string, action: "accept" | "decline") => Promise<unknown>;
  showInlineCard?: boolean;
  disablePopup?: boolean;
}

function formatInviteTimestamp(iso?: string | null): string {
  if (!iso) return "Recently";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Recently";
  return `${parsed.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  })} IST`;
}

function resolveTeamTrackLabel(
  team: NonNullable<IncomingInviteRow["team"]>,
  tracks: Array<{ id: string; slug: string; name: string }>
): string | null {
  if (team.track_id) {
    const byId = tracks.find((t) => t.id === team.track_id);
    if (byId) return byId.name;
  }
  if (team.track_preference) {
    const slug = team.track_preference.split(":")[0]?.toLowerCase().trim();
    const bySlug = tracks.find((t) => t.slug.toLowerCase() === slug);
    return bySlug?.name || team.track_preference.split(":")[0]?.trim() || null;
  }
  return null;
}

export default function InviteNotifications({
  invites,
  hasTeam,
  isLocked,
  onRespond,
  showInlineCard = true,
  disablePopup = false,
}: InviteNotificationsProps) {
  const { portalData, dismissedInviteIds, dismissInvite } = usePortal();
  const [busyId, setBusyId] = useState<string | null>(null);

  const tracks = portalData?.tracks ?? [];

  const activePopupInvite = useMemo(() => {
    if (disablePopup) return null;
    return invites.find((inv) => inv.team && !dismissedInviteIds.has(inv.id)) ?? null;
  }, [disablePopup, invites, dismissedInviteIds]);

  if (invites.length === 0) return null;

  const handleAction = async (inviteId: string, action: "accept" | "decline") => {
    setBusyId(`${inviteId}:${action}`);
    try {
      await onRespond(inviteId, action);
    } finally {
      setBusyId(null);
    }
  };

  const handleDismissPopup = () => {
    if (activePopupInvite) {
      dismissInvite(activePopupInvite.id);
    }
  };

  const popupTeam = activePopupInvite?.team ?? null;
  const popupIsFull = popupTeam ? popupTeam.member_count >= popupTeam.max_members : false;
  const popupTrackLabel = popupTeam ? resolveTeamTrackLabel(popupTeam, tracks) : null;

  return (
    <>
      {!disablePopup && (
        <Dialog
          open={Boolean(activePopupInvite && popupTeam)}
          onOpenChange={(open) => {
            if (!open) handleDismissPopup();
          }}
        >
          <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#e2822f] mb-1">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Team Invitation Received</span>
              </div>
              <DialogTitle className="text-xl flex items-center gap-2 flex-wrap min-w-0">
                <span className="break-words">{popupTeam?.name}</span>
                {popupTeam?.team_code && (
                  <Badge variant="outline" className="font-mono text-[11px] shrink-0">
                    {popupTeam.team_code}
                  </Badge>
                )}
              </DialogTitle>
              <DialogDescription>
                Review the squad details below and accept or decline this invitation.
              </DialogDescription>
            </DialogHeader>

            {activePopupInvite && popupTeam && (
              <div className="space-y-3 py-1">
                <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamAvatarBadge avatar={popupTeam.avatar} size="md" />
                    <div className="min-w-0 flex-1">
                      {popupTeam.title ? (
                        <p className="text-sm font-medium text-foreground break-words">
                          {popupTeam.title}
                        </p>
                      ) : (
                        <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                          Squad Details
                        </p>
                      )}
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-y border-border py-3 text-xs">
                    <div className="flex items-start gap-2 min-w-0">
                      <Compass className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                          Track
                        </dt>
                        <dd className="font-medium text-foreground break-words">
                          {popupTrackLabel || "Undecided"}
                        </dd>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 min-w-0">
                      <UserCheck className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                          Leader &amp; University
                        </dt>
                        <dd className="text-foreground break-words">
                          <span className="font-medium">{popupTeam.leader_name}</span>
                          {" \u2022 "}
                          <span className="text-muted-foreground">{popupTeam.leader_university}</span>
                        </dd>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 min-w-0">
                      <Users className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                          Squad Capacity
                        </dt>
                        <dd className="font-mono text-foreground">
                          {popupTeam.member_count} / {popupTeam.max_members} members
                        </dd>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 min-w-0">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                          Received Time
                        </dt>
                        <dd className="text-foreground break-words">
                          {formatInviteTimestamp(activePopupInvite.created_at)}
                        </dd>
                      </div>
                    </div>
                  </dl>

                  {popupTeam.description && (
                    <div className="space-y-1 min-w-0">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        About the Squad
                      </span>
                      <p className="text-xs text-muted-foreground leading-relaxed break-words">
                        {popupTeam.description}
                      </p>
                    </div>
                  )}

                  {activePopupInvite.message && (
                    <div className="rounded-md border-l-2 border-[#e2822f] bg-background px-3 py-2 text-xs min-w-0">
                      <span className="block text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-0.5">
                        Leader&apos;s Note
                      </span>
                      <p className="break-words">&ldquo;{activePopupInvite.message}&rdquo;</p>
                    </div>
                  )}
                </div>

                {hasTeam && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    You already belong to a team. Leave or disband your current team before accepting.
                  </p>
                )}
                {isLocked && (
                  <p className="text-xs text-destructive">
                    Team joining is currently closed or locked.
                  </p>
                )}
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-2 flex-col-reverse sm:flex-row">
              <Button
                type="button"
                variant="ghost"
                className="w-full sm:w-auto"
                disabled={busyId !== null}
                onClick={handleDismissPopup}
              >
                Decide Later
              </Button>
              {activePopupInvite && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full sm:w-auto"
                    disabled={busyId !== null}
                    onClick={() => handleAction(activePopupInvite.id, "decline")}
                  >
                    {busyId !== `${activePopupInvite.id}:decline` && <X className="h-3.5 w-3.5" />}
                    {busyId === `${activePopupInvite.id}:decline` ? "Declining..." : "Decline"}
                  </Button>
                  <Button
                    type="button"
                    className="w-full sm:w-auto"
                    disabled={busyId !== null || hasTeam || isLocked || popupIsFull}
                    onClick={() => handleAction(activePopupInvite.id, "accept")}
                  >
                    {busyId !== `${activePopupInvite.id}:accept` && <Check className="h-3.5 w-3.5" />}
                    {busyId === `${activePopupInvite.id}:accept`
                      ? "Joining..."
                      : hasTeam
                        ? "Already in a Team"
                        : popupIsFull
                          ? "Team Full"
                          : "Accept & Join"}
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {showInlineCard && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-8 w-8 rounded-lg border bg-muted flex items-center justify-center shrink-0">
                  <Bell className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <CardTitle className="text-base">Pending Team Invitations</CardTitle>
                  <CardDescription className="text-xs">
                    {invites.length} pending {invites.length === 1 ? "invitation" : "invitations"} waiting for your response
                  </CardDescription>
                </div>
              </div>
              <Badge variant="warning">Action Required</Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            {invites.map((inv) => {
              const team = inv.team;
              if (!team) return null;
              const isFull = team.member_count >= team.max_members;
              const trackLabel = resolveTeamTrackLabel(team, tracks);

              return (
                <div
                  key={inv.id}
                  className="rounded-lg border border-border bg-muted/30 p-4 flex flex-col gap-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <TeamAvatarBadge avatar={team.avatar} size="md" />
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap min-w-0">
                            <span className="font-semibold text-sm break-words">{team.name}</span>
                            <Badge variant="outline" className="font-mono text-[10px] shrink-0">
                              {team.team_code}
                            </Badge>
                          </div>
                          {team.title && (
                            <p className="text-xs font-medium text-muted-foreground break-words">
                              {team.title}
                            </p>
                          )}
                        </div>

                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 border-y border-border py-2.5 text-xs">
                          <div className="min-w-0">
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                              Track
                            </dt>
                            <dd className="font-medium text-foreground break-words">
                              {trackLabel || "Undecided"}
                            </dd>
                          </div>

                          <div className="min-w-0">
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                              Leader &amp; University
                            </dt>
                            <dd className="text-foreground break-words">
                              <span className="font-medium">{team.leader_name}</span>
                              {" \u2022 "}
                              <span className="text-muted-foreground">{team.leader_university}</span>
                            </dd>
                          </div>

                          <div className="min-w-0">
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                              Squad Capacity
                            </dt>
                            <dd className="font-mono text-foreground">
                              {team.member_count} / {team.max_members} members
                            </dd>
                          </div>

                          <div className="min-w-0">
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                              Received Time
                            </dt>
                            <dd className="text-foreground break-words">
                              {formatInviteTimestamp(inv.created_at)}
                            </dd>
                          </div>
                        </dl>

                        {team.description && (
                          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 break-words">
                            {team.description}
                          </p>
                        )}

                        {inv.message && (
                          <div className="rounded-md border-l-2 border-[#e2822f] bg-background/60 px-2.5 py-1.5 text-xs text-muted-foreground min-w-0">
                            <span className="block font-mono text-[10px] uppercase tracking-wider mb-0.5 text-foreground/70">
                              Leader&apos;s Note
                            </span>
                            <p className="italic break-words">&ldquo;{inv.message}&rdquo;</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto shrink-0 sm:self-center">
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full sm:w-auto"
                        disabled={busyId !== null}
                        onClick={() => handleAction(inv.id, "decline")}
                      >
                        {busyId !== `${inv.id}:decline` && <X className="h-3.5 w-3.5" />}
                        {busyId === `${inv.id}:decline` ? "Declining..." : "Decline"}
                      </Button>

                      <Button
                        size="sm"
                        className="w-full sm:w-auto"
                        disabled={busyId !== null || hasTeam || isLocked || isFull}
                        title={
                          hasTeam
                            ? "Leave your current team before accepting"
                            : isLocked
                              ? "Team joining is closed or locked"
                              : isFull
                                ? "Team is full"
                                : undefined
                        }
                        onClick={() => handleAction(inv.id, "accept")}
                      >
                        {busyId !== `${inv.id}:accept` && <Check className="h-3.5 w-3.5" />}
                        {busyId === `${inv.id}:accept`
                          ? "Joining..."
                          : hasTeam
                            ? "In a Team"
                            : isFull
                              ? "Team Full"
                              : "Accept & Join"}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </>
  );
}
