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
  Upload,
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
  TEAM_AVATARS,
  TEAM_TRACKS,
  isCustomAvatarDataUrl,
  parseTeamTrackPreference,
  type TeamTrackId,
} from "@/app/lib/team-schema";
import { compressTeamAvatarFile } from "@/app/lib/avatar-compress";
import type { PortalFeatureFlags } from "@/app/flags";
import TeamAvatarBadge from "./TeamAvatarBadge";
import ParticipantProfileDialog from "./ParticipantProfileDialog";
import type { ActiveTeamDetails, ParticipantProfileSummary } from "./types";

interface MyTeamPanelProps {
  team: ActiveTeamDetails | null;
  isLocked: boolean;
  flags?: PortalFeatureFlags;
  availableTeamsCount?: number;
  pendingInvitesCount?: number;
  onRefresh: () => Promise<void>;
  onSwitchToDirectory: () => void;
  onStatusMessage: (msg: { type: "success" | "error"; text: string }) => void;
}

function TeamAvatarPicker({
  value,
  disabled,
  onChange,
  onError,
}: {
  value: string;
  disabled?: boolean;
  onChange: (next: string) => void;
  onError?: (msg: string) => void;
}) {
  const [compressing, setCompressing] = useState(false);
  const [compressedLabel, setCompressedLabel] = useState<string | null>(null);
  const isCustom = isCustomAvatarDataUrl(value);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setCompressing(true);
    try {
      const { dataUrl, byteSize } = await compressTeamAvatarFile(file);
      onChange(dataUrl);
      setCompressedLabel(`${(byteSize / 1024).toFixed(1)} KB`);
    } catch (err: unknown) {
      onError?.(err instanceof Error ? err.message : "Could not compress team logo.");
    } finally {
      setCompressing(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
        {TEAM_AVATARS.map((preset) => {
          const selected = preset.id === value;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={disabled || compressing}
              onClick={() => {
                setCompressedLabel(null);
                onChange(preset.id);
              }}
              title={preset.label}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 transition-all cursor-pointer disabled:opacity-50 ${
                selected
                  ? "border-[#f8cf96] bg-[#f8cf96]/15 ring-1 ring-[#f8cf96]/50"
                  : "border-white/10 bg-[#0e0906] hover:border-white/25"
              }`}
            >
              <TeamAvatarBadge avatar={preset.id} size="sm" />
              <span className="text-[10px] text-[#f3e6cf]/75 truncate w-full text-center">
                {preset.label.split(" ")[0]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0e0906] px-3 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <TeamAvatarBadge avatar={value} size="sm" />
          <div className="text-xs min-w-0">
            <p className="text-[#f3e6cf] font-medium truncate">
              {isCustom ? "Custom Compressed Team Logo" : "Or upload a custom team logo"}
            </p>
            <p className="text-[11px] text-[#f3e6cf]/55 font-mono">
              {isCustom
                ? `Auto-compressed${compressedLabel ? ` to ${compressedLabel}` : " (< 12 KB)"} for lightweight storage`
                : "Auto-resized & WebP-compressed to a few KB"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isCustom && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled || compressing}
              onClick={() => {
                setCompressedLabel(null);
                onChange("sand-crest");
              }}
              className="h-8 px-2.5 text-xs text-red-300 hover:text-red-200 hover:bg-red-950/30 cursor-pointer"
            >
              Reset
            </Button>
          )}
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(248,207,150,0.3)] bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs font-medium text-[#f8cf96] cursor-pointer">
            {compressing ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Upload size={13} />
            )}
            <span>{compressing ? "Compressing..." : "Upload Logo"}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={disabled || compressing}
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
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
  availableTeamsCount = 0,
  pendingInvitesCount = 0,
  onRefresh,
  onSwitchToDirectory,
  onStatusMessage,
}: MyTeamPanelProps) {
  const teamCreationOpen = flags?.teamCreationOpen ?? true;
  const trackSelectionOpen = flags?.trackSelectionOpen ?? true;

  // Solo 2-path choice ("choose" vs "create")
  const [soloMode, setSoloMode] = useState<"choose" | "create">("choose");

  // Create Team form state
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [avatar, setAvatar] = useState<string>("sand-crest");
  const [description, setDescription] = useState("");
  const [trackPreference, setTrackPreference] = useState<string>("none");
  const [kaggleId, setKaggleId] = useState("");
  const [isRecruiting, setIsRecruiting] = useState(true);
  const [initialEmailsRaw, setInitialEmailsRaw] = useState("");
  const [initialInviteMessage, setInitialInviteMessage] = useState("");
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
  const [editTitle, setEditTitle] = useState("");
  const [editAvatar, setEditAvatar] = useState<string>("sand-crest");
  const [editDescription, setEditDescription] = useState("");
  const [editTrack, setEditTrack] = useState("none");
  const [editKaggleId, setEditKaggleId] = useState("");
  const [editRecruiting, setEditRecruiting] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  // Participant Profile modal state
  const [inspectedProfile, setInspectedProfile] = useState<{
    participant: ParticipantProfileSummary;
    roleLabel?: string;
  } | null>(null);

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

      if (selectedTrack === "ML" && !kaggleId.trim()) {
        throw new Error("Kaggle ID is compulsory when choosing the ML track.");
      }

      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          title: title.trim() || null,
          avatar,
          description,
          track: selectedTrack,
          kaggleId: selectedTrack === "ML" ? kaggleId.trim() : null,
          isRecruiting,
          inviteEmails,
          inviteMessage: initialInviteMessage.trim() || undefined,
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
      setTitle("");
      setAvatar("sand-crest");
      setDescription("");
      setTrackPreference("none");
      setKaggleId("");
      setInitialEmailsRaw("");
      setInitialInviteMessage("");
      setSoloMode("choose");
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
    setEditTitle(team.title || "");
    setEditAvatar(team.avatar || "sand-crest");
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
      if (nextTrack === "ML" && !effectiveActiveKaggle.trim()) {
        throw new Error("Kaggle ID is compulsory when selecting the ML track.");
      }
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: nextTrack,
          kaggleId: nextTrack === "ML" ? effectiveActiveKaggle.trim() : null,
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
      if (nextTrack === "ML" && !editKaggleId.trim()) {
        throw new Error("Kaggle ID is compulsory when selecting the ML track.");
      }
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          title: editTitle.trim() || null,
          avatar: editAvatar,
          description: editDescription,
          track: nextTrack,
          kaggleId: nextTrack === "ML" ? editKaggleId.trim() : null,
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

  // ── State 1: Participant does NOT have a team yet (Two-Path Flow) ──
  if (!team) {
    if (soloMode === "choose") {
      return (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[rgba(248,207,150,0.18)] bg-[#140e0a] p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h2 className="text-xl font-bold text-[#f8cf96]">Choose Your Hackathon Path</h2>
                <p className="text-xs sm:text-sm text-[#f3e6cf]/65 mt-1">
                  HackIEEE 2027 supports 1–4 member squads. Pick whether to join an existing squad or lead your own.
                </p>
              </div>
              <Badge variant="outline" className="font-mono text-xs border-[#e2822f]/40 text-[#ffa64d] w-fit">
                Team Size: 1–4
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Path 1: Be Part of a Team */}
              <Card className="border-white/10 bg-[#0e0906] text-[#f3e6cf] flex flex-col justify-between hover:border-[#a9d8de]/40 transition-colors">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge className="bg-[#a9d8de]/15 text-[#a9d8de] border border-[#a9d8de]/30 font-mono text-[10px]">
                      Path 01
                    </Badge>
                    <span className="text-xs font-mono text-[#f3e6cf]/55">
                      {availableTeamsCount} open {availableTeamsCount === 1 ? "team" : "teams"}
                    </span>
                  </div>
                  <CardTitle className="text-xl text-[#f8cf96] pt-2">
                    Be Part of a Team
                  </CardTitle>
                  <CardDescription className="text-[#f3e6cf]/70 text-xs sm:text-sm leading-relaxed">
                    Browse publicly listed squads, inspect their track &amp; description, and send a join request explaining why you want to join — or accept an invite sent to your email.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {pendingInvitesCount > 0 && (
                    <div className="rounded-lg border border-[#e2822f]/40 bg-[#e2822f]/10 px-3 py-2 text-xs text-[#ffa64d]">
                      You have {pendingInvitesCount} pending team{" "}
                      {pendingInvitesCount === 1 ? "invitation" : "invitations"} above.
                    </div>
                  )}
                  <Button
                    type="button"
                    onClick={onSwitchToDirectory}
                    className="w-full bg-[#a9d8de] hover:bg-[#68aec9] text-[#0b151a] font-bold cursor-pointer"
                  >
                    <Search size={15} className="mr-2" />
                    Browse Public Teams
                  </Button>
                </CardContent>
              </Card>

              {/* Path 2: Create Your Own Team */}
              <Card className="border-white/10 bg-[#0e0906] text-[#f3e6cf] flex flex-col justify-between hover:border-[#f8cf96]/45 transition-colors">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge className="bg-[#f8cf96]/15 text-[#f8cf96] border border-[#f8cf96]/35 font-mono text-[10px]">
                      Path 02
                    </Badge>
                    <span className="text-xs font-mono text-[#f3e6cf]/55">Become Leader</span>
                  </div>
                  <CardTitle className="text-xl text-[#f8cf96] pt-2">
                    Create Your Own Team
                  </CardTitle>
                  <CardDescription className="text-[#f3e6cf]/70 text-xs sm:text-sm leading-relaxed">
                    Pick a team avatar, name, title &amp; description, get a unique team code, publish your team publicly, choose your track (compulsory Kaggle ID for ML), and invite teammates by email.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    type="button"
                    disabled={isLocked || !teamCreationOpen}
                    onClick={() => setSoloMode("create")}
                    className="w-full bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold cursor-pointer"
                  >
                    <Plus size={15} className="mr-2" />
                    {isLocked
                      ? "Team Formation Locked"
                      : !teamCreationOpen
                        ? "Team Creation Closed"
                        : "Create a Team"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-[rgba(248,207,150,0.18)] bg-[#140e0a] text-[#f3e6cf]">
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <button
                  type="button"
                  onClick={() => setSoloMode("choose")}
                  className="text-xs font-mono text-[#f3e6cf]/60 hover:text-[#f8cf96] mb-1.5 inline-block cursor-pointer"
                >
                  &larr; Back to Choose Path
                </button>
                <CardTitle className="text-xl text-[#f8cf96]">Create Your Team</CardTitle>
                <CardDescription className="text-[#f3e6cf]/65 mt-1">
                  Set your avatar, name, title, description, and track. Your team gets a unique code automatically.
                </CardDescription>
              </div>
              <Badge variant="outline" className="font-mono text-xs border-[#e2822f]/40 text-[#ffa64d]">
                Team Size: 1–4
              </Badge>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleCreateTeam} className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-mono uppercase text-[#f8cf96]/85">
                  Team Avatar *
                </Label>
                <TeamAvatarPicker
                  value={avatar}
                  disabled={isLocked || creating}
                  onChange={setAvatar}
                  onError={(text) => onStatusMessage({ type: "error", text })}
                />
              </div>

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
                  <Label htmlFor="team-title" className="text-xs font-mono uppercase text-[#f8cf96]/85">
                    Team Title / Tagline (Optional)
                  </Label>
                  <Input
                    id="team-title"
                    maxLength={80}
                    disabled={isLocked || creating}
                    placeholder="e.g. Autonomous Spice Routing Engine"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="bg-white/5 border-white/15 text-white placeholder:text-white/30"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="team-track" className="text-xs font-mono uppercase text-[#f8cf96]/85">
                  Hackathon Track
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

              {trackPreference === "ML" && (
                <div className="space-y-2 rounded-xl border border-[#e2822f]/40 bg-[#e2822f]/10 p-4">
                  <Label htmlFor="team-kaggle-id" className="text-xs font-mono uppercase text-[#ffa64d]">
                    Kaggle ID (Compulsory for ML Track) *
                  </Label>
                  <Input
                    id="team-kaggle-id"
                    required
                    disabled={isLocked || !teamCreationOpen || creating}
                    placeholder="e.g. arrakis_ml_team"
                    maxLength={60}
                    value={kaggleId}
                    onChange={(e) => setKaggleId(e.target.value)}
                    className="bg-white/5 border-white/15 text-white placeholder:text-white/30"
                  />
                  <p className="text-[11px] text-[#f3e6cf]/65 font-mono">
                    Compulsory when choosing the ML track. Live Kaggle verification will be activated later.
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="team-initial-invites" className="text-xs font-mono uppercase text-[#f8cf96]/85">
                    Invite Teammates by Email (Optional, max 3)
                  </Label>
                  <Input
                    id="team-initial-invites"
                    disabled={isLocked || creating}
                    placeholder="teammate1@gmail.com, teammate2@nirmauni.ac.in"
                    value={initialEmailsRaw}
                    onChange={(e) => setInitialEmailsRaw(e.target.value)}
                    className="bg-white/5 border-white/15 text-white placeholder:text-white/30"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="team-initial-note" className="text-xs font-mono uppercase text-[#f8cf96]/85">
                    Why You&apos;re Inviting Them (Popup Note)
                  </Label>
                  <Input
                    id="team-initial-note"
                    maxLength={200}
                    disabled={isLocked || creating}
                    placeholder="e.g. Need an ML/backend lead for our team!"
                    value={initialInviteMessage}
                    onChange={(e) => setInitialInviteMessage(e.target.value)}
                    className="bg-white/5 border-white/15 text-white placeholder:text-white/30"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#f3e6cf]/55 font-mono">
                Participants holding those emails receive a live popup on their dashboard asking whether to join your team.
              </p>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-white">Publish in Public Teams Directory</p>
                  <p className="text-xs text-[#f3e6cf]/60">
                    Cached publicly so solo participants can discover your team and send join requests.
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
                    : "Publish & Create Team"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-[rgba(248,207,150,0.16)] bg-[#140e0a] text-[#f3e6cf] flex flex-col justify-between">
          <CardHeader>
            <CardTitle className="text-lg text-[#f8cf96]">Prefer to Join a Team?</CardTitle>
            <CardDescription className="text-[#f3e6cf]/65">
              Browse recruiting teams, inspect their project descriptions &amp; leaders, and send a join request with your intro message.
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
              Browse Public Teams ({availableTeamsCount})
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
            <div className="flex items-start gap-3.5">
              <TeamAvatarBadge avatar={team.avatar} size="lg" />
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
                {team.title && (
                  <p className="text-sm font-medium text-[#ffa64d]/95">{team.title}</p>
                )}
                <CardDescription className="text-sm text-[#f3e6cf]/75 max-w-2xl leading-relaxed">
                  {team.description}
                </CardDescription>
              </div>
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
                    ? "ML Track selected — compulsory Kaggle ID registered (live verification will follow)."
                    : parsedCurrentTrack.track === "SWE"
                      ? "SWE Track selected — follow scheduled submission windows."
                      : "Team leader selects either ML (compulsory Kaggle ID) or SWE (scheduled submission windows)."}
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
                    <Label className="text-[11px] font-mono uppercase text-[#ffa64d]">
                      Kaggle ID (Compulsory) *
                    </Label>
                    <Input
                      required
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
                          <button
                            type="button"
                            onClick={() =>
                              setInspectedProfile({
                                participant: reg,
                                roleLabel: m.role === "leader" ? "Team Leader" : "Team Member",
                              })
                            }
                            className="flex items-center gap-2.5 text-left group cursor-pointer"
                            title="View participant profile"
                          >
                            <Avatar className="h-8 w-8 border border-white/15 group-hover:border-[#f8cf96]/50 transition-colors">
                              <AvatarFallback className="bg-[#241910] text-[#f8cf96] text-xs font-bold">
                                {getInitials(reg.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium text-white text-sm group-hover:text-[#f8cf96] transition-colors">
                              {reg.full_name}
                            </span>
                          </button>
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
                      placeholder="Why do you want them to join? (Shown on their popup)"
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
                              <button
                                type="button"
                                disabled={!req.requester}
                                onClick={() =>
                                  req.requester &&
                                  setInspectedProfile({
                                    participant: req.requester,
                                    roleLabel: "Join Applicant",
                                  })
                                }
                                className="text-xs font-semibold text-white hover:text-[#f8cf96] truncate text-left cursor-pointer disabled:cursor-default"
                              >
                                {req.requester?.full_name || req.invitee_email}
                              </button>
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
              <Label className="text-xs font-mono uppercase text-[#f8cf96]/85">Team Avatar</Label>
              <TeamAvatarPicker
                value={editAvatar}
                disabled={savingEdit}
                onChange={setEditAvatar}
                onError={(text) => onStatusMessage({ type: "error", text })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <Label className="text-xs font-mono uppercase text-[#f8cf96]/85">
                  Team Title (Optional)
                </Label>
                <Input
                  maxLength={80}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="bg-white/5 border-white/15 text-white"
                />
              </div>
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
                <Label className="text-xs font-mono uppercase text-[#ffa64d]">
                  Kaggle ID (Compulsory) *
                </Label>
                <Input
                  required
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
      {/* Participant Profile Inspection Dialog */}
      <ParticipantProfileDialog
        participant={inspectedProfile?.participant ?? null}
        roleLabel={inspectedProfile?.roleLabel}
        open={Boolean(inspectedProfile)}
        onOpenChange={(open) => {
          if (!open) setInspectedProfile(null);
        }}
      />
    </div>
  );
}
