"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderGit2,
  Globe,
  History,
  Lock,
  Radio,
  Save,
  Sparkles,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { usePortal } from "@/app/components/portal/PortalProvider";
import type {
  ProjectSubmissionLogRecord,
  SubmissionLinkPingStatus,
  SubmissionPingResults,
} from "@/app/lib/team-schema";

function formatIstDateTime(iso?: string | null): string {
  if (!iso) return "—";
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
  const [demoUrl, setDemoUrl] = useState(savedSub?.demo_url || savedSub?.youtube_url || "");
  const [liveDemoUrl, setLiveDemoUrl] = useState(savedSub?.live_demo_url || "");
  const [kaggleSubmissionUrl, setKaggleSubmissionUrl] = useState(
    savedSub?.kaggle_submission_url || ""
  );
  const [usedKiro, setUsedKiro] = useState(Boolean(savedSub?.used_kiro));
  const [kiroUsageVideoUrl, setKiroUsageVideoUrl] = useState(
    savedSub?.kiro_usage_video_url || ""
  );
  const [kiroUsageWhere, setKiroUsageWhere] = useState(savedSub?.kiro_usage_where || "");
  const [pingResults, setPingResults] = useState<SubmissionPingResults | null>(
    savedSub?.ping_results || null
  );
  const [editLogs, setEditLogs] = useState<ProjectSubmissionLogRecord[]>([]);

  const [pinging, setPinging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchSubmissionLogs = useCallback(async () => {
    if (!team) return;
    try {
      const res = await fetch("/api/submissions", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.logs)) {
        setEditLogs(json.logs);
      }
    } catch {
      // Ignore non-blocking log fetch error
    }
  }, [team]);

  useEffect(() => {
    if (!team) return;
    let active = true;
    fetch("/api/submissions", { cache: "no-store" })
      .then((res) =>
        res
          .json()
          .then((json) => ({ ok: res.ok, json }))
          .catch(() => ({ ok: false, json: null }))
      )
      .then(({ ok, json }) => {
        if (active && ok && json?.success && Array.isArray(json.logs)) {
          setEditLogs(json.logs);
        }
      })
      .catch(() => {
        // Ignore non-blocking log fetch error
      });

    return () => {
      active = false;
    };
  }, [team]);

  const isWindowOpen = Boolean(submissionWindow?.open);
  const isSubmissionLocked = Boolean(submissionWindow?.locked);
  const isReadOnly = isSubmissionLocked || !isWindowOpen;
  const teamCreationOpen = flags?.teamCreationOpen ?? true;
  const teamJoiningOpen = flags?.teamJoiningOpen ?? true;
  const trackSelectionOpen = flags?.trackSelectionOpen ?? true;
  const showTracksRoute = trackSelectionOpen || portalData.timeline.teamFormationLocked;
  const isMlTrack = Boolean(team?.checklist?.requiresKaggle);
  const hasTrack = Boolean(team?.checklist?.hasTrack);
  const leaderMissingKaggle = Boolean(team?.checklist?.leaderMissingKaggle);
  const prereqBlocked = trackSelectionOpen && (!hasTrack || leaderMissingKaggle);

  const handlePingLinks = async () => {
    setFormError(null);
    if (!githubUrl.trim() || !demoUrl.trim()) {
      setFormError("Enter both your GitHub repo URL and Demo (PPT/Video) URL before pinging.");
      return;
    }
    if (usedKiro && !kiroUsageVideoUrl.trim()) {
      setFormError("Enter your Kiro usage video URL before pinging.");
      return;
    }

    setPinging(true);
    try {
      const res = await fetch("/api/submissions/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          githubUrl: githubUrl.trim(),
          demoUrl: demoUrl.trim(),
          liveDemoUrl: liveDemoUrl.trim() || "",
          usedKiro,
          kiroUsageVideoUrl: usedKiro ? kiroUsageVideoUrl.trim() || "" : "",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not verify links.");
      }

      setPingResults(json.pingResults);
      const ghOk = json.pingResults?.github?.ok;
      const demoOk = json.pingResults?.demo?.ok;
      const kiroOk = !usedKiro || json.pingResults?.kiroVideo?.ok;
      if (ghOk && demoOk && kiroOk) {
        toast.success("All required links responded cleanly.");
      } else {
        toast.warning("Link check finished — review any warnings on the right.");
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
          demoUrl: demoUrl.trim(),
          liveDemoUrl: liveDemoUrl.trim() || "",
          kaggleSubmissionUrl: isMlTrack ? kaggleSubmissionUrl.trim() || "" : "",
          usedKiro,
          kiroUsageVideoUrl: usedKiro ? kiroUsageVideoUrl.trim() : "",
          kiroUsageWhere: usedKiro ? kiroUsageWhere.trim() : "",
        }),
      });
      const json = await res.json();
      if (json.pingResults) {
        setPingResults(json.pingResults);
      }
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not save project submission.");
      }

      toast.success(savedSub ? "Project submission updated." : "Project submitted successfully.");
      await Promise.all([refreshAll(), fetchSubmissionLogs()]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Submission failed.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = isSubmissionLocked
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
            Submit your public GitHub repository, demo link (PPT or video), project overview,
            technologies used, and Kiro usage details if applicable.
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

          {/* Prerequisites check when window IS open */}
          {isWindowOpen && prereqBlocked && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Complete Track Requirements First</AlertTitle>
              <AlertDescription className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>
                  {!hasTrack
                    ? "Select either ML or SWE for your team on the Tracks page before submitting."
                    : "Your Team Leader must save a Kaggle ID on the Tracks page for the ML track."}
                </span>
                {showTracksRoute && (
                  <Button asChild size="sm" variant="outline" className="shrink-0">
                    <Link href="/portal/tracks">Go to Tracks</Link>
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* Closed & Nothing Submitted Preview */}
          {!isWindowOpen && !savedSub ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <section className="lg:col-span-7 space-y-4">
                <h2 className="text-base font-semibold">Prepare Your Deliverables</h2>
                <p className="text-sm text-muted-foreground">
                  Submit and verify your hackathon project deliverables here:
                </p>
                <div className="border-y border-border divide-y divide-border text-sm">
                  <div className="py-3.5 flex items-start gap-3">
                    <FolderGit2 className="h-4 w-4 text-[#e2822f] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium">Public GitHub Repository / Folder URL</p>
                      <p className="text-xs text-muted-foreground">
                        Ensure your repository is set to Public so automated verification returns HTTP 200.
                      </p>
                    </div>
                  </div>
                  <div className="py-3.5 flex items-start gap-3">
                    <Video className="h-4 w-4 text-[#e2822f] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium">Demo / Presentation Link</p>
                      <p className="text-xs text-muted-foreground">
                        Public presentation (Google Slides, Canva, PPT/PDF) or demo video (YouTube, Loom, Vimeo).
                      </p>
                    </div>
                  </div>
                  <div className="py-3.5 flex items-start gap-3">
                    <Activity className="h-4 w-4 text-[#e2822f] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium">Project Summary, Tech Stack &amp; Link Ping Check</p>
                      <p className="text-xs text-muted-foreground">
                        Real-time ping confirms judges can reach every link without 404 or private-access errors.
                      </p>
                    </div>
                  </div>
                </div>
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
                      {team.track?.name || team.track_preference || "Not selected yet"}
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
                      <Label htmlFor="sub-demo" className="flex items-center gap-1.5">
                        <Video className="h-3.5 w-3.5 text-[#e2822f]" />
                        Demo / Presentation URL *
                      </Label>
                      <Input
                        id="sub-demo"
                        type="url"
                        required
                        placeholder="https://www.youtube.com/watch?v=... or Google Slides / Loom / Drive link"
                        disabled={isReadOnly || prereqBlocked || saving}
                        value={demoUrl}
                        onChange={(e) => setDemoUrl(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">
                        Public presentation (Google Slides, Canva, Pitch, Drive PPT/PDF) or demo video (YouTube, Loom, Vimeo).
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

                    {isMlTrack && (
                      <div className="space-y-1.5">
                        <Label htmlFor="sub-kaggle">
                          Kaggle Notebook / Submission URL (Optional — ML Track)
                        </Label>
                        <Input
                          id="sub-kaggle"
                          type="url"
                          placeholder="https://www.kaggle.com/code/username/notebook"
                          disabled={isReadOnly || prereqBlocked || saving}
                          value={kaggleSubmissionUrl}
                          onChange={(e) => setKaggleSubmissionUrl(e.target.value)}
                        />
                      </div>
                    )}

                    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <Label htmlFor="sub-used-kiro" className="flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5 text-[#e2822f]" />
                            Did your team use Kiro?
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            If yes, provide a Kiro usage video and describe where Kiro was used.
                          </p>
                        </div>
                        <Switch
                          id="sub-used-kiro"
                          checked={usedKiro}
                          disabled={isReadOnly || prereqBlocked || saving}
                          onCheckedChange={setUsedKiro}
                        />
                      </div>

                      {usedKiro && (
                        <div className="space-y-4 border-t border-border pt-4">
                          <div className="space-y-1.5">
                            <Label htmlFor="sub-kiro-video">
                              Kiro Usage Video URL *
                            </Label>
                            <Input
                              id="sub-kiro-video"
                              type="url"
                              required={usedKiro}
                              placeholder="https://www.youtube.com/watch?v=... or Loom / Drive video link"
                              disabled={isReadOnly || prereqBlocked || saving}
                              value={kiroUsageVideoUrl}
                              onChange={(e) => setKiroUsageVideoUrl(e.target.value)}
                            />
                            <p className="text-xs text-muted-foreground">
                              Public or unlisted video demonstrating your Kiro workflow.
                            </p>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <Label htmlFor="sub-kiro-where">
                                Where &amp; How Was Kiro Used? *
                              </Label>
                              <span className="font-mono text-[11px] text-muted-foreground">
                                {kiroUsageWhere.length}/2000
                              </span>
                            </div>
                            <Textarea
                              id="sub-kiro-where"
                              required={usedKiro}
                              minLength={10}
                              maxLength={2000}
                              rows={3}
                              placeholder="Describe which parts of the project used Kiro (e.g., specs, hooks, architecture, code generation, debugging)..."
                              disabled={isReadOnly || prereqBlocked || saving}
                              value={kiroUsageWhere}
                              onChange={(e) => setKiroUsageWhere(e.target.value)}
                            />
                          </div>
                        </div>
                      )}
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
                    Server verification confirms your GitHub repository is public and your demo
                    link resolves cleanly.
                  </p>

                  <div className="border-y border-border divide-y divide-border">
                    <PingStatusRow label="GitHub Repository" ping={pingResults?.github} />
                    <PingStatusRow label="Demo / Presentation" ping={pingResults?.demo ?? pingResults?.youtube} />
                    {(liveDemoUrl.trim() || pingResults?.liveDemo) && (
                      <PingStatusRow label="Live Deployment" ping={pingResults?.liveDemo} />
                    )}
                    {(usedKiro || pingResults?.kiroVideo) && (
                      <PingStatusRow label="Kiro Usage Video" ping={pingResults?.kiroVideo} />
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
                            {team.track?.name || team.track_preference || savedSub.track_slug?.toUpperCase()}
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
                        {savedSub.used_kiro && (
                          <div className="py-2.5 space-y-1">
                            <dt className="text-muted-foreground">Kiro Usage</dt>
                            <dd className="text-foreground break-words leading-relaxed">
                              {savedSub.kiro_usage_where || "Used Kiro during development"}
                            </dd>
                          </div>
                        )}
                      </dl>

                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline">
                          <a href={savedSub.github_url} target="_blank" rel="noopener noreferrer">
                            GitHub <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <a
                            href={savedSub.demo_url || savedSub.youtube_url || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Demo / Slides <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                        {savedSub.live_demo_url && (
                          <Button asChild size="sm" variant="outline">
                            <a href={savedSub.live_demo_url} target="_blank" rel="noopener noreferrer">
                              Live App <ExternalLink className="h-3 w-3" />
                            </a>
                          </Button>
                        )}
                        {savedSub.used_kiro && savedSub.kiro_usage_video_url && (
                          <Button asChild size="sm" variant="outline">
                            <a href={savedSub.kiro_usage_video_url} target="_blank" rel="noopener noreferrer">
                              Kiro Video <ExternalLink className="h-3 w-3" />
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

                {editLogs.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <History className="h-4 w-4 text-[#e2822f]" />
                      <h2 className="text-base font-semibold">Edit History</h2>
                    </div>
                    <div className="border-y border-border divide-y divide-border text-xs">
                      {editLogs.map((log) => {
                        const changedKeys = log.previous_values
                          ? Object.keys(log.new_values).filter(
                              (k) =>
                                JSON.stringify(log.new_values[k]) !==
                                JSON.stringify(log.previous_values?.[k])
                            )
                          : [];

                        return (
                          <div key={log.id} className="py-2.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-foreground capitalize">
                                {log.action} by {log.actor_name || "Teammate"}
                              </span>
                              <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                                {formatIstDateTime(log.created_at)}
                              </span>
                            </div>
                            {changedKeys.length > 0 && (
                              <p className="font-mono text-[10px] text-muted-foreground break-words">
                                Fields: {changedKeys.join(", ")}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </aside>
            </div>
          )}
        </>
      )}
    </div>
  );
}
