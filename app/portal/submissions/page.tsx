"use client";

import React, { useState } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  FileText,
  FolderGit2,
  Globe,
  Lock,
  Plus,
  Radio,
  Search,
  Trophy,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { SHOW_ML_LEADERBOARD } from "@/app/lib/leaderboard-view";
import {
  KAGGLE_COMPETITION_URL,
  SUBMISSION_THEME_LABELS,
  resolveSubmissionEligibility,
  submissionBlockedReason,
} from "@/app/lib/submission-eligibility";
import SubmissionHistory from "@/app/components/portal/SubmissionHistory";
import { FIELD_CLASS, TEXTAREA_CLASS } from "@/app/components/portal/form-styles";
import { cn } from "@/lib/utils";
import type {
  SubmissionLinkPingStatus,
  SubmissionPingResults,
} from "@/app/lib/team-schema";

type Tone = "open" | "pending" | "locked" | "neutral";

const TONE_DOT: Record<Tone, string> = {
  open: "bg-[#8fcf9a]",
  pending: "bg-[#e2822f]",
  locked: "bg-[#f4a58c]",
  neutral: "bg-[#8f7f66]",
};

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

function formatIstDay(iso?: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

function StatusPill({ tone, label }: { tone: Tone; label: string }) {
  return (
    <span className="inline-flex h-8 items-center gap-2 rounded-full border border-[#3d301f] bg-[#120d09] px-3 text-xs font-medium text-[#e9d9bd]">
      <span className={cn("h-1.5 w-1.5 rounded-full", TONE_DOT[tone])} aria-hidden="true" />
      {label}
    </span>
  );
}

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rounded-2xl border border-border bg-card", className)}>{children}</div>;
}

function CardHeader({ title, description, aside }: { title: string; description?: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && <p className="mt-1 text-[13px] leading-relaxed text-[#8f7f66]">{description}</p>}
      </div>
      {aside}
    </div>
  );
}

