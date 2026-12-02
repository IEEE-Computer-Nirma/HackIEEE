"use client";

import React, { useState } from "react";
import { Bell, Check, X, Users, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

  if (invites.length === 0) return null;

  const handleAction = async (inviteId: string, action: "accept" | "decline") => {
    setBusyId(`${inviteId}:${action}`);
    try {
      await onRespond(inviteId, action);
    } finally {
      setBusyId(null);
    }
  };

  return (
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

                <p className="text-xs text-[#f3e6cf]/75">
                  Invited by <strong className="text-white">{team.leader_name}</strong> ({team.leader_university})
                </p>

                {inv.message && (
                  <p className="text-xs italic text-[#f3e6cf]/65 border-l-2 border-[#e2822f]/60 pl-2.5 mt-1">
                    &ldquo;{inv.message}&rdquo;
                  </p>
                )}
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
  );
}
