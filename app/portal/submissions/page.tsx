"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  FolderGit2,
  Globe,
  Lock,
  Radio,
  Save,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { usePortal } from "@/app/components/portal/PortalProvider";
import {
  KAGGLE_COMPETITION_URL,
  SUBMISSION_THEME_LABELS,
  resolveSubmissionEligibility,
  submissionBlockedReason,
} from "@/app/lib/submission-eligibility";
import SubmissionHistory from "@/app/components/portal/SubmissionHistory";
import type {
  SubmissionLinkPingStatus,
  SubmissionPingResults,
} from "@/app/lib/team-schema";

function formatIstDateTime(iso?: string | null): string {
  if (!iso) return "-";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return `${parsed.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  })} IST`;
}

function PingStatusRow({
  label,
  ping,
}: {
  label: string;
  ping?: SubmissionLinkPingStatus;
}) {
  return (
    <div className="py-3 flex items-start justify-between gap-3 text-sm">
      <div className="min-w-0">
        <p className="font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground mt-0.5 break-words">
          {ping ? ping.message : "Run Ping & Verify Links or save submission to verify."}
        </p>
      </div>
      <div className="shrink-0 text-right">
        {ping ? (
          <div className="space-y-0.5">
            <Badge variant={ping.ok ? "success" : "destructive"} className="font-mono text-[10px]">
              {ping.ok ? `OK${ping.status ? ` ${ping.status}` : ""}` : `Fail${ping.status ? ` ${ping.status}` : ""}`}
            </Badge>
            <p className="font-mono text-[10px] text-muted-foreground">{ping.latencyMs}ms</p>
          </div>
        ) : (
          <Badge variant="outline" className="font-mono text-[10px]">
            Pending
          </Badge>
        )}
      </div>
    </div>
  );
}

export default function SubmissionsPage() {
  const { portalData, refreshAll } = usePortal();

  if (!portalData) return null;

  const team = portalData.team ?? null;
  const savedSub = team?.submission ?? null;
  const submissionKey = `${team?.id ?? "no-team"}:${savedSub?.updated_at ?? "empty"}`;

  return (
    <SubmissionsContent
      key={submissionKey}
      portalData={portalData}
      refreshAll={refreshAll}
    />
  );
}

