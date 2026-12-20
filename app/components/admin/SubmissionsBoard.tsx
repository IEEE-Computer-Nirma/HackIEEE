"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Download,
  Phone,
  Search,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  buildAdminTeams,
  getTrackSegment,
  type AdminTeam,
  type TrackSegment,
  type TrackSegmentKey,
} from "@/app/lib/admin-teams";
import {
  SUBMISSION_STATUS_LABELS,
  failingLinks,
  getPortalSubmitterTeams,
  getSubmissionStatus,
  getTeamLeader,
  summarizeSubmissions,
  type SubmissionStatus,
} from "@/app/lib/admin-submissions";
import type { SubmissionLinkPingStatus } from "@/app/lib/team-schema";
import { FilterPill, csvCell } from "./TeamsOverview";
import type { Registration } from "./ParticipantTable";

interface SubmissionsBoardProps {
  registrations: Registration[];
  onViewParticipant: (participant: Registration) => void;
}

type StatusFilter = "all" | SubmissionStatus;
type ThemeFilter = "all" | TrackSegmentKey;

const STATUS_ORDER: SubmissionStatus[] = ["not-submitted", "needs-theme", "link-issue", "submitted"];

const STATUS_STYLE: Record<SubmissionStatus, { icon: typeof Circle; className: string }> = {
  submitted: { icon: CheckCircle2, className: "border-emerald-800/60 text-emerald-300" },
  "link-issue": { icon: AlertTriangle, className: "border-amber-800/60 text-amber-300" },
  "needs-theme": { icon: AlertTriangle, className: "border-amber-800/60 text-amber-300" },
  "not-submitted": { icon: Circle, className: "border-zinc-700 text-zinc-400" },
};

const ROW_GRID =
  "grid grid-cols-1 gap-2 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_8rem_minmax(0,1.1fr)_minmax(0,1.3fr)_1rem] md:items-center md:gap-4";

function telHref(phone?: string | null) {
  const digits = (phone || "").replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : undefined;
}

function formatWhen(iso?: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** "Healthcare", "FinTech", ... or "No theme yet". */
function themeShort(segment: TrackSegment) {
  return segment.key === "swe-pending" ? "No theme yet" : segment.shortLabel.replace("SWE ", "");
}

function themeName(team: AdminTeam<Registration>) {
  const segment = getTrackSegment(team.segment);
  return segment.key === "swe-pending" ? "Not chosen" : segment.label.replace("SWE: ", "");
}

function StatusBadge({ status }: { status: SubmissionStatus }) {
  const { icon: Icon, className } = STATUS_STYLE[status];
  return (
    <span className={cn("inline-flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] whitespace-nowrap", className)}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {SUBMISSION_STATUS_LABELS[status]}
    </span>
  );
}

function LinkCheck({ label, url, ping }: { label: string; url?: string | null; ping?: SubmissionLinkPingStatus }) {
  if (!url) return null;
  const state = !ping ? "unchecked" : ping.ok ? "ok" : "failing";
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      title={ping ? `${ping.message}${ping.status ? ` (${ping.status})` : ""}` : "Not checked yet"}
      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950/60 px-2 py-0.5 text-[11px] text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          state === "ok" ? "bg-emerald-400" : state === "failing" ? "bg-amber-400" : "bg-zinc-600"
        )}
        aria-hidden="true"
      />
      {label}
      <span className="sr-only">{state === "ok" ? "(reachable)" : state === "failing" ? "(failing)" : "(not checked)"}</span>
    </a>
  );
}

