"use client";

import React from "react";
import {
  GraduationCap,
  MapPin,
  ShieldCheck,
  ExternalLink,
  Award,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { ParticipantProfileSummary } from "./types";

interface ParticipantProfileDialogProps {
  participant: ParticipantProfileSummary | null;
  roleLabel?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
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

export default function ParticipantProfileDialog({
  participant,
  roleLabel,
  open,
  onOpenChange,
}: ParticipantProfileDialogProps) {
  if (!participant) return null;

  const githubHref = safeHref(participant.github_url);
  const linkedinHref = safeHref(participant.linkedin_url);
  const locationText = [participant.city, participant.state].filter(Boolean).join(", ");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#140e0a] border-[rgba(248,207,150,0.24)] text-[#f3e6cf] sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3.5">
            <Avatar className="h-12 w-12 border border-[#f8cf96]/35">
              <AvatarFallback className="bg-[#241910] text-[#f8cf96] text-sm font-bold">
                {getInitials(participant.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <DialogTitle className="text-xl text-[#f8cf96] truncate">
                {participant.full_name}
              </DialogTitle>
              <DialogDescription className="flex items-center gap-2 flex-wrap mt-1 text-xs text-[#f3e6cf]/65">
                <span className="font-mono text-[#a9d8de]">{participant.registration_id}</span>
                {roleLabel && (
                  <Badge variant="outline" className="border-white/15 text-[#f8cf96] text-[10px]">
                    {roleLabel}
                  </Badge>
                )}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3 pt-2 text-sm">
          <div className="rounded-xl border border-white/10 bg-[#0e0906] p-3.5 space-y-1">
            <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50 flex items-center gap-1.5">
              <GraduationCap size={12} className="text-[#e2822f]" />
              Academic Profile
            </p>
            <p className="font-medium text-white">{participant.university}</p>
            <p className="text-xs text-[#f3e6cf]/75">
              {participant.degree} &bull; {participant.branch} &bull; {participant.year_of_study}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-[#0e0906] p-3.5 space-y-1">
              <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50 flex items-center gap-1.5">
                <MapPin size={12} className="text-[#e2822f]" />
                Location
              </p>
              <p className="text-xs font-medium text-white">
                {locationText || "Not specified"}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0e0906] p-3.5 space-y-1">
              <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50 flex items-center gap-1.5">
                <Award size={12} className="text-emerald-400" />
                IEEE Status
              </p>
              <p className="text-xs font-medium text-white flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-emerald-400" />
                {participant.is_ieee_cs_member
                  ? "IEEE CS Member"
                  : participant.is_ieee_member
                    ? "IEEE Member"
                    : "General Participant"}
              </p>
            </div>
          </div>

          {(githubHref || linkedinHref) && (
            <div className="flex flex-wrap gap-2 pt-1">
              {githubHref && (
                <a
                  href={githubHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#f8cf96] hover:bg-white/10 transition-colors"
                >
                  GitHub Profile
                  <ExternalLink size={12} />
                </a>
              )}
              {linkedinHref && (
                <a
                  href={linkedinHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#a9d8de] hover:bg-white/10 transition-colors"
                >
                  LinkedIn Profile
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
