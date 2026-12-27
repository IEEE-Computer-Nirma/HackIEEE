"use client";

import React, { useMemo, useState } from "react";
import { Bell, Check, X, Users, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import TeamAvatarBadge from "./TeamAvatarBadge";
import { DANGER_BUTTON_CLASS } from "./form-styles";
import type { IncomingInviteRow } from "./types";

interface InviteNotificationsProps {
  invites: IncomingInviteRow[];
  hasTeam: boolean;
  isLocked: boolean;
  onRespond: (inviteId: string, action: "accept" | "decline") => Promise<unknown>;
  showInlineCard?: boolean;
  /** Only the portal shell shows the invitation popup, so pages do not stack a second copy. */
  showPopup?: boolean;
  /** Invitations whose popup was closed, kept by the shell so the status pop-up can wait its turn. */
  dismissedIds?: ReadonlySet<string>;
  onDismiss?: (inviteId: string) => void;
  error?: string | null;
}

export default function InviteNotifications({
  invites,
  hasTeam,
  isLocked,
  onRespond,
  showInlineCard = true,
  showPopup = true,
  dismissedIds,
  onDismiss,
  error = null,
}: InviteNotificationsProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const activePopupInvite = useMemo(() => {
    return invites.find((inv) => inv.team && !dismissedIds?.has(inv.id)) ?? null;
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
    if (activePopupInvite) onDismiss?.(activePopupInvite.id);
  };

  const popupTeam = activePopupInvite?.team ?? null;
  const popupIsFull = popupTeam ? popupTeam.member_count >= popupTeam.max_members : false;

  return (
    <>
      <Dialog
        open={showPopup && Boolean(activePopupInvite && popupTeam)}
        onOpenChange={(open) => {
          if (!open) handleDismissPopup();
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <div className="space-y-1.5 pr-6">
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
          </div>

          {activePopupInvite && popupTeam && (
            <div className="space-y-3 py-1">
              <div className="rounded-xl border border-[#2c2217] bg-[#130d09] p-4 space-y-2.5">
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

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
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
          </div>
        </DialogContent>
      </Dialog>

      {showInlineCard && (
        <section
          aria-labelledby="invites-title"
          className="rounded-2xl border border-border bg-card"
        >
          <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]">
                <Bell className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 id="invites-title" className="text-sm font-semibold text-foreground">
                  Invitations for you
                </h2>
                <p className="mt-0.5 text-[13px] text-[#8f7f66]">
                  {error
                    ? "Invitation status could not be fully refreshed."
                    : invites.length > 0
                      ? "A team leader asked you to join. Accepting puts you on their team right away."
                      : "Invitations from team leaders appear here."}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border px-2 font-mono text-[11px] ${
                invites.length > 0
                  ? "border-[#e2822f]/40 bg-[#e2822f]/10 text-[#f0a868]"
                  : "border-[#3d301f] text-[#8f7f66]"
              }`}
            >
              {invites.length}
            </span>
          </div>

          <div className="space-y-3 p-5 sm:p-6">
            {error && (
              <p role="alert" className="rounded-xl bg-[#e2822f]/10 px-4 py-3 text-xs text-[#f0a868]">
                {error}
              </p>
            )}
            {invites.length === 0 && !error && (
              <p className="rounded-xl border border-dashed border-[#3d301f] px-4 py-5 text-center text-xs text-[#8f7f66]">
                No pending invitations.
              </p>
            )}
            {invites.map((inv) => {
              const team = inv.team;
              if (!team) return null;
              const isFull = team.member_count >= team.max_members;

              return (
                <div key={inv.id} className="rounded-xl border border-[#2c2217] bg-[#130d09] p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <TeamAvatarBadge avatar={team.avatar} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <span className="min-w-0 break-words text-sm font-semibold text-foreground">{team.name}</span>
                        <span className="font-mono text-[11px] text-[#8f7f66]">{team.team_code}</span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#8f7f66]">
                          <Users className="h-3 w-3" aria-hidden="true" />
                          {team.member_count}/{team.max_members}
                        </span>
                      </div>
                      {team.title && <p className="mt-0.5 text-xs text-[#bfa988]">{team.title}</p>}
                      <p className="mt-1 break-words text-xs text-[#8f7f66]">
                        Invited by <span className="text-foreground">{team.leader_name}</span> · {team.leader_university}
                      </p>
                      {inv.message && (
                        <p className="mt-3 rounded-lg bg-[#0d0b07] px-3 py-2 text-xs leading-relaxed text-[#bfa988]">
                          {inv.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-[#6f604b]">
                      Sent{" "}
                      {new Date(inv.created_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        timeZone: "Asia/Kolkata",
                      })}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className={`h-8 rounded-lg ${DANGER_BUTTON_CLASS}`}
                        disabled={busyId !== null}
                        onClick={() => handleAction(inv.id, "decline")}
                      >
                        {busyId !== `${inv.id}:decline` && <X className="h-3.5 w-3.5" />}
                        {busyId === `${inv.id}:decline` ? "Declining..." : "Decline"}
                      </Button>
                      <Button
                        size="sm"
                        className="h-8 rounded-lg"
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
                            ? "In a team"
                            : isFull
                              ? "Team full"
                              : "Accept and join"}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
