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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3.5">
            <Avatar className="h-12 w-12 border">
              <AvatarFallback className="text-sm font-semibold">
                {getInitials(participant.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <DialogTitle className="text-lg truncate">
                {participant.full_name}
              </DialogTitle>
              <DialogDescription className="flex items-center gap-2 flex-wrap mt-1">
                <span className="font-mono text-xs">{participant.registration_id}</span>
                {roleLabel && (
                  <Badge variant="outline" className="text-[10px]">
                    {roleLabel}
                  </Badge>
                )}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3 pt-2 text-sm">
          <div className="rounded-lg border bg-muted/30 p-3.5 space-y-1">
            <p className="text-[11px] font-mono uppercase text-muted-foreground flex items-center gap-1.5">
              <GraduationCap className="h-3.5 w-3.5" />
              Academic Profile
            </p>
            <p className="font-medium">{participant.university}</p>
            <p className="text-xs text-muted-foreground">
              {participant.degree} &bull; {participant.branch} &bull; {participant.year_of_study}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-lg border bg-muted/30 p-3.5 space-y-1">
              <p className="text-[11px] font-mono uppercase text-muted-foreground flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                Location
              </p>
              <p className="text-xs font-medium">
                {locationText || "Not specified"}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/30 p-3.5 space-y-1">
              <p className="text-[11px] font-mono uppercase text-muted-foreground flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5" />
                IEEE Status
              </p>
              <p className="text-xs font-medium flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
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
                  className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
                >
                  GitHub Profile
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {linkedinHref && (
                <a
                  href={linkedinHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
                >
                  LinkedIn Profile
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
