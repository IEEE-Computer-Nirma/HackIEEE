"use client";

import React, { useMemo, useState } from "react";
import { Search, Users, UserPlus, RefreshCw, Loader2, Zap } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  TEAM_TRACKS,
  parseTeamTrackPreference,
  type PublicTeamSummary,
} from "@/app/lib/team-schema";
import TeamAvatarBadge from "./TeamAvatarBadge";

interface AvailableTeamsDirectoryProps {
  teams: PublicTeamSummary[];
  cacheSource: string | null;
  loading: boolean;
  hasTeam: boolean;
  isLocked: boolean;
  sentRequestTeamIds: Set<string>;
  onRefreshTeams: () => Promise<void>;
  onRequestSent: () => Promise<void>;
  onStatusMessage: (msg: { type: "success" | "error"; text: string }) => void;
}

export default function AvailableTeamsDirectory({
  teams,
  cacheSource,
  loading,
  hasTeam,
  isLocked,
  sentRequestTeamIds,
  onRefreshTeams,
  onRequestSent,
  onStatusMessage,
}: AvailableTeamsDirectoryProps) {
  const [query, setQuery] = useState("");
  const [trackFilter, setTrackFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  const [selectedTeam, setSelectedTeam] = useState<PublicTeamSummary | null>(null);
  const [requestNote, setRequestNote] = useState("");
  const [sending, setSending] = useState(false);

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((t) => {
      const parsedTrack = parseTeamTrackPreference(t.track_preference);
      if (trackFilter !== "all" && parsedTrack.track !== trackFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (t.title || "").toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.leader_name.toLowerCase().includes(q) ||
        t.leader_university.toLowerCase().includes(q) ||
        t.team_code.toLowerCase().includes(q)
      );
    });
  }, [teams, query, trackFilter]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshTeams();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSendJoinRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeam) return;
    setSending(true);
    try {
      const res = await fetch(`/api/teams/${selectedTeam.id}/join-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: requestNote.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not submit join request.");
      }

      onStatusMessage({
        type: "success",
        text: `Join request sent to ${selectedTeam.leader_name} (${selectedTeam.name}).`,
      });
      setSelectedTeam(null);
      setRequestNote("");
      await onRequestSent();
    } catch (err: unknown) {
      onStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to send join request.",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card className="border-[rgba(248,207,150,0.16)] bg-[#140e0a] text-[#f3e6cf]">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-xl text-[#f8cf96]">Available Teams Directory</CardTitle>
              <CardDescription className="text-[#f3e6cf]/65 mt-1">
                Publicly listed teams with open slots. Contact info stays private until you join.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {cacheSource && (
                <Badge variant="outline" className="font-mono text-[10px] border-emerald-500/30 text-emerald-300">
                  <Zap size={10} className="mr-1" />
                  {cacheSource === "redis" ? "Redis Edge Cache" : "Cached Directory"}
                </Badge>
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={refreshing}
                onClick={handleManualRefresh}
                className="border-white/15 bg-transparent text-[#f3e6cf] hover:bg-white/10 cursor-pointer"
              >
                <RefreshCw size={13} className={`mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>
          </div>

          {/* Search + Track Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4">
            <div className="sm:col-span-2 relative">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#f3e6cf]/40 pointer-events-none"
              />
              <Input
                placeholder="Search by team name, leader, college, or keywords..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9 bg-white/5 border-white/15 text-white placeholder:text-white/35"
              />
            </div>

            <Select value={trackFilter} onValueChange={setTrackFilter}>
              <SelectTrigger className="bg-white/5 border-white/15 text-white">
                <SelectValue placeholder="All Tracks" />
              </SelectTrigger>
              <SelectContent className="bg-[#18110b] border-white/15 text-[#f3e6cf]">
                <SelectItem value="all">All Tracks</SelectItem>
                {TEAM_TRACKS.map((trk) => (
                  <SelectItem key={trk.id} value={trk.id}>
                    {trk.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((idx) => (
                <Skeleton key={idx} className="h-44 rounded-xl bg-white/5" />
              ))}
            </div>
          ) : filteredTeams.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#0e0906] p-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#f8cf96]">No matching recruiting teams right now</p>
              <p className="text-xs text-[#f3e6cf]/60">
                Create your own team in the &ldquo;My Team &amp; Invites&rdquo; tab or adjust your search filters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTeams.map((t) => {
                const alreadyRequested = sentRequestTeamIds.has(t.id);
                const openSlots = t.remaining_slots ?? Math.max(0, t.max_members - t.member_count);
                const parsedTrack = parseTeamTrackPreference(t.track_preference);

                return (
                  <div
                    key={t.id}
                    className="rounded-xl border border-white/10 bg-[#0e0906] p-5 flex flex-col justify-between gap-4 hover:border-[rgba(248,207,150,0.3)] transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                          <TeamAvatarBadge avatar={t.avatar} size="md" />
                          <div className="min-w-0">
                            <h3 className="font-bold text-base text-[#f8cf96] truncate">{t.name}</h3>
                            {t.title && (
                              <p className="text-xs font-medium text-[#ffa64d]/90 truncate">
                                {t.title}
                              </p>
                            )}
                            <p className="text-xs text-[#f3e6cf]/65 mt-0.5">
                              Leader: <span className="text-white font-medium">{t.leader_name}</span> &bull;{" "}
                              {t.leader_university}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline" className="font-mono text-[10px] border-white/15 text-[#a9d8de] shrink-0">
                          <Users size={11} className="mr-1" />
                          {t.member_count}/{t.max_members}
                        </Badge>
                      </div>

                      {parsedTrack.displayLabel && (
                        <Badge className="bg-[#e2822f]/15 text-[#ffa64d] border border-[#e2822f]/30 text-[11px]">
                          {parsedTrack.displayLabel}
                        </Badge>
                      )}

                      <p className="text-xs text-[#f3e6cf]/80 leading-relaxed line-clamp-3">
                        {t.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#f3e6cf]/55">
                        {openSlots} {openSlots === 1 ? "slot" : "slots"} open &bull; {t.team_code}
                      </span>

                      <Button
                        size="sm"
                        disabled={hasTeam || isLocked || alreadyRequested}
                        onClick={() => setSelectedTeam(t)}
                        className="bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold disabled:opacity-45 cursor-pointer"
                      >
                        <UserPlus size={13} className="mr-1.5" />
                        {alreadyRequested
                          ? "Request Pending"
                          : hasTeam
                            ? "Already in Team"
                            : "Request to Join"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Join Request Dialog */}
      <Dialog open={Boolean(selectedTeam)} onOpenChange={(o) => !o && setSelectedTeam(null)}>
        <DialogContent className="bg-[#140e0a] border-[rgba(248,207,150,0.22)] text-[#f3e6cf]">
          <DialogHeader>
            <DialogTitle className="text-[#f8cf96]">
              Request to Join {selectedTeam?.name}
            </DialogTitle>
            <DialogDescription className="text-[#f3e6cf]/70">
              Send a join request to team leader {selectedTeam?.leader_name}. They will see it immediately in their portal.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSendJoinRequest} className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-mono uppercase text-[#f8cf96]/85">
                Why do you want to join this team? *
              </Label>
              <Textarea
                required
                minLength={5}
                rows={3}
                maxLength={200}
                placeholder="Share your skills, stack, and why you want to team up with them..."
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                className="bg-white/5 border-white/15 text-white placeholder:text-white/35"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedTeam(null)}
                className="border-white/15 bg-transparent text-[#f3e6cf]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={sending}
                className="bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold"
              >
                {sending ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
                Send Join Request
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
