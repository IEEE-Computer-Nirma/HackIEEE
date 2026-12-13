"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Users,
  Crown,
  Edit3,
  LogOut,
  Trash2,
  UserMinus,
  PlusCircle,
  Search,
  Upload,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  TEAM_AVATARS,
  isCustomAvatarDataUrl,
} from "@/app/lib/team-schema";
import { compressTeamAvatarFile } from "@/app/lib/avatar-compress";
import { usePortal } from "@/app/components/portal/PortalProvider";
import TeamAvatarBadge from "@/app/components/portal/TeamAvatarBadge";
import ParticipantProfileDialog from "@/app/components/portal/ParticipantProfileDialog";
import type { ParticipantProfileSummary } from "@/app/components/portal/types";

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export default function MyTeamPage() {
  const { portalData, refreshAll } = usePortal();

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editAvatar, setEditAvatar] = useState("sand-crest");
  const [editDescription, setEditDescription] = useState("");
  const [editRecruiting, setEditRecruiting] = useState(true);
  const [compressing, setCompressing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [kaggleInput, setKaggleInput] = useState<string | null>(null);
  const [savingKaggle, setSavingKaggle] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{
    type: "leave" | "disband" | "kick";
    targetRegId?: number;
    targetName?: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const [inspectedProfile, setInspectedProfile] = useState<{
    participant: ParticipantProfileSummary;
    roleLabel?: string;
  } | null>(null);

  if (!portalData) return null;

  const { participant, team, timeline } = portalData;
  const isLocked = timeline.teamFormationLocked;

  if (!team) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Team</h1>
          <p className="text-sm text-muted-foreground mt-1">
            You do not belong to a team yet.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>No Active Team</CardTitle>
            <CardDescription>
              Create a new team (even if going solo — a team of 1) or request to join an open team.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/portal/create">
                <PlusCircle className="h-4 w-4" />
                Create a Team
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/portal/join">
                <Search className="h-4 w-4" />
                Join a Team
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isLeader = team.myRole === "leader";
  const isFull = team.member_count >= team.max_members;
  const slotProgress = Math.min(100, (team.member_count / team.max_members) * 100);
  const myMemberRow = team.members.find((m) => m.registration_row_id === participant.id);
  const effectiveKaggle = kaggleInput ?? (myMemberRow?.kaggle_username || "");
  const requiresKaggle = Boolean(team.checklist?.requiresKaggle);
  const mustTransferBeforeLeave = isLeader && team.member_count > 1;

  const openEditModal = () => {
    setEditName(team.name);
    setEditTitle(team.title || "");
    setEditAvatar(team.avatar || "sand-crest");
    setEditDescription(team.description);
    setEditRecruiting(team.is_recruiting);
    setEditOpen(true);
  };

  const handleUploadEditLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCompressing(true);
    try {
      const { dataUrl, byteSize } = await compressTeamAvatarFile(file);
      setEditAvatar(dataUrl);
      toast.success(`Logo compressed to ${(byteSize / 1024).toFixed(1)} KB.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Logo compression failed.");
    } finally {
      setCompressing(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          title: editTitle.trim() || null,
          avatar: editAvatar,
          description: editDescription,
          isRecruiting: editRecruiting,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not update team.");
      }
      setEditOpen(false);
      toast.success("Team details updated.");
      await refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleRecruiting = async (checked: boolean) => {
    if (isLocked || isFull) return;
    try {
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRecruiting: checked }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to update recruiting status.");
      }
      toast.success(checked ? "Team is now open to join requests." : "Team set to invite-only.");
      await refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Toggle failed.");
    }
  };

  const handleSaveKaggle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKaggle(true);
    try {
      const res = await fetch("/api/portal/kaggle", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kaggleUsername: effectiveKaggle.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to save Kaggle username.");
      }
      setKaggleInput(null);
      toast.success("Your Kaggle username has been saved.");
      await refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save Kaggle username.");
    } finally {
      setSavingKaggle(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/teams/${team.id}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          disband: confirmAction.type === "disband",
          targetRegistrationRowId: confirmAction.targetRegId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Action failed.");
      }
      toast.success(
        confirmAction.type === "disband"
          ? "Team disbanded."
          : confirmAction.type === "kick"
            ? "Member removed from team."
            : "You left the team."
      );
      setConfirmAction(null);
      await refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update membership.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <TeamAvatarBadge avatar={team.avatar} size="lg" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight">{team.name}</h1>
              <Badge variant="outline" className="font-mono text-xs">
                {team.team_code}
              </Badge>
              <Badge variant={team.checklist?.isComplete ? "success" : "warning"}>
                {team.checklist?.statusLabel || "Incomplete"}
              </Badge>
            </div>
            {team.title && <p className="text-sm text-muted-foreground mt-0.5">{team.title}</p>}
            <p className="text-sm text-muted-foreground mt-2 max-w-2xl">{team.description}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {isLeader && (
            <Button
              size="sm"
              variant="outline"
              disabled={isLocked}
              title={isLocked ? "Locked after deadline" : undefined}
              onClick={openEditModal}
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Team
            </Button>
          )}
          {isLeader && (
            <Button asChild size="sm">
              <Link href="/portal/leader">
                <Crown className="h-3.5 w-3.5" />
                Leader Console
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Slots & Open Switch */}
      <Card>
        <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium flex items-center gap-2">
                <Users className="h-4 w-4" />
                Member Slots
              </span>
              <span className="font-mono">
                {team.member_count} of {team.max_members}
              </span>
            </div>
            <Progress value={slotProgress} className="h-2" />
          </div>

          {isLeader && (
            <div className="flex items-center justify-between rounded-lg border p-3.5">
              <div className="space-y-0.5 pr-4">
                <p className="text-sm font-medium">Open to join requests</p>
                <p className="text-xs text-muted-foreground">
                  {isFull
                    ? "Automatically closed because team reached 4/4 members."
                    : team.is_recruiting
                      ? "Visible in the Join a Team directory."
                      : "Hidden from public directory (invite-only)."}
                </p>
              </div>
              <Switch
                checked={team.is_recruiting && !isFull}
                disabled={isLocked || isFull}
                onCheckedChange={handleToggleRecruiting}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* My Kaggle Username */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <CardTitle className="text-base">Your Kaggle Username</CardTitle>
              <CardDescription className="text-xs">
                {requiresKaggle
                  ? "Required for your team's current track. Visible only to you and teammates."
                  : "Optional for your current track, or add it now in case your team switches tracks."}
              </CardDescription>
            </div>
            {requiresKaggle && !myMemberRow?.kaggle_username && (
              <Badge variant="warning">Missing Yours</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveKaggle} className="flex flex-col sm:flex-row gap-3 max-w-lg">
            <Input
              placeholder="e.g. priyansh_ml"
              maxLength={60}
              disabled={isLocked || savingKaggle}
              value={effectiveKaggle}
              onChange={(e) => setKaggleInput(e.target.value)}
            />
            <Button type="submit" disabled={isLocked || savingKaggle}>
              {savingKaggle ? "Saving..." : "Save Kaggle ID"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Roster Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Team Roster</CardTitle>
          <CardDescription>
            Click any teammate to view their verified academic profile. Emails and Kaggle usernames are private to teammates.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>University &amp; Branch</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Kaggle ID</TableHead>
                  {isLeader && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {team.members.map((m) => {
                  const reg = m.registrations;
                  if (!reg) return null;
                  return (
                    <TableRow key={m.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() =>
                            setInspectedProfile({
                              participant: reg,
                              roleLabel: m.role === "leader" ? "Leader" : "Member",
                            })
                          }
                          className="flex items-center gap-2.5 text-left hover:underline cursor-pointer"
                        >
                          <Avatar className="h-8 w-8 border">
                            <AvatarFallback className="text-xs font-semibold">
                              {getInitials(reg.full_name)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium text-sm">{reg.full_name}</span>
                        </button>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {reg.registration_id}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium">{reg.university}</div>
                        <div className="text-muted-foreground">
                          {reg.degree}, {reg.branch} ({reg.year_of_study})
                        </div>
                      </TableCell>
                      <TableCell>
                        {m.role === "leader" ? (
                          <Badge className="gap-1">
                            <Crown className="h-3 w-3" />
                            Leader
                          </Badge>
                        ) : (
                          <Badge variant="outline">Member</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {m.kaggle_username ? (
                          <Badge variant="success" className="font-mono text-xs gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            {m.kaggle_username}
                          </Badge>
                        ) : requiresKaggle ? (
                          <Badge variant="warning" className="text-xs gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Missing
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      {isLeader && (
                        <TableCell className="text-right">
                          {m.role !== "leader" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isLocked}
                              title={isLocked ? "Locked after deadline" : "Remove member"}
                              onClick={() =>
                                setConfirmAction({
                                  type: "kick",
                                  targetRegId: reg.id,
                                  targetName: reg.full_name,
                                })
                              }
                              className="text-destructive hover:text-destructive"
                            >
                              <UserMinus className="h-4 w-4" />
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
        </CardContent>
      </Card>

      {/* Danger / Leave Zone */}
      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="text-base">Membership Actions</CardTitle>
          <CardDescription>
            {mustTransferBeforeLeave
              ? "As team leader, transfer leadership in the Leader Console before leaving, or disband the team."
              : team.member_count === 1
                ? "You are the sole member. Leaving will delete this team."
                : "Leave this team to join or create a different squad before the deadline."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            disabled={isLocked || mustTransferBeforeLeave}
            title={
              isLocked
                ? "Rosters are locked after the deadline."
                : mustTransferBeforeLeave
                  ? "Transfer leadership to a teammate before leaving."
                  : undefined
            }
            onClick={() =>
              setConfirmAction({
                type: team.member_count === 1 ? "disband" : "leave",
              })
            }
          >
            <LogOut className="h-4 w-4" />
            {team.member_count === 1 ? "Leave & Delete Team" : "Leave Team"}
          </Button>

          {mustTransferBeforeLeave && (
            <Button asChild variant="secondary">
              <Link href="/portal/leader">Transfer Leadership</Link>
            </Button>
          )}

          {isLeader && team.member_count > 1 && (
            <Button
              variant="destructive"
              disabled={isLocked}
              title={isLocked ? "Rosters are locked after the deadline." : undefined}
              onClick={() => setConfirmAction({ type: "disband" })}
            >
              <Trash2 className="h-4 w-4" />
              Disband Entire Team
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Edit Team Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Team Details</DialogTitle>
            <DialogDescription>
              Updates reflect immediately in the Open Teams Directory.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-2">
              <Label>Team Avatar or Compressed Logo</Label>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {TEAM_AVATARS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setEditAvatar(preset.id)}
                    className={`flex flex-col items-center p-1.5 rounded-lg border cursor-pointer ${
                      editAvatar === preset.id ? "border-primary bg-accent" : "border-border"
                    }`}
                  >
                    <TeamAvatarBadge avatar={preset.id} size="sm" />
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between rounded-lg border p-2.5 text-xs">
                <span className="text-muted-foreground">
                  {isCustomAvatarDataUrl(editAvatar) ? "Custom compressed logo active" : "Or upload logo (<12 KB)"}
                </span>
                <label className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 cursor-pointer hover:bg-accent">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{compressing ? "Compressing..." : "Upload"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={compressing}
                    onChange={handleUploadEditLogo}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Team Name</Label>
                <Input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Team Title</Label>
                <Input
                  maxLength={80}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                required
                rows={3}
                maxLength={350}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Destructive Action AlertDialog */}
      <AlertDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === "disband"
                ? "Disband Team?"
                : confirmAction?.type === "kick"
                  ? `Remove ${confirmAction.targetName}?`
                  : "Leave Team?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === "disband"
                ? "This permanently deletes the team and clears all pending invites and join requests."
                : confirmAction?.type === "kick"
                  ? "This member will be removed from your team roster and can join another team."
                  : "You will be removed from this team roster."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={executeConfirmedAction} disabled={busy}>
              {busy ? "Processing..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