function SubmissionsContent({
  portalData,
  refreshAll,
}: {
  portalData: NonNullable<ReturnType<typeof usePortal>["portalData"]>;
  refreshAll: () => Promise<void>;
}) {
  const team = portalData.team ?? null;
  const savedSub = team?.submission ?? null;
  const submissionWindow = portalData.submissionWindow;
  const flags = portalData.flags;

  const [projectTitle, setProjectTitle] = useState(savedSub?.project_title || "");
  const [tagline, setTagline] = useState(savedSub?.tagline || "");
  const [techStack, setTechStack] = useState(savedSub?.tech_stack || "");
  const [description, setDescription] = useState(savedSub?.description || "");
  const [githubUrl, setGithubUrl] = useState(savedSub?.github_url || "");
  const [youtubeUrl, setYoutubeUrl] = useState(savedSub?.youtube_url || "");
  const [liveDemoUrl, setLiveDemoUrl] = useState(savedSub?.live_demo_url || "");
  const [pingResults, setPingResults] = useState<SubmissionPingResults | null>(
    savedSub?.ping_results || null
  );

  const [pinging, setPinging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [overwriteConfirmOpen, setOverwriteConfirmOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isWindowOpen = Boolean(submissionWindow?.open);
  const isSubmissionLocked = Boolean(submissionWindow?.locked);
  const isReadOnly = isSubmissionLocked || !isWindowOpen;
  const teamCreationOpen = flags?.teamCreationOpen ?? true;
  const teamJoiningOpen = flags?.teamJoiningOpen ?? true;
  const eligibility = resolveSubmissionEligibility({
    trackSlug: team?.track?.slug,
    requiresKaggle: team?.track?.requires_kaggle,
    trackPreference: team?.track_preference,
    devTheme: team?.dev_theme,
  });
  const isMlTeam = eligibility.kind === "ml";
  const blockedReason = submissionBlockedReason(eligibility);
  const prereqBlocked = blockedReason !== null;
  const leaderMissingKaggle = Boolean(team?.checklist?.leaderMissingKaggle);
  const trackLabel =
    eligibility.kind === "swe"
      ? `Software Engineering: ${SUBMISSION_THEME_LABELS[eligibility.theme]}`
      : eligibility.kind === "ml"
        ? "Machine Learning (Kaggle)"
        : eligibility.kind === "swe-no-theme"
          ? "Software Engineering, theme not chosen"
          : "Not selected yet";

  const handlePingLinks = async () => {
    setFormError(null);
    if (!githubUrl.trim() || !youtubeUrl.trim()) {
      setFormError("Enter both your GitHub repo URL and YouTube demo URL before pinging.");
      return;
    }

    setPinging(true);
    try {
      const res = await fetch("/api/submissions/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          githubUrl: githubUrl.trim(),
          youtubeUrl: youtubeUrl.trim(),
          liveDemoUrl: liveDemoUrl.trim() || "",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not verify links.");
      }

      setPingResults(json.pingResults);
      const ghOk = json.pingResults?.github?.ok;
      const ytOk = json.pingResults?.youtube?.ok;
      if (ghOk && ytOk) {
        toast.success("All required links responded cleanly.");
      } else {
        toast.warning("Link check finished. Review any warnings on the right.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to ping submission links.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setPinging(false);
    }
  };

  const handleSaveSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!isWindowOpen || isSubmissionLocked) return;
    if (savedSub) {
      setOverwriteConfirmOpen(true);
      return;
    }

    await persistSubmission();
  };

  const persistSubmission = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/submissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectTitle: projectTitle.trim(),
          tagline: tagline.trim() || "",
          techStack: techStack.trim(),
          description: description.trim(),
          githubUrl: githubUrl.trim(),
          youtubeUrl: youtubeUrl.trim(),
          liveDemoUrl: liveDemoUrl.trim() || "",
          expectedUpdatedAt: savedSub?.updated_at ?? null,
        }),
      });
      const json = await res.json();
      if (json.pingResults) {
        setPingResults(json.pingResults);
      }
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not save project submission.");
      }

      setOverwriteConfirmOpen(false);
      toast.success(savedSub ? "Project submission updated." : "Project submitted successfully.");
      await refreshAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Submission failed.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = isMlTeam
    ? { label: "Submit on Kaggle", variant: "secondary" as const }
    : isSubmissionLocked
    ? { label: "Locked", variant: "destructive" as const }
    : isWindowOpen
      ? { label: savedSub ? "Submitted & Open" : "Window Open", variant: "success" as const }
      : submissionWindow?.mode === "scheduled_upcoming"
        ? { label: "Scheduled", variant: "warning" as const }
        : { label: "Window Closed", variant: "secondary" as const };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#e2822f]">
            Project Deliverables
          </p>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mt-1">
            Project Submission Window
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-[65ch]">
            Software Engineering teams submit their public GitHub repository, YouTube demo and project
            overview here. ML challenge teams submit on Kaggle.
          </p>
        </div>

        <Badge variant={statusBadge.variant} className="font-mono text-xs px-3 py-1 self-start sm:self-end shrink-0">
          {statusBadge.label}
        </Badge>
      </div>

      {/* Team Required State */}
      {!team ? (
        <section className="space-y-4 py-2 max-w-xl">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Team Required for Submission</AlertTitle>
            <AlertDescription>
              Join or form a team (solo participants create a 1-member team) before submitting a
              project.
            </AlertDescription>
          </Alert>
          <div className="flex flex-wrap gap-3">
            {teamCreationOpen && !portalData.timeline.teamFormationLocked && (
              <Button asChild size="sm">
                <Link href="/portal/create">Create a Team</Link>
              </Button>
            )}
            {teamJoiningOpen && !portalData.timeline.teamFormationLocked && (
              <Button asChild size="sm" variant="outline">
                <Link href="/portal/join">Browse Open Teams</Link>
              </Button>
            )}
          </div>
        </section>
      ) : isMlTeam ? (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-base font-semibold">Your project goes on Kaggle</h2>
            <p className="text-sm text-muted-foreground max-w-[60ch]">
              {team.name} is on the Machine Learning challenge. ML projects are scored on the Kaggle
              competition, so there is nothing to submit on this portal. Make sure your team&apos;s
              Kaggle entries are made from the IDs saved on the Tracks page.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="sm">
                <a href={KAGGLE_COMPETITION_URL} target="_blank" rel="noopener noreferrer">
                  Open the Kaggle competition <ExternalLink className="h-3 w-3" />
                </a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/portal/tracks">Kaggle IDs on Tracks</Link>
              </Button>
            </div>
          </div>
          <aside className="lg:col-span-5 lg:border-l lg:border-border lg:pl-8 space-y-4">
            <h2 className="text-base font-semibold">Team status</h2>
            <dl className="border-y border-border divide-y divide-border text-sm">
              <div className="py-3 flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Track</dt>
                <dd className="font-medium">{trackLabel}</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Leader Kaggle ID</dt>
                <dd className={leaderMissingKaggle ? "font-medium text-destructive" : "font-medium text-emerald-400"}>
                  {leaderMissingKaggle ? "Missing" : "Saved"}
                </dd>
              </div>
            </dl>
          </aside>
        </section>
      ) : (
        <>
          {/* Closed / Upcoming / Locked Banner */}
          {!isWindowOpen && (
            <Alert variant={isSubmissionLocked ? "destructive" : "default"}>
              {isSubmissionLocked ? (
                <Lock className="h-4 w-4" />
              ) : (
                <Clock className="h-4 w-4 text-[#e2822f]" />
              )}
              <AlertTitle>
                {isSubmissionLocked
                  ? "Project Submissions Are Locked"
                  : submissionWindow?.mode === "scheduled_upcoming"
                    ? "Scheduled Submission Window"
                    : "Submission Window Not Open Yet"}
              </AlertTitle>
              <AlertDescription className="space-y-1.5">
                <p>{submissionWindow?.reason}</p>
                {submissionWindow?.scheduleEnabled && (
                  <p className="font-mono text-xs text-muted-foreground">
                    Window: {formatIstDateTime(submissionWindow.startAt)} &rarr;{" "}
                    {formatIstDateTime(submissionWindow.endAt)}
                  </p>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* SWE theme (or track) still missing: show it now so teams fix it before the window opens */}
          {prereqBlocked && (
            <Alert variant={isWindowOpen ? "destructive" : "default"}>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Choose your SWE track and theme first</AlertTitle>
              <AlertDescription className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>{blockedReason}</span>
                <Button asChild size="sm" variant="outline" className="shrink-0">
                  <Link href="/portal/tracks">Go to Tracks</Link>
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {/* Closed & Nothing Submitted Preview */}
          {!isWindowOpen && !savedSub ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <section className="lg:col-span-7 space-y-4">
                <h2 className="text-base font-semibold">What you&apos;ll submit</h2>
                <p className="text-sm text-muted-foreground">
                  Any member of {team.name} can submit once the window opens. Get these ready now:
                </p>
                <ol className="border-y border-border divide-y divide-border text-sm">
                  <li className="py-3.5 flex items-start gap-3">
                    <FileText className="h-4 w-4 text-[#e2822f] mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-medium">Project title, tech stack &amp; description</p>
                      <p className="text-xs text-muted-foreground">
                        Title up to 100 characters, an optional one-line tagline, and a description of
                        30 to 3000 characters.
                      </p>
                    </div>
                  </li>
                  <li className="py-3.5 flex items-start gap-3">
                    <FolderGit2 className="h-4 w-4 text-[#e2822f] mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-medium">Public GitHub Repository / Folder URL</p>
                      <p className="text-xs text-muted-foreground">
                        Ensure your repository is set to Public so automated verification returns HTTP 200.
                      </p>
                    </div>
                  </li>
                  <li className="py-3.5 flex items-start gap-3">
                    <Video className="h-4 w-4 text-[#e2822f] mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-medium">YouTube Demo Video Link</p>
                      <p className="text-xs text-muted-foreground">
                        Public or Unlisted walkthrough demonstrating your working build.
                      </p>
                    </div>
                  </li>
                  <li className="py-3.5 flex items-start gap-3">
                    <Activity className="h-4 w-4 text-[#e2822f] mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-medium">Link Ping Check</p>
                      <p className="text-xs text-muted-foreground">
                        Real-time ping confirms judges can reach every link without 404 or private-access errors.
                      </p>
                    </div>
                  </li>
                </ol>
              </section>

              <aside className="lg:col-span-5 lg:border-l lg:border-border lg:pl-8 space-y-4">
                <h2 className="text-base font-semibold">Current Team Status</h2>
                <dl className="border-y border-border divide-y divide-border text-sm">
                  <div className="py-3 flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Team</dt>
                    <dd className="font-medium">
                      {team.name} <span className="font-mono text-xs text-muted-foreground">({team.team_code})</span>
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Track</dt>
                    <dd className="font-medium">
                      {trackLabel}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Window Status</dt>
                    <dd className="font-mono text-xs">{statusBadge.label}</dd>
                  </div>
                </dl>
              </aside>
            </div>
          ) : (
            /* Open Submission Workspace OR Locked Read-Only Receipt */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <section className="lg:col-span-7 space-y-5">
                <form onSubmit={handleSaveSubmission} className="space-y-5">
                  {formError && (
                    <Alert variant="destructive">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>{formError}</AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="sub-title">Project Title *</Label>
                    <Input
                      id="sub-title"
                      required
                      minLength={3}
                      maxLength={100}
                      placeholder="e.g. Arrakis Telemetry Router"
                      disabled={isReadOnly || prereqBlocked || saving}
                      value={projectTitle}
                      onChange={(e) => setProjectTitle(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="sub-tagline">One-line Tagline</Label>
                      <Input
                        id="sub-tagline"
                        maxLength={140}
                        placeholder="Real-time disaster mesh routing"
                        disabled={isReadOnly || prereqBlocked || saving}
                        value={tagline}
                        onChange={(e) => setTagline(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sub-stack">Tech Stack *</Label>
                      <Input
                        id="sub-stack"
                        required
                        minLength={2}
                        maxLength={250}
                        placeholder="Next.js, PyTorch, Supabase, Redis"
                        disabled={isReadOnly || prereqBlocked || saving}
                        value={techStack}
                        onChange={(e) => setTechStack(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="sub-desc">Project Description *</Label>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {description.length}/3000
                      </span>
                    </div>
                    <Textarea
                      id="sub-desc"
                      required
                      minLength={30}
                      maxLength={3000}
                      rows={5}
                      placeholder="Explain the problem statement, architecture, key features implemented during HackIEEE, and how judges can test it..."
                      disabled={isReadOnly || prereqBlocked || saving}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>

                  <div className="space-y-4 border-t border-border pt-5">
                    <div className="space-y-1.5">
                      <Label htmlFor="sub-github" className="flex items-center gap-1.5">
                        <FolderGit2 className="h-3.5 w-3.5 text-[#e2822f]" />
                        Public GitHub Repository / Folder URL *
                      </Label>
                      <Input
                        id="sub-github"
                        type="url"
                        required
                        placeholder="https://github.com/your-org/your-public-repo"
                        disabled={isReadOnly || prereqBlocked || saving}
                        value={githubUrl}
                        onChange={(e) => setGithubUrl(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">
                        Must be a public repository or subfolder link (`/tree/main/...`).
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sub-youtube" className="flex items-center gap-1.5">
                        <Video className="h-3.5 w-3.5 text-[#e2822f]" />
                        YouTube Demo Video URL *
                      </Label>
                      <Input
                        id="sub-youtube"
                        type="url"
                        required
                        placeholder="https://www.youtube.com/watch?v=..."
                        disabled={isReadOnly || prereqBlocked || saving}
                        value={youtubeUrl}
                        onChange={(e) => setYoutubeUrl(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">
                        Use a Public or Unlisted YouTube demo link (`youtube.com` or `youtu.be`).
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sub-live" className="flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-[#e2822f]" />
                        Live Deployment / Prototype URL (Optional)
                      </Label>
                      <Input
                        id="sub-live"
                        type="url"
                        placeholder="https://your-project.vercel.app"
                        disabled={isReadOnly || prereqBlocked || saving}
                        value={liveDemoUrl}
                        onChange={(e) => setLiveDemoUrl(e.target.value)}
                      />
                    </div>

                  </div>

                  {!isReadOnly && (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={pinging || saving || prereqBlocked}
                        onClick={handlePingLinks}
                      >
                        <Radio className="h-4 w-4" />
                        {pinging ? "Pinging Links..." : "Ping & Verify Links"}
                      </Button>
                      <Button type="submit" disabled={saving || pinging || prereqBlocked}>
                        <Save className="h-4 w-4" />
                        {saving
                          ? "Saving Submission..."
                          : savedSub
                            ? "Update Submission"
                            : "Submit Project"}
                      </Button>
                    </div>
                  )}
                </form>
              </section>

              {/* Right Column: Live Ping Telemetry + Submission Receipt */}
              <aside className="lg:col-span-5 lg:border-l lg:border-border lg:pl-8 space-y-8">
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold">Live Link Ping Checks</h2>
                    {savedSub?.last_verified_at && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        Checked
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Server verification confirms your GitHub repository is public and your YouTube
                    demo link resolves cleanly.
                  </p>

                  <div className="border-y border-border divide-y divide-border">
                    <PingStatusRow label="GitHub Repository" ping={pingResults?.github} />
                    <PingStatusRow label="YouTube Demo" ping={pingResults?.youtube} />
                    {(liveDemoUrl.trim() || pingResults?.liveDemo) && (
                      <PingStatusRow label="Live Deployment" ping={pingResults?.liveDemo} />
                    )}
                  </div>
                </section>

                <section className="space-y-3">
                  <h2 className="text-base font-semibold">Submission Receipt</h2>
                  {savedSub ? (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 text-xs text-emerald-400">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>Recorded for {team.name}</span>
                      </div>

                      <dl className="border-y border-border divide-y divide-border text-xs">
                        <div className="py-2.5 flex items-center justify-between gap-2">
                          <dt className="text-muted-foreground">Track</dt>
                          <dd className="font-medium">
                            {trackLabel}
                          </dd>
                        </div>
                        <div className="py-2.5 flex items-center justify-between gap-2">
                          <dt className="text-muted-foreground">Last Updated</dt>
                          <dd className="font-mono text-right">{formatIstDateTime(savedSub.updated_at)}</dd>
                        </div>
                        <div className="py-2.5 flex items-center justify-between gap-2">
                          <dt className="text-muted-foreground">Updated By</dt>
                          <dd className="font-medium">{savedSub.submitted_by_name || "Teammate"}</dd>
                        </div>
                      </dl>

                      <SubmissionHistory version={savedSub.updated_at} />

                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline">
                          <a href={savedSub.github_url} target="_blank" rel="noopener noreferrer">
                            GitHub <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <a href={savedSub.youtube_url} target="_blank" rel="noopener noreferrer">
                            YouTube <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                        {savedSub.live_demo_url && (
                          <Button asChild size="sm" variant="outline">
                            <a href={savedSub.live_demo_url} target="_blank" rel="noopener noreferrer">
                              Live App <ExternalLink className="h-3 w-3" />
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground border-t border-border pt-4">
                      No project submitted yet for {team.name}. Complete the form and click Submit
                      Project while the window is open.
                    </p>
                  )}
                </section>
              </aside>
            </div>
          )}
        </>
      )}
      <AlertDialog open={overwriteConfirmOpen} onOpenChange={setOverwriteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Update the existing submission?</AlertDialogTitle>
            <AlertDialogDescription>
              Saving replaces the current project details for {team?.name}. The new values become the team’s submission receipt, and the change is recorded in the team’s history under your name.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Review changes</AlertDialogCancel>
            <AlertDialogAction disabled={saving} onClick={(event) => { event.preventDefault(); void persistSubmission(); }}>
              {saving ? "Saving..." : "Replace submission"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
