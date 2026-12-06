"use client";

import React, { useState } from "react";
import {
  Users,
  Plus,
  Send,
  Crown,
  Trash2,
  LogOut,
  Edit3,
  Check,
  X,
  Loader2,
  MailPlus,
  UserMinus,
  Search,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  type TeamTrackId,
} from "@/app/lib/team-schema";
import type { PortalFeatureFlags } from "@/app/flags";
import type { ActiveTeamDetails } from "./types";

interface MyTeamPanelProps {
  team: ActiveTeamDetails | null;
  isLocked: boolean;
  flags?: PortalFeatureFlags;
  onRefresh: () => Promise<void>;
  onSwitchToDirectory: () => void;
  onStatusMessage: (msg: { type: "success" | "error"; text: string }) => void;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export default function MyTeamPanel({
  team,
  isLocked,
  flags,
  onRefresh,
  onSwitchToDirectory,
  onStatusMessage,
}: MyTeamPanelProps) {
  const teamCreationOpen = flags?.teamCreationOpen ?? true;
  const trackSelectionOpen = flags?.trackSelectionOpen ?? true;

  // Create Team form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [trackPreference, setTrackPreference] = useState<string>("none");
  const [kaggleId, setKaggleId] = useState("");
  const [isRecruiting, setIsRecruiting] = useState(true);
  const [initialEmailsRaw, setInitialEmailsRaw] = useState("");
  const [creating, setCreating] = useState(false);

  // Invite Teammate state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteNote, setInviteNote] = useState("");
  const [sendInviteEmail, setSendInviteEmail] = useState(true);
  const [sendingInvite, setSendingInvite] = useState(false);

  // Active Team inline Track Selection state (null draft falls back to live team.track_preference)
  const parsedCurrentTrack = parseTeamTrackPreference(team?.track_preference);
  const [activeTrackDraft, setActiveTrackDraft] = useState<string | null>(null);
  const [activeKaggleDraft, setActiveKaggleDraft] = useState<string | null>(null);
  const [savingTrack, setSavingTrack] = useState(false);

  const effectiveActiveTrack = activeTrackDraft ?? (parsedCurrentTrack.track || "none");
  const effectiveActiveKaggle = activeKaggleDraft ?? (parsedCurrentTrack.kaggleId || "");

  // Edit Team dialog state
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editTrack, setEditTrack] = useState("none");
  const [editKaggleId, setEditKaggleId] = useState("");
  const [editRecruiting, setEditRecruiting] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  // Leave / Disband dialog state
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [disbandMode, setDisbandMode] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const inviteEmails = initialEmailsRaw
        .split(/[\s,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

      const selectedTrack =
        trackPreference === "ML" || trackPreference === "SWE"
          ? (trackPreference as TeamTrackId)
          : null;

      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          track: selectedTrack,
          kaggleId: selectedTrack === "ML" ? kaggleId.trim() || null : null,
          isRecruiting,
          inviteEmails,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not create team.");
      }

      onStatusMessage({
        type: "success",
        text: `Team "${name}" (${json.teamCode}) created successfully!`,
      });
      setName("");
      setDescription("");
      setTrackPreference("none");
      setKaggleId("");
      setInitialEmailsRaw("");
      await onRefresh();
    } catch (err: unknown) {
      onStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to create team.",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setSendingInvite(true);
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteeEmail: inviteEmail.trim(),
          message: inviteNote.trim(),
          sendEmail: sendInviteEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to send invite.");
      }
      onStatusMessage({
        type: "success",
        text: `Invitation dispatched to ${inviteEmail.trim()}.`,
      });
      setInviteEmail("");
      setInviteNote("");
      await onRefresh();
    } catch (err: unknown) {
      onStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Could not send invitation.",
      });
    } finally {
      setSendingInvite(false);
    }
  };

  const handleInviteAction = async (
    inviteId: string,
    action: "accept" | "decline" | "revoke"
  ) => {
    setBusyAction(`${inviteId}:${action}`);
    try {
      const res = await fetch(`/api/invites/${inviteId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to process invite action.");
      }
      await onRefresh();
    } catch (err: unknown) {
      onStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Action failed.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const openEditModal = () => {
    if (!team) return;
    const parsed = parseTeamTrackPreference(team.track_preference);
    setEditName(team.name);
    setEditDescription(team.description);
    setEditTrack(parsed.track || "none");
    setEditKaggleId(parsed.kaggleId || "");
    setEditRecruiting(team.is_recruiting);
    setEditOpen(true);
  };

  const handleSaveTrackSelection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!team) return;
    setSavingTrack(true);
    try {
      const nextTrack =
        effectiveActiveTrack === "ML" || effectiveActiveTrack === "SWE"
          ? (effectiveActiveTrack as TeamTrackId)
          : null;
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: nextTrack,
          kaggleId: nextTrack === "ML" ? effectiveActiveKaggle.trim() || null : null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not save track selection.");
      }
      setActiveTrackDraft(null);
      setActiveKaggleDraft(null);
      onStatusMessage({ type: "success", text: "Track selection saved." });
      await onRefresh();
    } catch (err: unknown) {
      onStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save track selection.",
      });
    } finally {
      setSavingTrack(false);
    }
  };

  const handleSaveTeamEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!team) return;
    setSavingEdit(true);
    try {
      const nextTrack =
        editTrack === "ML" || editTrack === "SWE" ? (editTrack as TeamTrackId) : null;
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          description: editDescription,
          track: nextTrack,
          kaggleId: nextTrack === "ML" ? editKaggleId.trim() || null : null,
          isRecruiting: editRecruiting,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not update team.");
      }
      setEditOpen(false);
      onStatusMessage({ type: "success", text: "Team profile updated." });
      await onRefresh();
    } catch (err: unknown) {
      onStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Update failed.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleRecruiting = async (checked: boolean) => {
    if (!team || isLocked) return;
    setBusyAction("toggle-recruiting");
    try {
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRecruiting: checked }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Toggle failed.");
      await onRefresh();
    } catch (err: unknown) {
      onStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to toggle recruiting.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleLeaveOrKick = async (opts: { targetRegId?: number; disband?: boolean }) => {
    if (!team) return;
    setBusyAction(opts.disband ? "disband" : opts.targetRegId ? `kick:${opts.targetRegId}` : "leave");
    try {
      const res = await fetch(`/api/teams/${team.id}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRegistrationRowId: opts.targetRegId,
          disband: opts.disband,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Membership update failed.");
      setLeaveDialogOpen(false);
      onStatusMessage({
        type: "success",
        text: opts.disband
          ? "Team disbanded."
          : opts.targetRegId
            ? "Member removed from team."
            : "You left the team.",
      });
      await onRefresh();
    } catch (err: unknown) {
      onStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update membership.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  // ── State 1: Participant does NOT have a team yet ──
  if (!team) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-[rgba(248,207,150,0.18)] bg-[#140e0a] text-[#f3e6cf]">
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <CardTitle className="text-xl text-[#f8cf96]">Create Your Team</CardTitle>
                <CardDescription className="text-[#f3e6cf]/65 mt-1">
                  Start a new HackIEEE 2027 squad (1–4 members) and invite registered teammates by email.
                </CardDescription>
              </div>
              <Badge variant="outline" className="font-mono text-xs border-[#e2822f]/40 text-[#ffa64d]">
                Team Size: 1–4
              </Badge>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleCreateTeam} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="team-name" className="text-xs font-mono uppercase text-[#f8cf96]/85">
                    Team Name *
                  </Label>
                  <Input
                    id="team-name"
                    required
                    disabled={isLocked || creating}
                    placeholder="e.g. Arrakis Builders"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="bg-white/5 border-white/15 text-white placeholder:text-white/30"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="team-track" className="text-xs font-mono uppercase text-[#f8cf96]/85">
                    Track Selection
                  </Label>
                  <Select
                    value={trackPreference}
                    onValueChange={setTrackPreference}
                    disabled={isLocked || !teamCreationOpen || !trackSelectionOpen || creating}
                  >
                    <SelectTrigger id="team-track" className="bg-white/5 border-white/15 text-white">
                      <SelectValue placeholder="Decide later / Open" />
                    </SelectTrigger>
                    <SelectContent className="bg-[#18110b] border-white/15 text-[#f3e6cf]">
                      <SelectItem value="none">Decide later / Open</SelectItem>
                      {TEAM_TRACKS.map((trk) => (
                        <SelectItem key={trk.id} value={trk.id}>
                          {trk.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {trackPreference === "ML" && (
                <div className="space-y-2 rounded-xl border border-[#e2822f]/30 bg-[#e2822f]/5 p-4">
                  <Label htmlFor="team-kaggle-id" className="text-xs font-mono uppercase text-[#ffa64d]">
                    Kaggle ID (ML Track)
                  </Label>
                  <Input
                    id="team-kaggle-id"
                    disabled={isLocked || !teamCreationOpen || creating}
                    placeholder="e.g. arrakis_ml_team"
                    maxLength={60}
                    value={kaggleId}
                    onChange={(e) => setKaggleId(e.target.value)}
                    className="bg-white/5 border-white/15 text-white placeholder:text-white/30"
                  />
                  <p className="text-[11px] text-[#f3e6cf]/60 font-mono">
                    Optional now; Kaggle ID verification will be implemented in a later phase.
                  </p>
                </div>
              )}

              {trackPreference === "SWE" && (
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-[#f3e6cf]/75">
                  <span className="font-mono uppercase text-[11px] text-[#a9d8de]">SWE Track:</span>{" "}
                  Teams on the Software Engineering track follow scheduled submission windows.
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="team-desc" className="text-xs font-mono uppercase text-[#f8cf96]/85">
                  Team Description & Needed Skills *
                </Label>
                <Textarea
                  id="team-desc"
                  required
                  disabled={isLocked || creating}
                  rows={3}
                  maxLength={350}
                  placeholder="Share your hackathon focus, tech stack, or what teammates you are looking for..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-white/5 border-white/15 text-white placeholder:text-white/30"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="team-initial-invites" className="text-xs font-mono uppercase text-[#f8cf96]/85">
                  Invite Teammates by Email (Optional, comma-separated, max 3)
                </Label>
                <Input
                  id="team-initial-invites"
                  disabled={isLocked || creating}
                  placeholder="teammate1@gmail.com, teammate2@nirmauni.ac.in"
                  value={initialEmailsRaw}
                  onChange={(e) => setInitialEmailsRaw(e.target.value)}
                  className="bg-white/5 border-white/15 text-white placeholder:text-white/30"
                />
                <p className="text-[11px] text-[#f3e6cf]/55 font-mono">
                  Invited teammates see &ldquo;You have been invited&rdquo; live inside their portal and verify their names automatically on accept.
                </p>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-white">List in Available Teams Directory</p>
                  <p className="text-xs text-[#f3e6cf]/60">
                    Allow other solo participants to discover your team and request to join.
                  </p>
                </div>
                <Switch
                  checked={isRecruiting}
                  onCheckedChange={setIsRecruiting}
                  disabled={isLocked || creating}
                />
              </div>

              <Button
                type="submit"
                disabled={isLocked || !teamCreationOpen || creating}
                className="w-full sm:w-auto px-7 bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold cursor-pointer"
              >
                {creating ? (
                  <Loader2 size={16} className="animate-spin mr-2" />
                ) : (
                  <Plus size={16} className="mr-2" />
                )}
                {isLocked
                  ? "Team Formation Locked"
                  : !teamCreationOpen
                    ? "Team Creation Closed"
                    : "Create Team"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-[rgba(248,207,150,0.16)] bg-[#140e0a] text-[#f3e6cf] flex flex-col justify-between">
          <CardHeader>
            <CardTitle className="text-lg text-[#f8cf96]">Looking to Join a Team?</CardTitle>
            <CardDescription className="text-[#f3e6cf]/65">
              Browse recruiting teams, inspect their project descriptions &amp; leaders, and send a join request in one click.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4 space-y-2 text-xs text-[#f3e6cf]/75">
              <p className="font-mono uppercase text-[11px] text-[#e2822f]">Participation Rules</p>
              <ul className="space-y-1.5 list-disc list-inside">
                <li>Solo hackers (1 member) or teams up to 4 members are welcome.</li>
                <li>Inter-college teams are allowed.</li>
                <li>Each registered attendee can join 1 team at a time.</li>
              </ul>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={onSwitchToDirectory}
              className="w-full border-[rgba(248,207,150,0.3)] bg-transparent text-[#f8cf96] hover:bg-[#f8cf96]/10 cursor-pointer"
            >
              <Search size={15} className="mr-2" />
              Browse Available Teams
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── State 2: Participant IS in an active team ──
  const isLeader = team.myRole === "leader";
  const isFull = team.member_count >= team.max_members;

  return (
    <div className="space-y-6">
      {/* Main Team Card */}
      <Card className="border-[rgba(248,207,150,0.2)] bg-[#140e0a] text-[#f3e6cf]">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <CardTitle className="text-2xl text-[#f8cf96]">{team.name}</CardTitle>
                <Badge variant="outline" className="font-mono text-xs border-white/15 text-[#f3e6cf]/80">
                  {team.team_code}
                </Badge>
                <Badge className="bg-white/10 text-[#a9d8de] border border-white/15 font-mono text-xs">
                  <Users size={12} className="mr-1.5" />
                  {team.member_count}/{team.max_members} Members
                </Badge>
                {parsedCurrentTrack.displayLabel && (
                  <Badge className="bg-[#e2822f]/15 text-[#ffa64d] border border-[#e2822f]/35">
                    Track: {parsedCurrentTrack.displayLabel}
                    {parsedCurrentTrack.kaggleId ? ` (${parsedCurrentTrack.kaggleId})` : ""}
                  </Badge>
                )}
              </div>
              <CardDescription className="text-sm text-[#f3e6cf]/75 max-w-2xl leading-relaxed">
                {team.description}
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {isLeader && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isLocked}
                  onClick={openEditModal}
                  className="border-white/15 bg-transparent text-[#f3e6cf] hover:bg-white/10 cursor-pointer"
                >
                  <Edit3 size={14} className="mr-1.5" />
                  Edit Info
                </Button>
              )}

              <Button
                size="sm"
                variant="outline"
                disabled={isLocked}
                onClick={() => {
                  setDisbandMode(isLeader && team.member_count === 1);
                  setLeaveDialogOpen(true);
                }}
                className="border-red-500/35 bg-red-950/20 text-red-300 hover:bg-red-950/40 hover:text-red-200 cursor-pointer"
              >
                <LogOut size={14} className="mr-1.5" />
                {isLeader && team.member_count === 1 ? "Disband Team" : "Leave Team"}
              </Button>
            </div>
          </div>

          {isLeader && (
            <div className="mt-4 pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Switch
                  checked={team.is_recruiting && !isFull}
                  disabled={isLocked || isFull || busyAction === "toggle-recruiting"}
                  onCheckedChange={handleToggleRecruiting}
                />
                <span className="text-xs text-[#f3e6cf]/75">
                  {isFull
                    ? "Team is full (4/4) — hidden from Available Teams"
                    : team.is_recruiting
                      ? "Visible in Available Teams directory (accepting join requests)"
                      : "Private team (invite-only)"}
                </span>
              </div>
              {isLeader && team.member_count > 1 && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={isLocked}
                  onClick={() => {
                    setDisbandMode(true);
                    setLeaveDialogOpen(true);
                  }}
                  className="text-xs text-red-400 hover:text-red-300 hover:bg-red-950/30 w-fit cursor-pointer"
                >
                  <Trash2 size={13} className="mr-1.5" />
                  Disband Entire Team
                </Button>
              )}
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Track Selection Panel (ML with Kaggle ID vs SWE scheduled submission windows) */}
          <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#f8cf96]/85">
                  Track Selection
                </h3>
                <p className="text-xs text-[#f3e6cf]/65 mt-0.5">
                  {parsedCurrentTrack.track === "ML"
                    ? "ML Track selected — submit your Kaggle ID (verification will be implemented later)."
                    : parsedCurrentTrack.track === "SWE"
                      ? "SWE Track selected — follow scheduled submission windows."
                      : "Team leader selects either ML (Kaggle ID) or SWE (scheduled submission windows)."}
                </p>
              </div>
              {parsedCurrentTrack.track === "ML" && parsedCurrentTrack.kaggleId && (
                <Badge variant="outline" className="font-mono text-xs border-[#e2822f]/40 text-[#ffa64d] w-fit">
                  Kaggle ID: {parsedCurrentTrack.kaggleId}
                </Badge>
              )}
            </div>

            {isLeader && (
              <form onSubmit={handleSaveTrackSelection} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-mono uppercase text-[#f3e6cf]/70">Track</Label>
                  <Select
                    value={effectiveActiveTrack}
                    onValueChange={setActiveTrackDraft}
                    disabled={isLocked || !trackSelectionOpen || savingTrack}
                  >
                    <SelectTrigger className="bg-white/5 border-white/15 text-white h-9">
                      <SelectValue placeholder="Select track" />
                    </SelectTrigger>
                    <SelectContent className="bg-[#18110b] border-white/15 text-[#f3e6cf]">
                      <SelectItem value="none">Not selected</SelectItem>
                      {TEAM_TRACKS.map((trk) => (
                        <SelectItem key={trk.id} value={trk.id}>
                          {trk.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {effectiveActiveTrack === "ML" ? (
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-mono uppercase text-[#f3e6cf]/70">
                      Kaggle ID
                    </Label>
                    <Input
                      placeholder="e.g. kaggle_username"
                      maxLength={60}
                      disabled={isLocked || !trackSelectionOpen || savingTrack}
                      value={effectiveActiveKaggle}
                      onChange={(e) => setActiveKaggleDraft(e.target.value)}
                      className="bg-white/5 border-white/15 text-white h-9 placeholder:text-white/30"
                    />
                  </div>
                ) : (
                  <div className="text-xs text-[#f3e6cf]/55 pb-2">
                    {effectiveActiveTrack === "SWE"
                      ? "Follow scheduled submission windows."
                      : "Pick ML or SWE for your team."}
                  </div>
                )}

                <Button
                  type="submit"
                  size="sm"
                  disabled={isLocked || !trackSelectionOpen || savingTrack}
                  className="bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold h-9 cursor-pointer sm:w-fit"
                >
                  {savingTrack ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
                  Save Track
                </Button>
              </form>
            )}
          </div>

          {/* Verified Roster Table */}
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#f8cf96]/80 mb-3">
              Verified Team Roster
            </h3>
            <div className="rounded-xl border border-white/10 overflow-hidden bg-[#0e0906]">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    <TableHead className="text-[#f3e6cf]/60">Participant</TableHead>
                    <TableHead className="text-[#f3e6cf]/60">ID</TableHead>
                    <TableHead className="text-[#f3e6cf]/60">University &amp; Branch</TableHead>
                    <TableHead className="text-[#f3e6cf]/60">Role</TableHead>
                    {isLeader && <TableHead className="text-right text-[#f3e6cf]/60">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {team.members.map((m) => {
                    const reg = m.registrations;
                    if (!reg) return null;
                    return (
                      <TableRow key={m.id} className="border-white/10 hover:bg-white/[0.02]">
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-8 w-8 border border-white/15">
                              <AvatarFallback className="bg-[#241910] text-[#f8cf96] text-xs font-bold">
                                {getInitials(reg.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium text-white text-sm">{reg.full_name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-[#f3e6cf]/75">
                          {reg.registration_id}
                        </TableCell>
                        <TableCell className="text-xs text-[#f3e6cf]/75">
                          <div className="font-medium text-[#f3e6cf]">{reg.university}</div>
                          <div className="text-[#f3e6cf]/55">
                            {reg.degree}, {reg.branch} ({reg.year_of_study})
                          </div>
                        </TableCell>
                        <TableCell>
                          {m.role === "leader" ? (
                            <Badge className="bg-[#f8cf96]/15 text-[#f8cf96] border border-[#f8cf96]/35">
                              <Crown size={11} className="mr-1" />
                              Leader
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-white/15 text-[#f3e6cf]/75">
                              Member
                            </Badge>
                          )}
                        </TableCell>
                        {isLeader && (
                          <TableCell className="text-right">
                            {m.role !== "leader" && !isLocked && (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busyAction !== null}
                                onClick={() => handleLeaveOrKick({ targetRegId: reg.id })}
                                className="text-red-400 hover:text-red-300 hover:bg-red-950/30 cursor-pointer"
                                title="Remove member"
                              >
                                <UserMinus size={14} />
                              </Button>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Leader Invite & Join Requests Controls */}
          {isLeader && (
            <>
              <Separator className="bg-white/10" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Invite Teammate by Email */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <MailPlus size={16} className="text-[#e2822f]" />
                    <h3 className="text-xs font-mono uppercase tracking-wider text-[#f8cf96]/85">
                      Invite Teammate by Email
                    </h3>
                  </div>
                  <form onSubmit={handleSendInvite} className="space-y-3">
                    <Input
                      type="email"
                      required
                      disabled={isLocked || isFull || sendingInvite}
                      placeholder="teammate@gmail.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="bg-white/5 border-white/15 text-white placeholder:text-white/30"
                    />
                    <Input
                      type="text"
                      maxLength={200}
                      disabled={isLocked || isFull || sendingInvite}
                      placeholder="Optional note (e.g., Looking for backend/AI dev)"
                      value={inviteNote}
                      onChange={(e) => setInviteNote(e.target.value)}
                      className="bg-white/5 border-white/15 text-white placeholder:text-white/30"
                    />
                    <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2">
                      <span className="text-[11px] text-[#f3e6cf]/70">
                        Also send email notification (in-portal notification always sent)
                      </span>
                      <Switch
                        checked={sendInviteEmail}
                        onCheckedChange={setSendInviteEmail}
                        disabled={isLocked || isFull || sendingInvite}
                      />
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isLocked || isFull || sendingInvite}
                      className="bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold cursor-pointer"
                    >
                      {sendingInvite ? (
                        <Loader2 size={14} className="animate-spin mr-1.5" />
                      ) : (
                        <Send size={14} className="mr-1.5" />
                      )}
                      {isFull ? "Team Full (4/4)" : "Send Invitation"}
                    </Button>
                  </form>
                </div>

                {/* Pending Outgoing Invites + Incoming Join Requests */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-wider text-[#f8cf96]/85 mb-2">
                      Pending Sent Invites ({team.outgoingInvites.length})
                    </h3>
                    {team.outgoingInvites.length === 0 ? (
                      <p className="text-xs text-[#f3e6cf]/50">No pending invites sent yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {team.outgoingInvites.map((inv) => (
                          <div
                            key={inv.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0e0906] px-3 py-2 text-xs"
                          >
                            <span className="text-[#f3e6cf] truncate">{inv.invitee_email}</span>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busyAction !== null || isLocked}
                              onClick={() => handleInviteAction(inv.id, "revoke")}
                              className="h-7 px-2 text-red-400 hover:text-red-300 hover:bg-red-950/30 cursor-pointer"
                            >
                              Revoke
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-wider text-[#a9d8de] mb-2">
                      Incoming Join Requests ({team.incomingJoinRequests.length})
                    </h3>
                    {team.incomingJoinRequests.length === 0 ? (
                      <p className="text-xs text-[#f3e6cf]/50">
                        No requests from solo participants yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {team.incomingJoinRequests.map((req) => (
                          <div
                            key={req.id}
                            className="rounded-lg border border-white/10 bg-[#0e0906] p-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white truncate">
                                {req.requester?.full_name || req.invitee_email}
                              </p>
                              <p className="text-[11px] text-[#f3e6cf]/60 truncate">
                                {req.requester?.university} &bull; {req.requester?.branch}
                              </p>
                              {req.message && (
                                <p className="text-[11px] italic text-[#f3e6cf]/70 mt-1">
                                  &ldquo;{req.message}&rdquo;
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyAction !== null || isLocked}
                                onClick={() => handleInviteAction(req.id, "decline")}
                                className="h-7 w-7 p-0 border-white/15 bg-transparent text-[#f3e6cf]/80 hover:bg-white/10 cursor-pointer"
                              >
                                <X size={13} />
                              </Button>
                              <Button
                                size="sm"
                                disabled={busyAction !== null || isLocked || isFull}
                                onClick={() => handleInviteAction(req.id, "accept")}
                                className="h-7 px-2.5 bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold cursor-pointer"
                              >
                                <Check size={13} className="mr-1" />
                                Approve
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Edit Team Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="bg-[#140e0a] border-[rgba(248,207,150,0.22)] text-[#f3e6cf]">
          <DialogHeader>
            <DialogTitle className="text-[#f8cf96]">Update Team Details</DialogTitle>
            <DialogDescription className="text-[#f3e6cf]/65">
              Changes immediately update the cached Available Teams directory.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveTeamEdit} className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-mono uppercase text-[#f8cf96]/85">Team Name</Label>
              <Input
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="bg-white/5 border-white/15 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-mono uppercase text-[#f8cf96]/85">Track</Label>
              <Select value={editTrack} onValueChange={setEditTrack} disabled={!trackSelectionOpen}>
                <SelectTrigger className="bg-white/5 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#18110b] border-white/15 text-[#f3e6cf]">
                  <SelectItem value="none">Decide later / Open</SelectItem>
                  {TEAM_TRACKS.map((trk) => (
                    <SelectItem key={trk.id} value={trk.id}>
                      {trk.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {editTrack === "ML" && (
              <div className="space-y-2">
                <Label className="text-xs font-mono uppercase text-[#f8cf96]/85">Kaggle ID</Label>
                <Input
                  maxLength={60}
                  placeholder="e.g. kaggle_username"
                  value={editKaggleId}
                  onChange={(e) => setEditKaggleId(e.target.value)}
                  className="bg-white/5 border-white/15 text-white"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label className="text-xs font-mono uppercase text-[#f8cf96]/85">Description</Label>
              <Textarea
                required
                rows={3}
                maxLength={350}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="bg-white/5 border-white/15 text-white"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
                className="border-white/15 bg-transparent text-[#f3e6cf]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingEdit}
                className="bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold"
              >
                {savingEdit ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Leave / Disband Confirmation Dialog */}
      <Dialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <DialogContent className="bg-[#140e0a] border-[rgba(248,207,150,0.22)] text-[#f3e6cf]">
          <DialogHeader>
            <DialogTitle className="text-red-300">
              {disbandMode ? "Disband Team?" : "Leave Team?"}
            </DialogTitle>
            <DialogDescription className="text-[#f3e6cf]/70">
              {disbandMode
                ? "Disbanding removes the team and clears all pending invites. Members will become solo participants again."
                : isLeader
                  ? "If you leave, leadership will automatically pass to the next member who joined."
                  : "You will be removed from the team roster and can join or create another team."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setLeaveDialogOpen(false)}
              className="border-white/15 bg-transparent text-[#f3e6cf]"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleLeaveOrKick({ disband: disbandMode })}
              className="bg-red-600 hover:bg-red-500 text-white font-semibold"
            >
              {busyAction ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
              {disbandMode ? "Confirm Disband" : "Confirm Leave"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
