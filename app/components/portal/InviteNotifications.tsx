"use client";

import React, { useMemo, useState } from "react";
import { Bell, Check, X, Users, Sparkles } from "lucide-react";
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
import TeamAvatarBadge from "./TeamAvatarBadge";
import type { IncomingInviteRow } from "./types";

interface InviteNotificationsProps {
  invites: IncomingInviteRow[];
  hasTeam: boolean;
  isLocked: boolean;
  onRespond: (inviteId: string, action: "accept" | "decline") => Promise<unknown>;
  showInlineCard?: boolean;
  error?: string | null;
}

export default function InviteNotifications({
  invites,
  hasTeam,
  isLocked,
  onRespond,
  showInlineCard = true,
  error = null,
}: InviteNotificationsProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  const activePopupInvite = useMemo(() => {
    return invites.find((inv) => inv.team && !dismissedIds.has(inv.id)) ?? null;
  }, [invites, dismissedIds]);

  if (invites.length === 0 && !showInlineCard) return null;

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
      setDismissedIds((prev) => new Set(prev).add(activePopupInvite.id));
    }
  };

  const popupTeam = activePopupInvite?.team ?? null;
  const popupIsFull = popupTeam ? popupTeam.member_count >= popupTeam.max_members : false;

  return (
    <>
      <Dialog
        open={Boolean(activePopupInvite && popupTeam)}
        onOpenChange={(open) => {
          if (!open) handleDismissPopup();
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1">
              <Sparkles className="h-3.5 w-3.5" />
              Team Invitation Received
            </div>
            <DialogTitle className="break-words [overflow-wrap:anywhere] text-xl">
              You have been invited to {popupTeam?.name}
            </DialogTitle>
            <DialogDescription>
              <span className="break-words [overflow-wrap:anywhere]">
                {popupTeam?.leader_name} ({popupTeam?.leader_university}) invited you to join their team. Accepting requires your confirmation.
              </span>
            </DialogDescription>
          </DialogHeader>

          {activePopupInvite && popupTeam && (
            <div className="space-y-3 py-1">
              <div className="rounded-lg border bg-muted/40 p-4 space-y-2.5">
                <div className="flex items-start gap-3">
                  <TeamAvatarBadge avatar={popupTeam.avatar} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="min-w-0 break-words [overflow-wrap:anywhere] font-semibold text-base">{popupTeam.name}</span>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {popupTeam.team_code}
                      </Badge>
                      <Badge variant="secondary" className="font-mono text-[10px] gap-1">
                        <Users className="h-3 w-3" />
                        {popupTeam.member_count}/{popupTeam.max_members}
                      </Badge>
                    </div>
                    {popupTeam.title && (
                      <p className="text-xs font-medium text-muted-foreground mt-0.5">
                        {popupTeam.title}
                      </p>
                    )}
                  </div>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  {popupTeam.description}
                </p>

                {activePopupInvite.message && (
                  <div className="rounded-md border-l-2 border-primary bg-background px-3 py-2 text-xs">
                    <span className="block text-[10px] font-mono uppercase text-muted-foreground mb-0.5">
                      Leader&apos;s Note
                    </span>
                    &ldquo;{activePopupInvite.message}&rdquo;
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
                  Team changes are locked because the deadline has passed.
                </p>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="ghost"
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
                  disabled={busyId !== null}
                  onClick={() => handleAction(activePopupInvite.id, "decline")}
                >
                  {busyId !== `${activePopupInvite.id}:decline` && <X className="h-3.5 w-3.5" />}
                  {busyId === `${activePopupInvite.id}:decline` ? "Declining..." : "Decline"}
                </Button>
                <Button
                  type="button"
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

      {showInlineCard && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="h-8 w-8 rounded-lg border bg-muted flex items-center justify-center">
                  <Bell className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle className="text-base">Pending Team Invitations</CardTitle>
                  <CardDescription className="text-xs">
                    {error
                      ? "Invitation status could not be fully refreshed."
                      : invites.length > 0
                      ? `${invites.length} pending ${invites.length === 1 ? "invitation" : "invitations"} waiting for your response`
                      : "Your in-portal invitations will appear here."}
                  </CardDescription>
                </div>
              </div>
              <Badge variant={error ? "warning" : invites.length > 0 ? "warning" : "secondary"}>
                {error ? "Status Unavailable" : invites.length > 0 ? "Action Required" : "All Caught Up"}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            {error && invites.length > 0 && (
              <p role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
                {error}
              </p>
            )}
            {invites.length === 0 && (
              error ? (
                <p role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-5 text-center text-xs text-amber-700 dark:text-amber-300">
                  {error}
                </p>
              ) : (
                <p className="rounded-lg border border-dashed border-border px-4 py-5 text-center text-xs text-muted-foreground">
                  No pending team invitations.
                </p>
              )
            )}
            {invites.map((inv) => {
              const team = inv.team;
              if (!team) return null;
              const isFull = team.member_count >= team.max_members;

              return (
                <div
                  key={inv.id}
                  className="rounded-lg border bg-muted/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <TeamAvatarBadge avatar={team.avatar} size="md" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="min-w-0 break-words font-semibold text-sm">{team.name}</span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {team.team_code}
                        </Badge>
                        <Badge variant="secondary" className="font-mono text-[10px] gap-1">
                          <Users className="h-3 w-3" />
                          {team.member_count}/{team.max_members}
                        </Badge>
                      </div>

                      {team.title && (
                        <p className="text-xs text-muted-foreground">{team.title}</p>
                      )}

                      <p className="break-words text-xs text-muted-foreground">
                        Invited by <span className="font-medium text-foreground">{team.leader_name}</span> ({team.leader_university})
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Sent {new Date(inv.created_at).toLocaleDateString()} · Status: {inv.status}
                      </p>

                      {inv.message && (
                        <p className="text-xs italic text-muted-foreground border-l-2 border-border pl-2.5 mt-1">
                          &ldquo;{inv.message}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId !== null}
                      onClick={() => handleAction(inv.id, "decline")}
                    >
                      {busyId !== `${inv.id}:decline` && <X className="h-3.5 w-3.5" />}
                      {busyId === `${inv.id}:decline` ? "Declining..." : "Decline"}
                    </Button>

                    <Button
                      size="sm"
                      disabled={busyId !== null || hasTeam || isLocked || isFull}
                      title={
                        hasTeam
                          ? "Leave your current team before accepting"
                          : isLocked
                            ? "Team formation is locked"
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
              );
            })}
          </CardContent>
        </Card>
      )}
    </>
  );
}
