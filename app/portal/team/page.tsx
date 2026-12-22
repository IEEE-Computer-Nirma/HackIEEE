"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Crown,
  Edit3,
  Lock,
  LogOut,
  Trash2,
  UserMinus,
  PlusCircle,
  Search,
  Upload,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { TEAM_AVATARS, isCustomAvatarDataUrl } from "@/app/lib/team-schema";
import { compressTeamAvatarFile } from "@/app/lib/avatar-compress";
import { usePortal } from "@/app/components/portal/PortalProvider";
import TeamAvatarBadge from "@/app/components/portal/TeamAvatarBadge";
import RoleBadge from "@/app/components/portal/RoleBadge";
import { DANGER_BUTTON_CLASS } from "@/app/components/portal/form-styles";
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
  const { portalData, refreshAll, patchPortalData } = usePortal();

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editAvatar, setEditAvatar] = useState("sand-crest");
  const [editDescription, setEditDescription] = useState("");
  const [editRecruiting, setEditRecruiting] = useState(true);
  const [compressing, setCompressing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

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

  const { team, timeline, flags } = portalData;
  const isLocked = timeline.teamFormationLocked;
  const teamCreationOpen = flags?.teamCreationOpen ?? true;
  const teamJoiningOpen = flags?.teamJoiningOpen ?? true;
  const trackSelectionOpen = flags?.trackSelectionOpen ?? true;

  if (!team) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">My Team</h1>
          <p className="text-sm text-muted-foreground mt-1">
            You do not belong to a team yet. Create one or request to join an open squad.
          </p>
        </div>

        {(isLocked || (!teamCreationOpen && !teamJoiningOpen)) && (
          <Alert variant="destructive">
            <Lock className="h-4 w-4" />
            <AlertTitle>Team Formation Unavailable</AlertTitle>
            <AlertDescription>
              {isLocked
                ? "Team rosters are currently locked."
                : "Team formation is currently closed."}
            </AlertDescription>
          </Alert>
        )}

        <div className="border-t border-border pt-6 flex flex-wrap gap-3">
          {teamCreationOpen && !isLocked && (
            <Button asChild size="sm">
              <Link href="/portal/create">
                <PlusCircle className="h-4 w-4" />
                Create a Team
              </Link>
            </Button>
          )}
          {teamJoiningOpen && !isLocked && (
            <Button asChild variant="outline" size="sm">
              <Link href="/portal/join">
                <Search className="h-4 w-4" />
                Join a Team
              </Link>
            </Button>
          )}
        </div>
      </div>
    );
  }

  const isLeader = team.myRole === "leader";
  const isFull = team.member_count >= team.max_members;
  const slotProgress = Math.min(100, (team.member_count / team.max_members) * 100);
  const requiresKaggle = Boolean(team.checklist?.requiresKaggle);
  const mustTransferBeforeLeave = isLeader && team.member_count > 1;
  const showActionCol = isLeader && team.members.some((m) => m.role !== "leader");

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
      patchPortalData((data) =>
        data.team
          ? {
              ...data,
              team: {
                ...data.team,
                name: editName.trim(),
                title: editTitle.trim() || null,
                avatar: editAvatar,
                description: editDescription.trim(),
                is_recruiting: editRecruiting,
              },
            }
          : data
      );
      setEditOpen(false);
      toast.success("Team details updated.");
      void refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleRecruiting = async (checked: boolean) => {
    if (isLocked || isFull) return;
    const setRecruitingLocally = (value: boolean) =>
      patchPortalData((data) =>
        data.team ? { ...data, team: { ...data.team, is_recruiting: value } } : data
      );
    setRecruitingLocally(checked);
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
      void refreshAll();
    } catch (err: unknown) {
      setRecruitingLocally(!checked);
      toast.error(err instanceof Error ? err.message : "Toggle failed.");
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
      const { type, targetRegId } = confirmAction;
      patchPortalData((data) => {
        if (!data.team) return data;
        if (type === "kick") {
          return {
            ...data,
            team: {
              ...data.team,
              member_count: Math.max(1, data.team.member_count - 1),
              members: data.team.members.filter((m) => m.registration_row_id !== targetRegId),
            },
          };
        }
        return { ...data, team: null };
      });
      setConfirmAction(null);
      void refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update membership.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <TeamAvatarBadge avatar={team.avatar} size="lg" />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight truncate">
                {team.name}
              </h1>
              <span className="font-mono text-xs text-muted-foreground">{team.team_code}</span>
            </div>
            {team.title && (
              <p className="text-sm text-muted-foreground mt-0.5 truncate">{team.title}</p>
            )}
            <p className="text-sm text-muted-foreground mt-2 max-w-[65ch]">{team.description}</p>
          </div>
        </div>

        {isLeader && (
          <div className="flex items-center gap-2 flex-wrap shrink-0">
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
            <Button asChild size="sm">
              <Link href="/portal/leader">
                <Crown className="h-3.5 w-3.5" />
                Leader Console
              </Link>
            </Button>
          </div>
        )}
      </div>

      {isLocked && (
        <Alert variant="destructive">
          <Lock className="h-4 w-4" />
          <AlertTitle>Team Roster Locked</AlertTitle>
          <AlertDescription>
            Rosters, edits, recruiting visibility, and membership changes are locked right now.
          </AlertDescription>
        </Alert>
      )}

      {/* Unified Capacity & Directory Visibility Strip (no nested cages) */}
      <div className="border-y border-border py-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-6 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono uppercase tracking-wider text-muted-foreground">
              Member Slots
            </span>
            <span className="font-mono font-medium">
              {team.member_count} / {team.max_members}
            </span>
          </div>
          <Progress value={slotProgress} className="h-1.5" />
        </div>

        {isLeader && (
          <div className="md:col-span-6 md:border-l md:border-border md:pl-6 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-sm font-medium">Open to join requests</p>
              <p className="text-xs text-muted-foreground">
                {isFull
                  ? "Closed because squad is at capacity."
                  : team.is_recruiting
                    ? "Listed publicly in Join a Team."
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
      </div>

      {/* Team Roster (open section without double Card cages) */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Team Roster</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Click any member name to inspect their verified profile.
              {requiresKaggle && (trackSelectionOpen || isLocked) && (
                <>
                  {" "}
                  Manage Kaggle handles in{" "}
                  <Link href="/portal/tracks" className="text-[#f8cf96] hover:underline">
                    Tracks
                  </Link>
                  .
                </>
              )}
            </p>
          </div>
        </div>

        {/* Mobile stacked roster view */}
        <div className="md:hidden border-y border-border divide-y divide-border">
          {team.members.map((m) => {
            const reg = m.registrations;
            if (!reg) return null;
            return (
              <div key={m.id} className="py-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setInspectedProfile({
                        participant: reg,
                        roleLabel: m.role === "leader" ? "Leader" : "Member",
                      })
                    }
                    className="flex items-center gap-2.5 text-left min-w-0 hover:underline cursor-pointer"
                  >
                    <Avatar className="h-8 w-8 border shrink-0">
                      <AvatarFallback className="text-xs font-semibold">
                        {getInitials(reg.full_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{reg.full_name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {reg.registration_id}
                      </p>
                    </div>
                  </button>

                  <RoleBadge role={m.role} />
                </div>

                <p className="text-xs text-muted-foreground">
                  {reg.university} &bull; {reg.degree}, {reg.branch} ({reg.year_of_study})
                </p>

                <div className="flex items-center justify-between gap-2 text-xs">
                  {requiresKaggle ? (
                    <span>
                      Kaggle:{" "}
                      {m.kaggle_username ? (
                        <span className="font-mono text-emerald-400">@{m.kaggle_username}</span>
                      ) : m.role === "leader" ? (
                        <span className="text-amber-400 font-medium">Leader required</span>
                      ) : (
                        <span className="text-muted-foreground">Optional</span>
                      )}
                    </span>
                  ) : (
                    <span />
                  )}

                  {isLeader && m.role !== "leader" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={isLocked}
                      onClick={() =>
                        setConfirmAction({
                          type: "kick",
                          targetRegId: reg.id,
                          targetName: reg.full_name,
                        })
                      }
                      className={`h-7 rounded-lg px-2.5 text-xs ${DANGER_BUTTON_CLASS}`}
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop table roster view */}
        <div className="hidden md:block rounded-xl border border-border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>ID</TableHead>
                <TableHead>University &amp; Branch</TableHead>
                <TableHead>Role</TableHead>
                {requiresKaggle && <TableHead>Kaggle ID</TableHead>}
                {showActionCol && <TableHead className="text-right">Action</TableHead>}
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
                      <RoleBadge role={m.role} />
                    </TableCell>
                    {requiresKaggle && (trackSelectionOpen || isLocked) && (
                      <TableCell>
                        {m.kaggle_username ? (
                          <span className="font-mono text-xs text-emerald-400">
                            @{m.kaggle_username}
                          </span>
                        ) : m.role === "leader" ? (
                          <span className="text-xs font-medium text-amber-400">Leader required</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Optional</span>
                        )}
                      </TableCell>
                    )}
                    {showActionCol && (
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
                            aria-label={`Remove ${reg.full_name}`}
                            className={`h-8 w-8 rounded-lg p-0 ${DANGER_BUTTON_CLASS}`}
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
      </section>

      {/* Clean Membership Footer Actions */}
      <section className="border-t border-border pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold">Membership Actions</h2>
          <p className="text-xs text-muted-foreground">
            {mustTransferBeforeLeave
              ? "Transfer leadership in Leader Console before leaving, or disband the squad."
              : team.member_count === 1
                ? "You are the sole member. Leaving deletes this team."
                : "Leave this squad to join or start another team before the deadline."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            size="sm"
            variant="outline"
            className={`rounded-lg ${DANGER_BUTTON_CLASS}`}
            disabled={isLocked || mustTransferBeforeLeave}
            onClick={() =>
              setConfirmAction({
                type: team.member_count === 1 ? "disband" : "leave",
              })
            }
          >
            <LogOut className="h-3.5 w-3.5" />
            {team.member_count === 1 ? "Leave & Delete Team" : "Leave Team"}
          </Button>

          {mustTransferBeforeLeave && (
            <Button asChild size="sm" variant="secondary">
              <Link href="/portal/leader">Transfer Leadership</Link>
            </Button>
          )}

          {isLeader && team.member_count > 1 && (
            <Button
              size="sm"
              variant="outline"
              className={`rounded-lg ${DANGER_BUTTON_CLASS}`}
              disabled={isLocked}
              onClick={() => setConfirmAction({ type: "disband" })}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Disband Team
            </Button>
          )}
        </div>
      </section>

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
                  {isCustomAvatarDataUrl(editAvatar)
                    ? "Custom compressed logo active"
                    : "Or upload logo (<12 KB)"}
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
                <Input required value={editName} onChange={(e) => setEditName(e.target.value)} />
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
            <AlertDialogAction
              onClick={executeConfirmedAction}
              disabled={busy}
              className="border border-red-500/50 bg-red-500/90 text-white hover:bg-red-500"
            >
              {busy
                ? "Processing..."
                : confirmAction?.type === "disband"
                  ? "Disband team"
                  : confirmAction?.type === "kick"
                    ? "Remove member"
                    : "Leave team"}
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
