"use client";

import React, { useMemo, useState } from "react";
import { Bell, Check, X, Users, Loader2, Sparkles } from "lucide-react";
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
  onRespond: (inviteId: string, action: "accept" | "decline") => Promise<void>;
}

export default function InviteNotifications({
  invites,
  hasTeam,
  isLocked,
  onRespond,
}: InviteNotificationsProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  const activePopupInvite = useMemo(() => {
    return invites.find((inv) => inv.team && !dismissedIds.has(inv.id)) ?? null;
  }, [invites, dismissedIds]);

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
      setDismissedIds((prev) => new Set(prev).add(activePopupInvite.id));
    }
  };

  const popupTeam = activePopupInvite?.team ?? null;
  const popupIsFull = popupTeam ? popupTeam.member_count >= popupTeam.max_members : false;

  return (
    <>
      {/* Live Dashboard Popup Modal when invited to a team */}
      <Dialog
        open={Boolean(activePopupInvite && popupTeam)}
        onOpenChange={(open) => {
          if (!open) handleDismissPopup();
        }}
      >
        <DialogContent className="bg-[#140e0a] border-[rgba(226,130,47,0.45)] text-[#f3e6cf] sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#ffa64d] mb-1">
              <Sparkles size={14} />
              Team Invitation Received
            </div>
            <DialogTitle className="text-xl text-[#f8cf96]">
              You Have Been Invited to Join {popupTeam?.name}
            </DialogTitle>
            <DialogDescription className="text-[#f3e6cf]/70">
              {popupTeam?.leader_name} ({popupTeam?.leader_university}) wants you on their squad.
              Choose whether to join or decline.
            </DialogDescription>
          </DialogHeader>

          {activePopupInvite && popupTeam && (
            <div className="space-y-3 py-1">
              <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4 space-y-2.5">
                <div className="flex items-start gap-3">
                  <TeamAvatarBadge avatar={popupTeam.avatar} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-base text-[#f8cf96]">{popupTeam.name}</span>
                      <Badge variant="outline" className="font-mono text-[10px] border-white/15 text-[#f3e6cf]/80">
                        {popupTeam.team_code}
                      </Badge>
                      <Badge variant="outline" className="font-mono text-[10px] border-white/15 text-[#a9d8de]">
                        <Users size={11} className="mr-1" />
                        {popupTeam.member_count}/{popupTeam.max_members}
                      </Badge>
                    </div>
                    {popupTeam.title && (
                      <p className="text-xs font-medium text-[#ffa64d]/90 mt-0.5">{popupTeam.title}</p>
                    )}
                  </div>
                </div>

                <p className="text-xs text-[#f3e6cf]/80 leading-relaxed">
                  {popupTeam.description}
                </p>

                {activePopupInvite.message && (
                  <div className="rounded-lg border-l-2 border-[#e2822f] bg-white/[0.03] px-3 py-2 text-xs text-[#f3e6cf]/85">
                    <span className="block text-[10px] font-mono uppercase text-[#ffa64d] mb-0.5">
                      Leader&apos;s Note
                    </span>
                    &ldquo;{activePopupInvite.message}&rdquo;
                  </div>
                )}
              </div>

              {hasTeam && (
                <p className="text-xs text-amber-300">
                  You already belong to a team. Leave or disband your current team before accepting.
                </p>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={busyId !== null}
              onClick={handleDismissPopup}
              className="text-[#f3e6cf]/70 hover:text-white hover:bg-white/10 cursor-pointer"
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
                  className="border-white/15 bg-transparent text-[#f3e6cf] hover:bg-white/10 cursor-pointer"
                >
                  {busyId === `${activePopupInvite.id}:decline` ? (
                    <Loader2 size={14} className="animate-spin mr-1.5" />
                  ) : (
                    <X size={14} className="mr-1.5" />
                  )}
                  Decline
                </Button>
                <Button
                  type="button"
                  disabled={busyId !== null || hasTeam || isLocked || popupIsFull}
                  onClick={() => handleAction(activePopupInvite.id, "accept")}
                  className="bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold cursor-pointer disabled:opacity-50"
                >
                  {busyId === `${activePopupInvite.id}:accept` ? (
                    <Loader2 size={14} className="animate-spin mr-1.5" />
                  ) : (
                    <Check size={14} className="mr-1.5" />
                  )}
                  {hasTeam ? "Already in a Team" : popupIsFull ? "Team Full" : "Accept & Join"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Persistent Inbox Card for pending invitations */}
      <Card className="border-[rgba(226,130,47,0.45)] bg-[#19110a] text-[#f3e6cf] shadow-lg">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-full bg-[#e2822f]/20 border border-[#e2822f]/40 flex items-center justify-center text-[#ffa64d]">
                <Bell size={16} />
              </span>
              <div>
                <CardTitle className="text-base sm:text-lg text-[#f8cf96]">
                  You Have Been Invited
                </CardTitle>
                <CardDescription className="text-xs text-[#f3e6cf]/65">
                  {invites.length} pending team {invites.length === 1 ? "invitation" : "invitations"}
                </CardDescription>
              </div>
            </div>
            <Badge className="bg-[#e2822f]/20 text-[#ffa64d] border border-[#e2822f]/40 hover:bg-[#e2822f]/20 font-mono text-[11px]">
              Action Required
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {invites.map((inv) => {
            const team = inv.team;
            if (!team) return null;
            const isFull = team.member_count >= team.max_members;

            return (
              <div
                key={inv.id}
                className="rounded-xl border border-white/10 bg-[#0e0906] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <TeamAvatarBadge avatar={team.avatar} size="md" />
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#f8cf96] text-base">{team.name}</span>
                      <Badge variant="outline" className="font-mono text-[10px] border-white/15 text-[#f3e6cf]/75">
                        {team.team_code}
                      </Badge>
                      <Badge variant="outline" className="font-mono text-[10px] border-white/15 text-[#a9d8de]">
                        <Users size={11} className="mr-1" />
                        {team.member_count}/{team.max_members} Members
                      </Badge>
                    </div>

                    {team.title && (
                      <p className="text-xs font-medium text-[#ffa64d]/90">{team.title}</p>
                    )}

                    <p className="text-xs text-[#f3e6cf]/75">
                      Invited by <strong className="text-white">{team.leader_name}</strong> ({team.leader_university})
                    </p>

                    {inv.message && (
                      <p className="text-xs italic text-[#f3e6cf]/65 border-l-2 border-[#e2822f]/60 pl-2.5 mt-1">
                        &ldquo;{inv.message}&rdquo;
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId !== null}
                    onClick={() => handleAction(inv.id, "decline")}
                    className="border-white/15 bg-transparent text-[#f3e6cf]/80 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    {busyId === `${inv.id}:decline` ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <>
                        <X size={14} className="mr-1" />
                        Decline
                      </>
                    )}
                  </Button>

                  <Button
                    size="sm"
                    disabled={busyId !== null || hasTeam || isLocked || isFull}
                    onClick={() => handleAction(inv.id, "accept")}
                    className="bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold cursor-pointer disabled:opacity-50"
                  >
                    {busyId === `${inv.id}:accept` ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <>
                        <Check size={14} className="mr-1" />
                        {hasTeam ? "Leave Current Team First" : isFull ? "Team Full" : "Accept & Join"}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </>
  );
}
