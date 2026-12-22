"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Check,
  AlertTriangle,
  Lock,
  Users,
  Compass,
  KeyRound,
  HeartPulse,
  Leaf,
  TrendingUp,
  Code2,
  Video,
  Trophy,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DatabaseTrack } from "@/app/lib/team-schema";
import { usePortal } from "@/app/components/portal/PortalProvider";
import { KAGGLE_COMPETITION_URL } from "@/app/lib/submission-eligibility";

const KAGGLE_HANDLE_REGEX = /^[A-Za-z0-9_-]{1,60}$/;

function getCleanTrackDescription(track: DatabaseTrack): string {
  if (track.slug.toLowerCase() === "ml" || track.requires_kaggle) {
    return "Build predictive models, neural systems, or data pipelines. Team Leader Kaggle ID is compulsory; teammates optional.";
  }
  return track.description;
}

const DEV_TRACK_THEMES = [
  {
    id: "healthcare",
    title: "Healthcare & Accessibility",
    badge: "Theme 01",
    icon: HeartPulse,
    summary:
      "Developing inclusive software and assistive technologies for differently abled citizens.",
    accentBorder: "border-rose-500/45",
    accentBg: "bg-rose-950/25",
    accentBadge: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    accentIcon: "text-rose-400",
  },
  {
    id: "sustainability",
    title: "Sustainability & CleanTech",
    badge: "Theme 02",
    icon: Leaf,
    summary:
      "Building analytics tools to audit environmental impact and suggest data-driven decarbonization strategies for businesses.",
    accentBorder: "border-emerald-500/45",
    accentBg: "bg-emerald-950/25",
    accentBadge: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    accentIcon: "text-emerald-400",
  },
  {
    id: "fintech",
    title: "FinTech & Market Intelligence",
    badge: "Theme 03",
    icon: TrendingUp,
    summary:
      "Leveraging AI to analyze market dynamics, track volatility drivers, and uncover anomaly insights in financial markets.",
    accentBorder: "border-sky-500/45",
    accentBg: "bg-sky-950/25",
    accentBadge: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    accentIcon: "text-sky-400",
  },
] as const;