export default function SubmissionsBoard({ registrations, onViewParticipant }: SubmissionsBoardProps) {
  const allTeams = React.useMemo(() => buildAdminTeams(registrations), [registrations]);
  const teams = React.useMemo(() => getPortalSubmitterTeams(allTeams), [allTeams]);
  const summary = React.useMemo(() => summarizeSubmissions(allTeams), [allTeams]);

  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("all");
  const [theme, setTheme] = React.useState<ThemeFilter>("all");
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const statusCounts = React.useMemo(() => {
    const counts: Record<SubmissionStatus, number> = { submitted: 0, "link-issue": 0, "not-submitted": 0, "needs-theme": 0 };
    for (const team of teams) counts[getSubmissionStatus(team)]++;
    return counts;
  }, [teams]);

  const query = search.trim().toLowerCase();
  const visible = teams.filter((team) => {
    if (status !== "all" && getSubmissionStatus(team) !== status) return false;
    if (theme !== "all" && team.segment !== theme) return false;
    if (!query) return true;
    return [
      team.name,
      team.code,
      team.submission?.project_title,
      ...team.members.flatMap((m) => [m.participant.full_name, m.participant.email, m.participant.phone]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const exportCsv = () => {
    const headers = [
      "Team",
      "Team Code",
      "SWE Theme",
      "Status",
      "Project Title",
      "Tagline",
      "GitHub",
      "YouTube",
      "Live Demo",
      "Failing Links",
      "Tech Stack",
      "Submitted By",
      "Submitted At",
      "Last Updated",
      "Leader",
      "Leader Phone",
      "Leader Email",
      "Members",
    ];
    const rows = visible.map((team) => {
      const leader = getTeamLeader(team);
      const sub = team.submission;
      return [
        team.name,
        team.code,
        themeName(team),
        SUBMISSION_STATUS_LABELS[getSubmissionStatus(team)],
        sub?.project_title,
        sub?.tagline,
        sub?.github_url,
        sub?.youtube_url,
        sub?.live_demo_url,
        failingLinks(sub).join("; "),
        sub?.tech_stack,
        sub?.submitted_by_name,
        sub?.submitted_at,
        sub?.updated_at,
        leader?.full_name,
        leader?.phone,
        leader?.email,
        team.members.map((m) => m.participant.full_name).join("; "),
      ]
        .map(csvCell)
        .join(",");
    });
    const blob = new Blob([[headers.map(csvCell).join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `HackIEEE_2027_SWE_Submissions_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const pct = summary.sweTeams ? Math.round((summary.submitted / summary.sweTeams) * 100) : 0;
  const figures = [
    { label: "SWE teams", value: summary.sweTeams, detail: "submit on the portal" },
    { label: "Submitted", value: summary.submitted, detail: `${pct}% of SWE teams` },
    { label: "Still to submit", value: summary.notSubmitted + summary.needsTheme, detail: `${summary.needsTheme} still need a theme` },
    { label: "Link issues", value: summary.linkIssues, detail: "GitHub, YouTube or demo failing" },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-5">
        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 xl:col-span-2">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
            {figures.map((f) => (
              <div key={f.label} className="min-w-0">
                <dt className="text-xs text-zinc-400">{f.label}</dt>
                <dd className="mt-1 text-2xl font-semibold text-zinc-50">{f.value}</dd>
                <dd className="text-xs text-zinc-500">{f.detail}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 border-t border-zinc-800/80 pt-3 text-xs text-zinc-500">
            {summary.mlTeams} ML {summary.mlTeams === 1 ? "team submits" : "teams submit"} on Kaggle and{" "}
            {summary.mlTeams === 1 ? "is" : "are"} not listed here.
          </p>
        </section>

        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 xl:col-span-3">
          <h2 className="text-sm font-semibold text-zinc-100">Progress by SWE theme</h2>
          <p className="mt-0.5 text-xs text-zinc-400">Click a theme to list only its teams.</p>
          <ul className="mt-4 space-y-1">
            {summary.byTheme.map((row) => {
              const share = row.teams ? (row.submitted / row.teams) * 100 : 0;
              const active = theme === row.segment.key;
              return (
                <li key={row.segment.key}>
                  <button
                    type="button"
                    onClick={() => setTheme(active ? "all" : row.segment.key)}
                    aria-pressed={active}
                    className={cn(
                      "grid w-full grid-cols-[minmax(0,9rem)_minmax(0,1fr)_4.5rem] items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-zinc-800/50",
                      active && "bg-zinc-800/60"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="h-2.5 w-2.5 flex-shrink-0 rounded-sm" style={{ backgroundColor: row.segment.color }} />
                      <span className="truncate text-zinc-200" title={row.segment.label}>
                        {themeShort(row.segment)}
                      </span>
                    </span>
                    <span className="h-2 rounded-full bg-zinc-800">
                      <span className="block h-2 rounded-full" style={{ width: `${share}%`, backgroundColor: row.segment.color }} />
                    </span>
                    <span className="text-right text-xs tabular-nums text-zinc-400">
                      <span className="text-zinc-100">{row.submitted}</span> of {row.teams}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative w-full lg:max-w-xs">
            <Search className="absolute left-3 top-2 h-4 w-4 text-zinc-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team, project, member, phone"
              aria-label="Search submissions"
              className="h-8 pl-9 pr-8 text-xs"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2.5 top-2 text-zinc-500 hover:text-zinc-200" aria-label="Clear search">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <FilterPill active={status === "all"} onClick={() => setStatus("all")}>
              All {teams.length}
            </FilterPill>
            {STATUS_ORDER.map((s) => (
              <FilterPill key={s} active={status === s} onClick={() => setStatus(s)}>
                {SUBMISSION_STATUS_LABELS[s]} {statusCounts[s]}
              </FilterPill>
            ))}
            {theme !== "all" && (
              <FilterPill active onClick={() => setTheme("all")} color={getTrackSegment(theme).color}>
                {themeShort(getTrackSegment(theme))}
                <X className="h-3 w-3" aria-label="Clear theme filter" />
              </FilterPill>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={visible.length === 0}
            className="h-8 border-zinc-800 text-xs lg:ml-auto"
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/60">
          <div className={cn(ROW_GRID, "hidden border-b border-zinc-800 bg-zinc-900/60 px-4 py-2 text-[11px] text-zinc-500 md:grid")}>
            <span className="pl-6">Team</span>
            <span>Theme</span>
            <span>Status</span>
            <span>Leader</span>
            <span>Project</span>
            <span />
          </div>

          {visible.length === 0 ? (
            <p className="py-14 text-center text-sm text-zinc-400">
              {teams.length === 0 ? "No SWE teams yet." : "No teams match these filters."}
            </p>
          ) : (
            <ul className="divide-y divide-zinc-800/70">
              {visible.map((team) => {
                const open = expanded.has(team.id);
                const teamStatus = getSubmissionStatus(team);
                const leader = getTeamLeader(team);
                const sub = team.submission;
                const segment = getTrackSegment(team.segment);
                return (
                  <li key={team.id}>
                    <div
                      onClick={() => toggle(team.id)}
                      className={cn(ROW_GRID, "cursor-pointer px-4 py-3 transition-colors hover:bg-zinc-900/60", open && "bg-zinc-900/40")}
                    >
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggle(team.id);
                        }}
                        className="flex min-w-0 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-500 rounded"
                      >
                        {open ? (
                          <ChevronDown className="h-4 w-4 flex-shrink-0 text-zinc-500" />
                        ) : (
                          <ChevronRight className="h-4 w-4 flex-shrink-0 text-zinc-500" />
                        )}
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-zinc-100">{team.name}</span>
                          <span className="block font-mono text-[11px] text-zinc-500">
                            {team.code}, {team.memberCount}/{team.maxMembers}
                          </span>
                        </span>
                      </button>

                      <span className="flex min-w-0 items-center gap-1.5 pl-6 text-xs text-zinc-300 md:pl-0">
                        <span className="h-2 w-2 flex-shrink-0 rounded-sm" style={{ backgroundColor: segment.color }} />
                        <span className="truncate">{themeShort(segment)}</span>
                      </span>

                      <span className="pl-6 md:pl-0">
                        <StatusBadge status={teamStatus} />
                      </span>

                      <span className="min-w-0 pl-6 text-xs md:pl-0">
                        <span className="block truncate text-zinc-200">{leader?.full_name ?? "-"}</span>
                        {leader?.phone ? (
                          <a
                            href={telHref(leader.phone)}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-zinc-400 hover:text-emerald-300"
                          >
                            <Phone className="h-3 w-3" aria-hidden="true" />
                            {leader.phone}
                          </a>
                        ) : (
                          <span className="text-zinc-600">No phone</span>
                        )}
                      </span>

                      <span className="min-w-0 pl-6 text-xs md:pl-0">
                        {sub ? (
                          <>
                            <span className="block truncate text-zinc-200" title={sub.project_title}>
                              {sub.project_title}
                            </span>
                            <span className="block text-zinc-500">Updated {formatWhen(sub.updated_at)}</span>
                          </>
                        ) : (
                          <span className="text-zinc-600">Nothing submitted yet</span>
                        )}
                      </span>

                      <span className="hidden md:block" />
                    </div>

                    {open && (
                      <div className="border-t border-zinc-800/70 bg-zinc-900/30 px-4 py-4 sm:pl-10">
                        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                          <div className="min-w-0 space-y-3">
                            {sub ? (
                              <>
                                <div>
                                  <p className="text-sm font-medium text-zinc-100">{sub.project_title}</p>
                                  {sub.tagline && <p className="text-xs text-zinc-400">{sub.tagline}</p>}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  <LinkCheck label="GitHub" url={sub.github_url} ping={sub.ping_results?.github} />
                                  <LinkCheck label="YouTube" url={sub.youtube_url} ping={sub.ping_results?.youtube} />
                                  <LinkCheck label="Live demo" url={sub.live_demo_url} ping={sub.ping_results?.liveDemo} />
                                </div>
                                {sub.description && (
                                  <p className="max-h-40 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-zinc-300">
                                    {sub.description}
                                  </p>
                                )}
                                <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                                  {sub.tech_stack && (
                                    <div className="flex min-w-0 gap-1.5">
                                      <dt className="text-zinc-500">Stack</dt>
                                      <dd className="truncate text-zinc-300">{sub.tech_stack}</dd>
                                    </div>
                                  )}
                                  <div className="flex gap-1.5">
                                    <dt className="text-zinc-500">Submitted</dt>
                                    <dd className="text-zinc-300">
                                      {formatWhen(sub.submitted_at ?? sub.updated_at)}
                                      {sub.submitted_by_name ? ` by ${sub.submitted_by_name}` : ""}
                                    </dd>
                                  </div>
                                  <div className="flex gap-1.5">
                                    <dt className="text-zinc-500">Links checked</dt>
                                    <dd className="text-zinc-300">{formatWhen(sub.last_verified_at)}</dd>
                                  </div>
                                </dl>
                              </>
                            ) : (
                              <p className="text-xs text-zinc-400">
                                {teamStatus === "needs-theme"
                                  ? "This team is on Software Engineering but has not picked Healthcare, Sustainability or FinTech, so the portal will not accept its submission yet."
                                  : "No submission saved yet. Call the leader to check on progress."}
                              </p>
                            )}
                          </div>

                          <ul className="divide-y divide-zinc-800/70 self-start overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/60">
                            {team.members.map((member) => (
                              <li key={member.participant.id} className="flex items-center justify-between gap-3 px-3 py-2">
                                <button
                                  type="button"
                                  onClick={() => onViewParticipant(member.participant)}
                                  className="min-w-0 text-left"
                                >
                                  <span className="block truncate text-xs font-medium text-zinc-100 hover:underline">
                                    {member.participant.full_name}
                                    {member.role === "leader" && <span className="ml-1.5 font-normal text-amber-300">Leader</span>}
                                  </span>
                                  <span className="block truncate text-[11px] text-zinc-500">{member.participant.email}</span>
                                </button>
                                {member.participant.phone && (
                                  <a
                                    href={telHref(member.participant.phone)}
                                    className="flex-shrink-0 text-[11px] text-zinc-400 hover:text-emerald-300"
                                  >
                                    {member.participant.phone}
                                  </a>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
