"use client";

import React from "react";
import {
  ShieldCheck,
  GraduationCap,
  MapPin,
  ExternalLink,
  Mail,
  Award,
  Users,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { parseTeamTrackPreference } from "@/app/lib/team-schema";
import TeamAvatarBadge from "./TeamAvatarBadge";
import type { ActiveTeamDetails, VerifiedParticipant } from "./types";

interface ParticipantProfileTabProps {
  participant: VerifiedParticipant;
  team: ActiveTeamDetails | null;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function safeHref(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export default function ParticipantProfileTab({
  participant,
  team,
}: ParticipantProfileTabProps) {
  const githubHref = safeHref(participant.github_url);
  const linkedinHref = safeHref(participant.linkedin_url);
  const locationText = [participant.city, participant.state].filter(Boolean).join(", ");
  const parsedTrack = parseTeamTrackPreference(team?.track_preference);

  return (
    <div className="space-y-5">
      <Card className="border-[rgba(248,207,150,0.18)] bg-[#140e0a] text-[#f3e6cf]">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14 border border-[#f8cf96]/35">
                <AvatarFallback className="bg-[#241910] text-[#f8cf96] text-base font-bold">
                  {getInitials(participant.full_name)}
                </AvatarFallback>
              </Avatar>
              <div>
                <CardTitle className="text-xl text-[#f8cf96]">
                  {participant.full_name}
                </CardTitle>
                <CardDescription className="text-[#f3e6cf]/65 mt-0.5">
                  Verified HackIEEE 2027 Participant Profile &amp; Credentials
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Badge className="bg-[#0e0906] border border-[rgba(248,207,150,0.28)] text-[#f8cf96] font-mono text-xs px-3 py-1">
                <ShieldCheck size={13} className="mr-1.5 text-emerald-400" />
                {participant.registration_id}
              </Badge>
              <Badge variant="outline" className="border-white/15 text-[#a9d8de] font-mono text-xs">
                <Award size={12} className="mr-1" />
                {participant.is_ieee_cs_member
                  ? "IEEE CS Member"
                  : participant.is_ieee_member
                    ? "IEEE Member"
                    : "General Participant"}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4">
              <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50 flex items-center gap-1.5">
                <Mail size={12} className="text-[#e2822f]" />
                Personal Email
              </p>
              <p className="font-medium text-white mt-1 truncate">{participant.email}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4">
              <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50 flex items-center gap-1.5">
                <Mail size={12} className="text-[#e2822f]" />
                College Email
              </p>
              <p className="font-medium text-white mt-1 truncate">
                {participant.college_email || "—"}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4">
              <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50 flex items-center gap-1.5">
                <MapPin size={12} className="text-[#e2822f]" />
                Location
              </p>
              <p className="font-medium text-white mt-1">{locationText || "—"}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4 sm:col-span-2">
              <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50 flex items-center gap-1.5">
                <GraduationCap size={12} className="text-[#e2822f]" />
                Institution &amp; Academic Track
              </p>
              <p className="font-medium text-white mt-1">{participant.university}</p>
              <p className="text-xs text-[#f3e6cf]/65 mt-0.5">
                {participant.degree}, {participant.branch} &bull; {participant.year_of_study}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4 flex flex-col justify-between">
              <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50">
                Developer &amp; Social Links
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {githubHref ? (
                  <a
                    href={githubHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-[#f8cf96] hover:bg-white/10"
                  >
                    GitHub <ExternalLink size={11} />
                  </a>
                ) : (
                  <span className="text-xs text-[#f3e6cf]/45">No GitHub</span>
                )}
                {linkedinHref ? (
                  <a
                    href={linkedinHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-[#a9d8de] hover:bg-white/10"
                  >
                    LinkedIn <ExternalLink size={11} />
                  </a>
                ) : (
                  <span className="text-xs text-[#f3e6cf]/45">No LinkedIn</span>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {team ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <TeamAvatarBadge avatar={team.avatar} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#f8cf96] truncate">{team.name}</span>
                      <Badge variant="outline" className="font-mono text-[10px] border-white/15 text-[#f3e6cf]/80">
                        {team.team_code}
                      </Badge>
                      <Badge className="bg-white/10 text-[#a9d8de] border border-white/15 font-mono text-[10px]">
                        <Users size={10} className="mr-1" />
                        {team.member_count}/{team.max_members}
                      </Badge>
                    </div>
                    {team.title && (
                      <p className="text-xs text-[#f3e6cf]/70 truncate mt-0.5">{team.title}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <Badge className="bg-[#f8cf96]/15 text-[#f8cf96] border border-[#f8cf96]/35 capitalize">
                    Role: {team.myRole}
                  </Badge>
                  {parsedTrack.displayLabel && (
                    <Badge className="bg-[#e2822f]/15 text-[#ffa64d] border border-[#e2822f]/35">
                      {parsedTrack.displayLabel}
                      {parsedTrack.kaggleId ? ` (${parsedTrack.kaggleId})` : ""}
                    </Badge>
                  )}
                </div>
              </>
            ) : (
              <div className="text-xs text-[#f3e6cf]/70">
                <span className="font-mono uppercase text-[#f8cf96]">Team Status:</span>{" "}
                Solo participant — choose to join an existing team or create your own in the Team tab.
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