export default function TracksPage() {
  const { portalData, refreshAll } = usePortal();
  const [selectingTrackId, setSelectingTrackId] = useState<string | null>(null);
  const [kaggleInput, setKaggleInput] = useState<string | null>(null);
  const [savingKaggle, setSavingKaggle] = useState(false);

  // Pop-up modal state when selecting or editing a Kaggle-required track (e.g. ML)
  const [modalTrack, setModalTrack] = useState<DatabaseTrack | null>(null);
  const [leaderKaggleDraft, setLeaderKaggleDraft] = useState("");
  const [teammateDrafts, setTeammateDrafts] = useState<Record<number, string>>({});
  const [modalError, setModalError] = useState<string | null>(null);
  const [savingModal, setSavingModal] = useState(false);

  // Explicit Dev Track (SWE) theme selection & confirmation modal state
  const [previewDevThemeId, setPreviewDevThemeId] = useState<string | null>(null);
  const [devModalTrack, setDevModalTrack] = useState<DatabaseTrack | null>(null);
  const [devThemeDraft, setDevThemeDraft] = useState<"healthcare" | "sustainability" | "fintech">(
    "healthcare"
  );
  const [devModalError, setDevModalError] = useState<string | null>(null);
  const [savingDevModal, setSavingDevModal] = useState(false);

  if (!portalData) return null;

  const { participant, tracks, team, timeline, flags } = portalData;
  const isLocked = timeline.teamFormationLocked;
  const teamCreationOpen = flags?.teamCreationOpen ?? true;
  const teamJoiningOpen = flags?.teamJoiningOpen ?? true;
  const trackSelectionOpen = flags?.trackSelectionOpen ?? true;
  const isLeader = team?.myRole === "leader";

  const myMemberRow = team?.members.find((m) => m.registration_row_id === participant.id);
  const effectiveKaggle = kaggleInput ?? (myMemberRow?.kaggle_username || "");
  const leaderRow = team?.members.find((m) => m.role === "leader");
  const teammateRows = team?.members.filter((m) => m.role !== "leader") ?? [];
  const checklist = team?.checklist;
  const isMlTrackActive = Boolean(team && checklist?.requiresKaggle);
  const isDevTrackActive = Boolean(
    team &&
      !isMlTrackActive &&
      (team.track?.slug?.toLowerCase() === "swe" ||
        (team.track_preference || "").toLowerCase().startsWith("swe"))
  );

  const savedDevTheme: "healthcare" | "sustainability" | "fintech" | null = (() => {
    if (!isDevTrackActive || !team) return null;
    if (
      team.dev_theme === "healthcare" ||
      team.dev_theme === "sustainability" ||
      team.dev_theme === "fintech"
    ) {
      return team.dev_theme;
    }
    const pref = (team.track_preference || "").toLowerCase();
    if (pref.includes("health")) return "healthcare";
    if (pref.includes("sustain")) return "sustainability";
    if (pref.includes("fintech")) return "fintech";
    return null;
  })();

  const activePreviewThemeId = previewDevThemeId ?? savedDevTheme ?? "healthcare";
  const sweTrackObj =
    tracks.find((t) => t.slug.toLowerCase() === "swe") ??
    (team?.track?.slug?.toLowerCase() === "swe" ? team.track : null);

  const openKaggleModalForTrack = (track: DatabaseTrack) => {
    if (!team || !isLeader) return;
    setModalError(null);
    setLeaderKaggleDraft(leaderRow?.kaggle_username || "");
    const nextTeammates: Record<number, string> = {};
    for (const m of teammateRows) {
      nextTeammates[m.registration_row_id] = m.kaggle_username || "";
    }
    setTeammateDrafts(nextTeammates);
    setModalTrack(track);
  };

  const openDevModalForTrack = (
    track: DatabaseTrack,
    initialTheme?: "healthcare" | "sustainability" | "fintech"
  ) => {
    if (!team || !isLeader) return;
    setDevModalError(null);
    setDevThemeDraft(initialTheme ?? savedDevTheme ?? "healthcare");
    setDevModalTrack(track);
  };

  const handleSelectTrackClick = (track: DatabaseTrack) => {
    if (!team || !isLeader) return;

    if (track.requires_kaggle) {
      openKaggleModalForTrack(track);
      return;
    }

    openDevModalForTrack(track);
  };

  const handleConfirmDevModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!team || !devModalTrack) return;
    setDevModalError(null);
    setSavingDevModal(true);
    try {
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackId: devModalTrack.id,
          devTheme: devThemeDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not update Dev track theme.");
      }
      const chosen = DEV_TRACK_THEMES.find((t) => t.id === devThemeDraft);
      setPreviewDevThemeId(devThemeDraft);
      setDevModalTrack(null);
      toast.success(
        `Saved: SWE / ${chosen?.title || devThemeDraft}. Run /sync in #portal-support to update Discord roles.`
      );
      await refreshAll();
    } catch (err: unknown) {
      setDevModalError(
        err instanceof Error ? err.message : "Failed to save Dev track theme."
      );
    } finally {
      setSavingDevModal(false);
    }
  };

  const handleConfirmKaggleModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!team || !modalTrack) return;
    setModalError(null);

    const cleanLeader = leaderKaggleDraft.trim();
    if (!cleanLeader) {
      setModalError("Team Leader Kaggle ID is compulsory for this track.");
      return;
    }
    if (!KAGGLE_HANDLE_REGEX.test(cleanLeader)) {
      setModalError(
        "Leader Kaggle ID may only contain letters, numbers, underscores, and hyphens."
      );
      return;
    }

    const memberKaggleIds: Array<{ registrationRowId: number; kaggleUsername: string }> = [];
    for (const m of teammateRows) {
      const val = (teammateDrafts[m.registration_row_id] || "").trim();
      if (val && !KAGGLE_HANDLE_REGEX.test(val)) {
        const name = m.registrations?.full_name || "Teammate";
        setModalError(
          `${name}'s Kaggle ID may only contain letters, numbers, underscores, and hyphens.`
        );
        return;
      }
      if (val !== (m.kaggle_username || "")) {
        memberKaggleIds.push({
          registrationRowId: m.registration_row_id,
          kaggleUsername: val,
        });
      }
    }

    setSavingModal(true);
    try {
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackId: modalTrack.id,
          leaderKaggleId: cleanLeader,
          memberKaggleIds,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setModalError(json.error || "Could not update track and Kaggle IDs.");
        return;
      }

      toast.success(`${modalTrack.name} and Kaggle IDs saved.`);
      setModalTrack(null);
      await refreshAll();
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : "Failed to save track details.");
    } finally {
      setSavingModal(false);
    }
  };

  const handleSaveMyKaggle = async (e: React.FormEvent) => {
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
        throw new Error(json.error || "Failed to save Kaggle ID.");
      }
      setKaggleInput(null);
      toast.success("Your Kaggle ID was saved.");
      await refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save Kaggle ID.");
    } finally {
      setSavingKaggle(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#e2822f]">
          Competition Tracks
        </p>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mt-1">
          Hackathon Tracks
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Select either ML or SWE for your team. Changes stay open whenever track selection is
          enabled before the lock deadline.
        </p>
      </div>

      {!team && (
        <Alert>
          <Users className="h-4 w-4" />
          <AlertTitle>Create or Join a Team First</AlertTitle>
          <AlertDescription className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              Browse the tracks below, then form or join a squad to lock in your competition track.
            </span>
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              {teamCreationOpen && !isLocked && (
                <Button asChild size="sm">
                  <Link href="/portal/create">Create Team</Link>
                </Button>
              )}
              {teamJoiningOpen && !isLocked && (
                <Button asChild size="sm" variant="outline">
                  <Link href="/portal/join">Join Team</Link>
                </Button>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}

      {isLocked && (
        <Alert variant="destructive">
          <Lock className="h-4 w-4" />
          <AlertTitle>Tracks Locked</AlertTitle>
          <AlertDescription>
            The team lock flag or deadline is active. Track selections can no longer be changed.
          </AlertDescription>
        </Alert>
      )}

      {!isLocked && !trackSelectionOpen && (
        <Alert>
          <Lock className="h-4 w-4 text-[#e2822f]" />
          <AlertTitle>Track Selection Unavailable</AlertTitle>
          <AlertDescription>
            Track selection is currently closed. Your squad will appear ready here once tracks open.
          </AlertDescription>
        </Alert>
      )}

      {/* Clean 2-Track Selection Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {tracks.map((track) => {
          const isSelected =
            team?.track?.id === track.id ||
            team?.track_id === track.id ||
            (team?.track_preference || "").toLowerCase().startsWith(track.slug.toLowerCase());

          const disabledReason = !team
            ? "Join or create a team first."
            : !isLeader
              ? "Only the team leader can change tracks."
              : isLocked
                ? "Tracks are locked after the deadline."
                : !trackSelectionOpen
                  ? "Track selection is currently closed."
                  : null;

          return (
            <div
              key={track.id}
              className={`rounded-xl border p-5 sm:p-6 flex flex-col justify-between gap-5 ${
                isSelected
                  ? "border-[#f8cf96]/55 bg-[#19120c]"
                  : "border-border bg-card"
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#e2822f]">
                    {track.slug.toUpperCase()} Track
                  </span>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                      <Check className="h-3.5 w-3.5" />
                      Active
                    </span>
                  )}
                </div>

                <h2 className="text-lg font-semibold flex items-center gap-2 text-foreground">
                  <Compass className="h-4 w-4 text-[#f8cf96] shrink-0" />
                  <span>{track.name}</span>
                </h2>

                <p className="text-sm text-muted-foreground leading-relaxed">
                  {getCleanTrackDescription(track)}
                </p>

                <p className="text-xs text-[#f3e6cf]/70 pt-1">
                  {track.requires_kaggle
                    ? "Kaggle ID: Compulsory for Team Leader \u2022 Optional for teammates"
                    : "Deliverables: Public GitHub Repo + YouTube Demo in Submission Window"}
                </p>
              </div>

              <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2">
                {isSelected ? (
                  <>
                    <span className="text-xs font-medium text-[#f8cf96]">
                      {track.requires_kaggle
                        ? "Selected track"
                        : savedDevTheme
                          ? `Selected: ${DEV_TRACK_THEMES.find((t) => t.id === savedDevTheme)?.title}`
                          : "Selected track (choose theme below)"}
                    </span>
                    {track.requires_kaggle && isLeader && !isLocked && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openKaggleModalForTrack(track)}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Update Kaggle IDs
                      </Button>
                    )}
                    {!track.requires_kaggle && isLeader && !isLocked && trackSelectionOpen && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openDevModalForTrack(track)}
                      >
                        {savedDevTheme ? "Change Dev Theme" : "Select Dev Theme"}
                      </Button>
                    )}
                  </>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant={track.requires_kaggle ? "default" : "outline"}
                    disabled={Boolean(disabledReason) || selectingTrackId !== null}
                    onClick={() => handleSelectTrackClick(track)}
                  >
                    {selectingTrackId === track.id
                      ? "Saving..."
                      : `Select ${track.slug.toUpperCase()}`}
                  </Button>
                )}

                {disabledReason && !isSelected && (
                  <span className="text-xs text-muted-foreground">{disabledReason}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Dev Track (SWE): 3 Interactive Colored Theme Cards + Rules */}
      {isDevTrackActive && (
        <section className="rounded-xl border border-[#f8cf96]/25 bg-[#15100b] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e2822f]">
                Dev Track Themes &amp; Rules
              </p>
              <h2 className="text-base font-semibold mt-0.5">
                Three Semi-Open Problem Themes
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5 max-w-[68ch]">
                Toggle between the themes below to explore what you can build. Define your own
                problem statement — cross-theme solutions addressing multiple problems are
                encouraged.
              </p>
            </div>
            <Badge
              variant="outline"
              className="shrink-0 gap-1.5 rounded-full border-[#f8cf96]/60 bg-gradient-to-b from-[#f8cf96]/25 to-[#e2822f]/15 px-3 py-1 text-[#ffe3bd] font-semibold"
            >
              <Trophy className="h-3.5 w-3.5 text-[#f8cf96]" />
              <span>Unified Dev Prize Pool</span>
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {DEV_TRACK_THEMES.map((theme) => {
              const Icon = theme.icon;
              const isSaved = savedDevTheme === theme.id;
              const isPreviewed = activePreviewThemeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setPreviewDevThemeId(theme.id)}
                  aria-pressed={isPreviewed}
                  className={`text-left rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                    isSaved || isPreviewed
                      ? `${theme.accentBorder} ${theme.accentBg} shadow-md`
                      : "border-border/70 bg-card/40 hover:border-border"
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${theme.accentBadge}`}
                      >
                        {theme.badge}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isSaved && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                            <Check className="h-3 w-3" />
                            Active
                          </span>
                        )}
                        <Icon className={`h-4 w-4 shrink-0 ${theme.accentIcon}`} />
                      </div>
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">{theme.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {theme.summary}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {isSaved
                      ? "Your team's active theme"
                      : isPreviewed
                        ? "Previewing details (not saved yet)"
                        : "Click to preview"}
                  </span>
                </button>
              );
            })}
          </div>

          {isLeader &&
            !isLocked &&
            trackSelectionOpen &&
            sweTrackObj &&
            activePreviewThemeId !== savedDevTheme && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[#f8cf96]/30 bg-[#1a130c] p-3.5">
                <p className="text-xs text-muted-foreground">
                  Previewing{" "}
                  <strong className="text-foreground">
                    {DEV_TRACK_THEMES.find((t) => t.id === activePreviewThemeId)?.title}
                  </strong>
                  . Your saved selection has not changed yet.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    openDevModalForTrack(
                      sweTrackObj,
                      activePreviewThemeId as "healthcare" | "sustainability" | "fintech"
                    )
                  }
                >
                  {savedDevTheme ? "Switch Dev Theme..." : "Confirm This Theme..."}
                </Button>
              </div>
            )}

          <div className="rounded-lg border border-border/70 bg-background/50 p-4 space-y-2.5">
            <p className="text-xs font-mono uppercase tracking-wider text-[#f8cf96]">
              Mandatory Dev Track Rules &amp; Deliverables
            </p>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <Code2 className="h-3.5 w-3.5 text-[#f8cf96] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-foreground">Public GitHub Repository:</strong> Your
                  project repository must be made public by the end of the hackathon.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Video className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-foreground">Public YouTube Video:</strong> Upload a
                  demo of your working solution or a presentation of your idea to YouTube (set
                  to <strong className="text-foreground">Public</strong>) before the submission
                  deadline.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-foreground">Single Prize Pool:</strong> All three Dev
                  themes compete under the same Dev Track prize pool; cross-theme solutions are
                  welcome.
                </span>
              </li>
            </ul>
          </div>
        </section>
      )}

      {/* ML Track Only: Official Kaggle Challenge Card + Kaggle ID Verification Panel */}
      {isMlTrackActive && team && (
        <section className="rounded-xl border border-[#e2822f]/50 bg-[#17110b] p-5 sm:p-6 space-y-5">
          {/* Official Kaggle Challenge Card */}
          <div className="rounded-xl border border-[#20BEFF]/35 bg-gradient-to-br from-[#20BEFF]/10 via-[#121922] to-[#121418] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 rounded-md border border-[#20BEFF]/40 bg-[#20BEFF]/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#7dd9ff]">
                  <Sparkles className="h-3 w-3" />
                  Official ML Challenge
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  Hosted on Kaggle
                </span>
              </div>
              <h2 className="text-base font-semibold text-foreground">
                HackIEEE ML Challenge
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-[65ch]">
                Single unified Machine Learning challenge. Join the competition on Kaggle with
                your registered Team Leader Kaggle ID, train your models, and submit predictions
                for leaderboard + notebook reproducibility evaluation.
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="shrink-0 bg-[#20BEFF] hover:bg-[#19a8e6] text-[#07151f] font-semibold border-0"
            >
              <a
                href={KAGGLE_COMPETITION_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>Open Kaggle Challenge</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e2822f]">
                ML Track Requirement
              </p>
              <h2 className="text-base font-semibold mt-0.5">Kaggle ID Verification</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Compulsory for the Team Leader. Optional for teammates — adding theirs is
                encouraged.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <Badge variant={checklist?.isComplete ? "success" : "warning"}>
                {checklist?.isComplete ? "Leader Verified" : "Leader ID Required"}
              </Badge>
              {isLeader && !isLocked && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (team.track) {
                      openKaggleModalForTrack(team.track);
                    }
                  }}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Edit All Handles
                </Button>
              )}
            </div>
          </div>

          {checklist?.leaderMissingKaggle && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Team Leader Kaggle ID Required</AlertTitle>
              <AlertDescription>
                {isLeader
                  ? "Save your Kaggle username below (or click Edit All Handles) to complete your ML track registration."
                  : "Your Team Leader must enter their Kaggle username to complete ML track setup."}
              </AlertDescription>
            </Alert>
          )}

          <form
            onSubmit={handleSaveMyKaggle}
            className="flex flex-col sm:flex-row sm:items-end gap-3 max-w-md"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="my-kaggle-id" className="text-xs text-muted-foreground">
                Your Kaggle ID ({participant.full_name}) {isLeader ? "*" : "(Optional)"}
              </Label>
              <Input
                id="my-kaggle-id"
                placeholder="e.g. priyansh_ml"
                maxLength={60}
                disabled={isLocked || savingKaggle}
                value={effectiveKaggle}
                onChange={(e) => setKaggleInput(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              size="sm"
              className="h-9 sm:w-auto w-full"
              disabled={isLocked || savingKaggle}
            >
              {savingKaggle ? "Saving..." : "Save Handle"}
            </Button>
          </form>

          <div className="border-t border-border/70 divide-y divide-border/70">
            {team.members.map((m) => {
              const name = m.registrations?.full_name || "Member";
              const handle = m.kaggle_username?.trim();
              const isMemberLeader = m.role === "leader";

              return (
                <div
                  key={m.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium truncate">{name}</span>
                    <span className="text-xs text-muted-foreground">
                      &bull; {isMemberLeader ? "Team Leader" : "Member"}
                    </span>
                  </div>

                  <div>
                    {handle ? (
                      <span className="font-mono text-xs text-emerald-400">@{handle}</span>
                    ) : isMemberLeader ? (
                      <span className="text-xs font-medium text-amber-400">
                        Required &bull; Not set
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Optional &bull; Not set</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Kaggle ID Pop-up Card when selecting a Kaggle-required track */}
      <Dialog
        open={Boolean(modalTrack)}
        onOpenChange={(open) => {
          if (!open && !savingModal) setModalTrack(null);
        }}
      >
        <DialogContent className="portal-dune sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Kaggle IDs for {modalTrack?.name}</DialogTitle>
            <DialogDescription>
              A Kaggle ID is <strong>compulsory for the Team Leader</strong> and{" "}
              <strong>optional for teammates</strong> (enter theirs if available).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmKaggleModal} className="space-y-4 pt-1">
            {modalError && (
              <Alert variant="destructive">
                <AlertDescription>{modalError}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="popup-leader-kaggle">
                Team Leader Kaggle ID ({leaderRow?.registrations?.full_name || participant.full_name}) *
              </Label>
              <Input
                id="popup-leader-kaggle"
                required
                placeholder="e.g. leader_kaggle_id"
                maxLength={60}
                value={leaderKaggleDraft}
                onChange={(e) => setLeaderKaggleDraft(e.target.value)}
                disabled={savingModal}
              />
              <p className="text-xs text-muted-foreground">
                Compulsory before confirming the ML track.
              </p>
            </div>

            {teammateRows.length > 0 ? (
              <div className="space-y-3 pt-2 border-t border-border">
                <p className="text-xs font-medium text-muted-foreground">
                  Other Teammates (Optional)
                </p>
                {teammateRows.map((m) => {
                  const name = m.registrations?.full_name || "Teammate";
                  return (
                    <div key={m.id} className="space-y-1">
                      <Label htmlFor={`teammate-kaggle-${m.registration_row_id}`} className="text-xs">
                        {name} (Optional)
                      </Label>
                      <Input
                        id={`teammate-kaggle-${m.registration_row_id}`}
                        placeholder="Optional Kaggle username"
                        maxLength={60}
                        value={teammateDrafts[m.registration_row_id] || ""}
                        onChange={(e) =>
                          setTeammateDrafts((prev) => ({
                            ...prev,
                            [m.registration_row_id]: e.target.value,
                          }))
                        }
                        disabled={savingModal}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground border-t border-border pt-3">
                Teammates who join later can optionally add their Kaggle ID from Tracks &amp; Kaggle.
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={savingModal}
                onClick={() => setModalTrack(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingModal}>
                {savingModal
                  ? "Saving Track..."
                  : `Confirm ${modalTrack?.slug.toUpperCase() || "Track"}`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Explicit Dev Track (SWE) Theme Selection & Track-Change Confirmation Dialog */}
      <Dialog
        open={Boolean(devModalTrack)}
        onOpenChange={(open) => {
          if (!open && !savingDevModal) setDevModalTrack(null);
        }}
      >
        <DialogContent className="portal-dune sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isMlTrackActive
                ? "Switch Track to SWE (Dev Track)"
                : savedDevTheme
                  ? "Change Dev Track Theme"
                  : "Select SWE (Dev Track) Theme"}
            </DialogTitle>
            <DialogDescription>
              Choose one semi-open theme for your squad. Confirming will{" "}
              {isMlTrackActive
                ? "switch your team from ML to SWE Track"
                : "save your official Dev Track theme"}
              .
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmDevModal} className="space-y-4 pt-1">
            {devModalError && (
              <Alert variant="destructive">
                <AlertDescription>{devModalError}</AlertDescription>
              </Alert>
            )}

            {isMlTrackActive && (
              <Alert>
                <AlertTriangle className="h-4 w-4 text-[#e2822f]" />
                <AlertTitle>Track Change Warning</AlertTitle>
                <AlertDescription>
                  Your team is currently on <strong>ML — Machine Learning</strong>. Saving
                  this will switch your official track to <strong>SWE</strong> and update your
                  Discord roles when you run <code>/sync</code>.
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2.5">
              {DEV_TRACK_THEMES.map((theme) => {
                const Icon = theme.icon;
                const isChosen = devThemeDraft === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    disabled={savingDevModal}
                    onClick={() =>
                      setDevThemeDraft(
                        theme.id as "healthcare" | "sustainability" | "fintech"
                      )
                    }
                    className={`w-full text-left rounded-lg border p-3.5 transition-all flex items-start gap-3 ${
                      isChosen
                        ? `${theme.accentBorder} ${theme.accentBg}`
                        : "border-border bg-card/50 hover:border-border/90"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${theme.accentIcon}`} />
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {theme.title}
                        </span>
                        {isChosen && (
                          <span className="text-[11px] font-mono text-emerald-400">
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {theme.summary}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={savingDevModal}
                onClick={() => setDevModalTrack(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingDevModal}>
                {savingDevModal ? "Saving..." : "Confirm Track & Theme"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
