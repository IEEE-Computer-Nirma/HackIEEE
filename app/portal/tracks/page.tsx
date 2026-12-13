"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Compass,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Users,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { usePortal } from "@/app/components/portal/PortalProvider";
import DeadlineCountdown from "@/app/components/portal/DeadlineCountdown";

export default function TracksPage() {
  const { portalData, refreshAll } = usePortal();
  const [selectingTrackId, setSelectingTrackId] = useState<string | null>(null);
  const [kaggleInput, setKaggleInput] = useState<string | null>(null);
  const [savingKaggle, setSavingKaggle] = useState(false);

  if (!portalData) return null;

  const { participant, tracks, team, timeline, flags } = portalData;
  const isLocked = timeline.teamFormationLocked;
  const trackSelectionOpen = flags?.trackSelectionOpen ?? true;
  const isLeader = team?.myRole === "leader";

  const myMemberRow = team?.members.find((m) => m.registration_row_id === participant.id);
  const effectiveKaggle = kaggleInput ?? (myMemberRow?.kaggle_username || "");

  const handleSelectTrack = async (trackId: string) => {
    if (!team || !isLeader) return;
    setSelectingTrackId(trackId);
    try {
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not update team track.");
      }
      toast.success("Team track updated.");
      await refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update track.");
    } finally {
      setSelectingTrackId(null);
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
      toast.success("Your Kaggle username was updated.");
      await refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save Kaggle username.");
    } finally {
      setSavingKaggle(false);
    }
  };

  const checklist = team?.checklist;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Hackathon Tracks &amp; Kaggle ID</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Tracks are loaded directly from the database and can be changed until the deadline.
          </p>
        </div>
        <DeadlineCountdown lockAt={timeline.teamLockDate} isLocked={isLocked} />
      </div>

      {!team && (
        <Alert>
          <Users className="h-4 w-4" />
          <AlertTitle>Create or Join a Team First</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
            <span>You can browse available tracks below, then create or join a team to select one.</span>
            <Button asChild size="sm">
              <Link href="/portal/create">Create Team</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {isLocked && (
        <Alert variant="destructive">
          <Lock className="h-4 w-4" />
          <AlertTitle>Tracks Locked</AlertTitle>
          <AlertDescription>
            The deadline has passed. Track selections and Kaggle usernames are locked.
          </AlertDescription>
        </Alert>
      )}

      {/* Database Track Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tracks.map((track) => {
          const isSelected =
            team?.track?.id === track.id ||
            team?.track_id === track.id ||
            (team?.track_preference || "").toLowerCase().startsWith(track.slug.toLowerCase());

          const disabledReason = !team
            ? "Join or create a team first."
            : !isLeader
              ? "Only the team leader can change the team track."
              : isLocked
                ? "Track selection is locked after the deadline."
                : !trackSelectionOpen
                  ? "Track selection is currently closed."
                  : null;

          return (
            <Card
              key={track.id}
              className={`flex flex-col justify-between ${
                isSelected ? "border-primary ring-1 ring-primary" : ""
              }`}
            >
              <CardHeader>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <Badge variant={track.requires_kaggle ? "warning" : "secondary"}>
                    {track.requires_kaggle ? "Kaggle ID Required (All Members)" : "No Kaggle Required"}
                  </Badge>
                  {isSelected && <Badge variant="success">Selected</Badge>}
                </div>
                <CardTitle className="text-lg flex items-center gap-2 pt-2">
                  <Compass className="h-4 w-4" />
                  {track.name}
                </CardTitle>
                <CardDescription className="leading-relaxed">
                  {track.description}
                </CardDescription>
              </CardHeader>
              <CardFooter className="flex flex-col items-start gap-2">
                <Button
                  className="w-full"
                  variant={isSelected ? "secondary" : "default"}
                  disabled={Boolean(disabledReason) || isSelected || selectingTrackId !== null}
                  title={disabledReason || undefined}
                  onClick={() => handleSelectTrack(track.id)}
                >
                  {selectingTrackId === track.id
                    ? "Saving Track..."
                    : isSelected
                      ? "Active Team Track"
                      : "Select This Track"}
                </Button>
                {disabledReason && !isSelected && (
                  <p className="text-xs text-muted-foreground">{disabledReason}</p>
                )}
              </CardFooter>
            </Card>
          );
        })}
      </div>

      {/* Team Kaggle Username Completion Checklist */}
      {team && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <CardTitle className="text-lg">Kaggle Username Checklist</CardTitle>
                <CardDescription>
                  {checklist?.requiresKaggle
                    ? "Your selected track requires every member (leader included) to register a Kaggle username."
                    : "Your current track does not require Kaggle usernames, though members can still save theirs."}
                </CardDescription>
              </div>
              <Badge variant={checklist?.isComplete ? "success" : "warning"}>
                {checklist?.statusLabel || "Incomplete"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {checklist?.requiresKaggle && (checklist.missingKaggleMembers.length ?? 0) > 0 && (
              <Alert>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <AlertTitle>Team Incomplete</AlertTitle>
                <AlertDescription>
                  Still missing Kaggle username for:{" "}
                  <strong>
                    {checklist.missingKaggleMembers.map((m) => m.fullName).join(", ")}
                  </strong>
                  .
                </AlertDescription>
              </Alert>
            )}

            {/* Own Kaggle Username Form */}
            <form onSubmit={handleSaveKaggle} className="space-y-2 max-w-md">
              <p className="text-xs font-mono uppercase text-muted-foreground">
                Your Kaggle Username ({participant.full_name})
              </p>
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. kaggle_username"
                  maxLength={60}
                  disabled={isLocked || savingKaggle}
                  value={effectiveKaggle}
                  onChange={(e) => setKaggleInput(e.target.value)}
                />
                <Button type="submit" disabled={isLocked || savingKaggle}>
                  {savingKaggle ? "Saving..." : "Save"}
                </Button>
              </div>
            </form>

            {/* All Team Members Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {team.members.map((m) => {
                const name = m.registrations?.full_name || "Member";
                const hasKaggle = Boolean(m.kaggle_username?.trim());
                return (
                  <div
                    key={m.id}
                    className="rounded-lg border bg-muted/30 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{name}</p>
                      <p className="text-xs text-muted-foreground capitalize">{m.role}</p>
                    </div>
                    {hasKaggle ? (
                      <Badge variant="success" className="font-mono text-xs gap-1 shrink-0">
                        <CheckCircle2 className="h-3 w-3" />
                        {m.kaggle_username}
                      </Badge>
                    ) : checklist?.requiresKaggle ? (
                      <Badge variant="warning" className="text-xs shrink-0">
                        Missing
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs shrink-0">
                        Not Set
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