/** Inline banner for window state and blockers. */
function Notice({
  tone,
  icon: Icon,
  title,
  children,
  action,
}: {
  tone: "info" | "warning" | "danger";
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const iconTile =
    tone === "danger"
      ? "border-[#f4a58c]/30 bg-[#f4a58c]/10 text-[#f4a58c]"
      : tone === "warning"
        ? "border-[#e2822f]/35 bg-[#e2822f]/10 text-[#e2822f]"
        : "border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]";
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:p-5"
    >
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border", iconTile)}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <div className="mt-0.5 text-[13px] leading-relaxed text-[#bfa988]">{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

type StepState = "done" | "current" | "upcoming";

function ProgressTracker({ steps }: { steps: { label: string; caption: string; state: StepState }[] }) {
  return (
    <Card className="p-5 sm:p-6">
      <ol className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
        {steps.map((step, i) => (
          <li key={step.label} className="min-w-0">
            <div
              className={cn(
                "h-1 rounded-full",
                step.state === "done" ? "bg-[#f8cf96]" : step.state === "current" ? "bg-[#e2822f]" : "bg-[#2c2217]"
              )}
              aria-hidden="true"
            />
            <div className="mt-3 flex items-center gap-2.5">
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px]",
                  step.state === "done" && "bg-[#f8cf96] text-[#1e140a]",
                  step.state === "current" && "border border-[#e2822f] text-[#e2822f]",
                  step.state === "upcoming" && "border border-[#3d301f] text-[#8f7f66]"
                )}
                aria-hidden="true"
              >
                {step.state === "done" ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : i + 1}
              </span>
              <div className="min-w-0">
                <p className={cn("truncate text-sm font-medium", step.state === "upcoming" ? "text-[#8f7f66]" : "text-foreground")}>
                  {step.label}
                </p>
                <p className="truncate text-xs text-[#8f7f66]">{step.caption}</p>
              </div>
            </div>
            <span className="sr-only">
              {step.state === "done" ? "Done" : step.state === "current" ? "In progress" : "Not started"}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

const DELIVERABLES = [
  {
    icon: FileText,
    title: "Title, tech stack and description",
    text: "Title up to 100 characters, an optional one-line tagline, and a description of 30 to 3000 characters.",
  },
  {
    icon: FolderGit2,
    title: "Public GitHub repository",
    text: "Keep the repository public so the automated check can open it.",
  },
  {
    icon: Video,
    title: "YouTube demo video",
    text: "A public or unlisted walkthrough of your working build.",
  },
  {
    icon: Radio,
    title: "Link check",
    text: "The portal pings every link to confirm judges can open it.",
  },
];

function DeliverablesCard({ teamName }: { teamName?: string }) {
  return (
    <Card>
      <CardHeader
        title="What you'll submit"
        description={
          teamName
            ? `Any member of ${teamName} can submit once the window opens. Get these ready now.`
            : "Software Engineering teams submit these on the portal. Get them ready while you build."
        }
      />
      <ul className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
        {DELIVERABLES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3 rounded-xl border border-[#2c2217] bg-[#130d09] p-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#f8cf96]/25 bg-[#f8cf96]/10 text-[#f8cf96]">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">{title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#8f7f66]">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function KeyValueList({ rows }: { rows: { label: string; value: React.ReactNode; mono?: boolean }[] }) {
  return (
    <dl className="space-y-2.5 text-sm">
      {rows.map((row) => (
        <div key={row.label} className="flex items-start justify-between gap-4">
          <dt className="shrink-0 text-[#8f7f66]">{row.label}</dt>
          <dd className={cn("min-w-0 text-right text-foreground", row.mono && "font-mono text-xs leading-5")}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PingStatusRow({ label, ping }: { label: string; ping?: SubmissionLinkPingStatus }) {
  const tone: Tone = !ping ? "neutral" : ping.ok ? "open" : "locked";
  return (
    <li className="flex items-start gap-3 py-3">
      <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", TONE_DOT[tone])} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-foreground">{label}</p>
          <span className="shrink-0 font-mono text-[11px] text-[#8f7f66]">
            {ping ? `${ping.ok ? "OK" : "Failed"}${ping.status ? ` ${ping.status}` : ""} · ${ping.latencyMs}ms` : "Not checked"}
          </span>
        </div>
        <p className="mt-0.5 break-words text-xs text-[#8f7f66]">
          {ping ? ping.message : "Run the link check, or save, to verify this link."}
        </p>
      </div>
    </li>
  );
}

function Field({
  htmlFor,
  label,
  optional,
  hint,
  counter,
  className,
  children,
}: {
  htmlFor: string;
  label: string;
  optional?: boolean;
  hint?: string;
  counter?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={htmlFor} className="text-[13px] font-medium text-[#d9c7a8]">
          {label}
          {optional && <span className="ml-1.5 font-normal text-[#8f7f66]">Optional</span>}
        </Label>
        {counter && <span className="font-mono text-[11px] text-[#8f7f66]">{counter}</span>}
      </div>
      {children}
      {hint && <p className="text-xs text-[#8f7f66]">{hint}</p>}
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
  // ML teams submit on Kaggle and follow their rank instead.
  if (SHOW_ML_LEADERBOARD && isMlTeam) redirect("/portal/leaderboard");
  const blockedReason = submissionBlockedReason(eligibility);
  const prereqBlocked = blockedReason !== null;
  const leaderKaggle = team?.checklist?.leaderMissingKaggle
    ? { label: "Missing", ok: false }
    : team?.checklist?.leaderKaggleUnverified
      ? { label: "Not verified yet", ok: false }
      : { label: "Done", ok: true };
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

  const status: { tone: Tone; label: string } = isMlTeam
    ? { tone: "neutral", label: "Submit on Kaggle" }
    : isSubmissionLocked
      ? { tone: "locked", label: "Locked" }
      : isWindowOpen
        ? { tone: "open", label: savedSub ? "Submitted, open for edits" : "Open" }
        : submissionWindow?.mode === "scheduled_upcoming"
          ? { tone: "pending", label: "Scheduled" }
          : { tone: "neutral", label: "Not open yet" };

  const hasTrack = eligibility.kind === "swe" || eligibility.kind === "ml";
  const trackCaption =
    eligibility.kind === "swe"
      ? SUBMISSION_THEME_LABELS[eligibility.theme]
      : eligibility.kind === "ml"
        ? "Machine Learning"
        : eligibility.kind === "swe-no-theme"
          ? "Theme not chosen"
          : "Pick on Tracks";
  const scheduledOpenDay = submissionWindow?.scheduleEnabled ? formatIstDay(submissionWindow.startAt) : null;
  const ready = Boolean(team) && hasTrack;
  const steps: { label: string; caption: string; state: StepState }[] = [
    { label: "Team", caption: team ? team.name : "Create or join", state: team ? "done" : "current" },
    { label: "Track", caption: trackCaption, state: hasTrack ? "done" : team ? "current" : "upcoming" },
    {
      label: "Build",
      caption: "Until 2 Jan",
      state: ready && (isWindowOpen || savedSub) ? "done" : ready ? "current" : "upcoming",
    },
    {
      label: "Submit",
      caption: isMlTeam ? "On Kaggle" : savedSub ? "Submitted" : scheduledOpenDay ? `Opens ${scheduledOpenDay}` : "Opens 3 Jan",
      state: savedSub ? "done" : ready && isWindowOpen && !isMlTeam ? "current" : "upcoming",
    },
  ];
  const fieldDisabled = isReadOnly || prereqBlocked || saving;
  const canCreate = teamCreationOpen && !portalData.timeline.teamFormationLocked;
  const canJoin = teamJoiningOpen && !portalData.timeline.teamFormationLocked;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Submissions</h1>
          <p className="mt-1 max-w-[62ch] text-sm text-muted-foreground">
            Software Engineering teams submit their public GitHub repository, YouTube demo and project
            overview here. ML challenge teams submit on Kaggle.
          </p>
        </div>
        <div className="shrink-0">
          <StatusPill tone={status.tone} label={status.label} />
        </div>
      </header>

      <ProgressTracker steps={steps} />

      {!team ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Card className="flex flex-col p-5 sm:p-6 lg:order-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e2822f]/35 bg-[#e2822f]/10 text-[#e2822f]">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-foreground">You need a team to submit</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[#bfa988]">
              Join or form a team before submitting a project. Going solo means creating a team of 1.
            </p>
            {canCreate || canJoin ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {canCreate && (
                  <Button asChild size="sm" className="h-9 rounded-lg">
                    <Link href="/portal/create">
                      <Plus className="h-3.5 w-3.5" />
                      Create a team
                    </Link>
                  </Button>
                )}
                {canJoin && (
                  <Button asChild size="sm" variant="outline" className="h-9 rounded-lg">
                    <Link href="/portal/join">
                      <Search className="h-3.5 w-3.5" />
                      Browse open teams
                    </Link>
                  </Button>
                )}
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#8f7f66]">Team formation is currently closed by the organizers.</p>
            )}
          </Card>
          <div className="lg:order-1">
            <DeliverablesCard />
          </div>
        </div>
      ) : isMlTeam ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Card className="p-5 sm:p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-foreground">Your project goes on Kaggle</h2>
            <p className="mt-1 max-w-[60ch] text-[13px] leading-relaxed text-[#bfa988]">
              {team.name} is on the Machine Learning challenge. ML projects are scored on the Kaggle
              competition, so there is nothing to submit on this portal. Make sure your team&apos;s
              Kaggle entries are made from the IDs saved on the Tracks page.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild size="sm" className="h-9 rounded-lg">
                <a href={KAGGLE_COMPETITION_URL} target="_blank" rel="noopener noreferrer">
                  Open the Kaggle competition
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
              <Button asChild size="sm" variant="outline" className="h-9 rounded-lg">
                <Link href="/portal/tracks">Kaggle IDs on Tracks</Link>
              </Button>
            </div>
          </Card>
          <Card className="p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-foreground">Team status</h2>
            <div className="mt-4">
              <KeyValueList
                rows={[
                  { label: "Team", value: team.name },
                  { label: "Track", value: trackLabel },
                  {
                    label: "Leader Kaggle ID",
                    value: (
                      <span className={leaderKaggle.ok ? "text-[#8fcf9a]" : "text-[#f4a58c]"}>
                        {leaderKaggle.label}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          </Card>
        </div>
      ) : (
        <>
          {(!isWindowOpen || prereqBlocked) && (
            <div className="space-y-3">
              {!isWindowOpen && (
                <Notice
                  tone={isSubmissionLocked ? "danger" : "info"}
                  icon={isSubmissionLocked ? Lock : Clock}
                  title={
                    isSubmissionLocked
                      ? "Project submissions are locked"
                      : submissionWindow?.mode === "scheduled_upcoming"
                        ? "Submission window is scheduled"
                        : "Submission window is not open yet"
                  }
                >
                  <p>{submissionWindow?.reason}</p>
                  {submissionWindow?.scheduleEnabled && (
                    <p className="mt-1 font-mono text-xs text-[#8f7f66]">
                      {formatIstDateTime(submissionWindow.startAt)} &rarr; {formatIstDateTime(submissionWindow.endAt)}
                    </p>
                  )}
                </Notice>
              )}

              {/* SWE theme (or track) still missing: show it now so teams fix it before the window opens */}
              {prereqBlocked && (
                <Notice
                  tone={isWindowOpen ? "danger" : "warning"}
                  icon={AlertTriangle}
                  title="Choose your SWE track and theme first"
                  action={
                    <Button asChild size="sm" variant="outline" className="h-9 rounded-lg">
                      <Link href="/portal/tracks">
                        Go to Tracks
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  }
                >
                  {blockedReason}
                </Notice>
              )}
            </div>
          )}

          {!isWindowOpen && !savedSub ? (
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
              <DeliverablesCard teamName={team.name} />
              <Card className="p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-foreground">Team status</h2>
                <div className="mt-4">
                  <KeyValueList
                    rows={[
                      { label: "Team", value: team.name },
                      { label: "Code", value: team.team_code, mono: true },
                      { label: "Track", value: trackLabel },
                      { label: "Window", value: status.label },
                    ]}
                  />
                </div>
              </Card>
            </div>
          ) : (
            /* Open submission workspace, or the locked read-only receipt */
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              <form onSubmit={handleSaveSubmission} className="space-y-4">
                {formError && (
                  <Notice tone="danger" icon={AlertTriangle} title="Could not save">
                    {formError}
                  </Notice>
                )}

                <Card>
                  <CardHeader title="Project" description="What you built, in your own words." />
                  <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
                    <Field htmlFor="sub-title" label="Project title" className="sm:col-span-2">
                      <Input
                        id="sub-title"
                        required
                        minLength={3}
                        maxLength={100}
                        placeholder="e.g. Arrakis Telemetry Router"
                        disabled={fieldDisabled}
                        value={projectTitle}
                        onChange={(e) => setProjectTitle(e.target.value)}
                        className={FIELD_CLASS}
                      />
                    </Field>
                    <Field htmlFor="sub-tagline" label="Tagline" optional>
                      <Input
                        id="sub-tagline"
                        maxLength={140}
                        placeholder="Real-time disaster mesh routing"
                        disabled={fieldDisabled}
                        value={tagline}
                        onChange={(e) => setTagline(e.target.value)}
                        className={FIELD_CLASS}
                      />
                    </Field>
                    <Field htmlFor="sub-stack" label="Tech stack">
                      <Input
                        id="sub-stack"
                        required
                        minLength={2}
                        maxLength={250}
                        placeholder="Next.js, PyTorch, Supabase, Redis"
                        disabled={fieldDisabled}
                        value={techStack}
                        onChange={(e) => setTechStack(e.target.value)}
                        className={FIELD_CLASS}
                      />
                    </Field>
                    <Field
                      htmlFor="sub-desc"
                      label="Description"
                      counter={`${description.length}/3000`}
                      className="sm:col-span-2"
                    >
                      <Textarea
                        id="sub-desc"
                        required
                        minLength={30}
                        maxLength={3000}
                        rows={6}
                        placeholder="Explain the problem statement, architecture, key features implemented during HackIEEE, and how judges can test it..."
                        disabled={fieldDisabled}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className={TEXTAREA_CLASS}
                      />
                    </Field>
                  </div>
                </Card>

                <Card>
                  <CardHeader title="Links" description="Judges open these, so check they work before you submit." />
                  <div className="grid gap-5 p-5 sm:p-6">
                    {[
                      {
                        id: "sub-github",
                        label: "Public GitHub repository",
                        icon: FolderGit2,
                        required: true,
                        placeholder: "https://github.com/your-org/your-public-repo",
                        hint: "Must be a public repository or subfolder link (/tree/main/...).",
                        value: githubUrl,
                        onChange: setGithubUrl,
                      },
                      {
                        id: "sub-youtube",
                        label: "YouTube demo video",
                        icon: Video,
                        required: true,
                        placeholder: "https://www.youtube.com/watch?v=...",
                        hint: "Use a public or unlisted YouTube link (youtube.com or youtu.be).",
                        value: youtubeUrl,
                        onChange: setYoutubeUrl,
                      },
                      {
                        id: "sub-live",
                        label: "Live deployment or prototype",
                        icon: Globe,
                        required: false,
                        placeholder: "https://your-project.vercel.app",
                        hint: undefined,
                        value: liveDemoUrl,
                        onChange: setLiveDemoUrl,
                      },
                    ].map(({ id, label, icon: Icon, required, placeholder, hint, value, onChange }) => (
                      <Field key={id} htmlFor={id} label={label} optional={!required} hint={hint}>
                        <div className="relative">
                          <Icon
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8f7f66]"
                            aria-hidden="true"
                          />
                          <Input
                            id={id}
                            type="url"
                            required={required}
                            placeholder={placeholder}
                            disabled={fieldDisabled}
                            value={value}
                            onChange={(e) => onChange(e.target.value)}
                            className={cn(FIELD_CLASS, "pl-9")}
                          />
                        </div>
                      </Field>
                    ))}
                  </div>
                </Card>

                {!isReadOnly && (
                  <div className="flex flex-col gap-3 rounded-xl border border-[#f8cf96]/25 bg-[#1d150e] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-[13px] text-[#bfa988]">
                      {savedSub
                        ? "Saving replaces your team's current submission."
                        : "Run the link check, then submit for your team."}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-lg"
                        disabled={pinging || saving || prereqBlocked}
                        onClick={handlePingLinks}
                      >
                        <Radio className="h-3.5 w-3.5" />
                        {pinging ? "Checking links..." : "Check links"}
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        className="h-9 rounded-lg px-4"
                        disabled={saving || pinging || prereqBlocked}
                      >
                        {saving ? "Saving..." : savedSub ? "Update submission" : "Submit project"}
                      </Button>
                    </div>
                  </div>
                )}
              </form>

              <aside className="space-y-4">
                <Card>
                  <CardHeader
                    title="Link checks"
                    description="Confirms your repository is public and your demo opens."
                    aside={
                      savedSub?.last_verified_at ? (
                        <span className="shrink-0 font-mono text-[11px] text-[#8f7f66]">Checked</span>
                      ) : undefined
                    }
                  />
                  <ul className="divide-y divide-[#2c2217] px-5 pb-2 pt-2 sm:px-6">
                    <PingStatusRow label="GitHub repository" ping={pingResults?.github} />
                    <PingStatusRow label="YouTube demo" ping={pingResults?.youtube} />
                    {(liveDemoUrl.trim() || pingResults?.liveDemo) && (
                      <PingStatusRow label="Live deployment" ping={pingResults?.liveDemo} />
                    )}
                  </ul>
                </Card>

                <Card>
                  <CardHeader title="Receipt" />
                  <div className="space-y-4 p-5 pt-4 sm:p-6 sm:pt-4">
                    {savedSub ? (
                      <>
                        <p className="flex items-center gap-2 text-[13px] text-[#8fcf9a]">
                          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                          Recorded for {team.name}
                        </p>
                        <KeyValueList
                          rows={[
                            { label: "Track", value: trackLabel },
                            { label: "Last updated", value: formatIstDateTime(savedSub.updated_at) },
                            { label: "Updated by", value: savedSub.submitted_by_name || "Teammate" },
                          ]}
                        />
                        <SubmissionHistory version={savedSub.updated_at} />
                        <div className="flex flex-wrap gap-2">
                          {[
                            { href: savedSub.github_url, label: "GitHub" },
                            { href: savedSub.youtube_url, label: "YouTube" },
                            ...(savedSub.live_demo_url ? [{ href: savedSub.live_demo_url, label: "Live app" }] : []),
                          ].map((link) => (
                            <Button key={link.label} asChild size="sm" variant="outline" className="h-8 rounded-lg">
                              <a href={link.href} target="_blank" rel="noopener noreferrer">
                                {link.label}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </Button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p className="text-[13px] leading-relaxed text-[#8f7f66]">
                        Nothing submitted yet for {team.name}. Fill in the form and submit while the
                        window is open.
                      </p>
                    )}
                  </div>
                </Card>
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
