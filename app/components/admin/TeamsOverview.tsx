"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  UsersRound,
  Lock,
  Search,
  X,
  ChevronDown,
  ChevronRight,
  Download,
  Crown,
  FileCheck2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  MAX_TEAM_SIZE,
  buildAdminTeams,
  getActiveSegments,
  getTrackSegment,
  matchesTeamFilters,
  summarizeTeams,
  teamSizeLabel,
  teamSizeName,
  type TeamLockFilter,
  type TeamSizeFilter,
  type TeamTrackFilter,
} from "@/app/lib/admin-teams";
import type { Registration } from "./ParticipantTable";

export interface TeamsViewPreset {
  size?: TeamSizeFilter;
  track?: TeamTrackFilter;
  lock?: TeamLockFilter;
  search?: string;
}

interface TeamsOverviewProps {
  registrations: Registration[];
  onViewParticipant: (participant: Registration) => void;
  /** Filters to open with, e.g. when arriving from an Overview shortcut. */
  preset?: TeamsViewPreset;
}

/** Card surface; also the 1px stroke that separates stacked segments. */
const SURFACE = "#141416";

const SIZE_FILTERS: Array<{ label: string; value: TeamSizeFilter }> = [
  { label: "All sizes", value: "all" },
  { label: "Solo", value: "1" },
  { label: "Duo", value: "2" },
  { label: "Trio", value: "3" },
  { label: "Full", value: "full" },
];

const LOCK_FILTERS: Array<{ label: string; value: TeamLockFilter }> = [
  { label: "All teams", value: "all" },
  { label: "Locked (private)", value: "locked" },
  { label: "Not locked (public)", value: "open" },
];

export function csvCell(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export function FilterPill({
  active,
  onClick,
  color,
  children,
}: {
  active: boolean;
  onClick: () => void;
  color?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full border transition-colors select-none",
        active
          ? "bg-zinc-100 text-zinc-900 border-zinc-100 font-medium"
          : "bg-zinc-950/60 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-zinc-200"
      )}
    >
      {color && <span className="h-2 w-2 rounded-sm flex-shrink-0" style={{ backgroundColor: color }} />}
      {children}
    </button>
  );
}

export default function TeamsOverview({ registrations, onViewParticipant, preset }: TeamsOverviewProps) {
  const teams = React.useMemo(() => buildAdminTeams(registrations), [registrations]);
  const summary = React.useMemo(
    () => summarizeTeams(teams, registrations.length),
    [teams, registrations.length]
  );
  const activeSegments = React.useMemo(() => getActiveSegments(teams), [teams]);
  const sweSegments = activeSegments.filter((segment) => segment.group === "SWE");

  const [search, setSearch] = React.useState(preset?.search ?? "");
  const [sizeFilter, setSizeFilter] = React.useState<TeamSizeFilter>(preset?.size ?? "all");
  const [trackFilter, setTrackFilter] = React.useState<TeamTrackFilter>(preset?.track ?? "all");
  const [lockFilter, setLockFilter] = React.useState<TeamLockFilter>(preset?.lock ?? "all");
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const filteredTeams = React.useMemo(() => {
    const needle = search.trim().toLowerCase();
    return teams.filter((team) => {
      if (!matchesTeamFilters(team, sizeFilter, trackFilter, lockFilter)) return false;
      if (!needle) return true;
      return [
        team.name,
        team.code,
        team.trackLabel,
        ...team.members.flatMap((m) => [m.participant.full_name, m.participant.email, m.participant.university]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [teams, search, sizeFilter, trackFilter, lockFilter]);

  const toggleExpanded = (teamId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(teamId)) next.delete(teamId);
      else next.add(teamId);
      return next;
    });
  };

  const exportTeamsCsv = () => {
    const headers = [
      "Team Name",
      "Team Code",
      "Track",
      "SWE Theme",
      "Team Size",
      "Locked",
      "Submission",
      "Role",
      "Registration ID",
      "Member Name",
      "Email",
      "Phone",
      "University",
    ];
    const rows = filteredTeams.flatMap((team) =>
      team.members.map((member) =>
        [
          team.name,
          team.code,
          getTrackSegment(team.segment).group === "SWE" ? "Software Engineering" : team.trackLabel,
          team.devThemeLabel,
          `${team.memberCount}/${team.maxMembers}`,
          team.isLocked ? "Yes" : "No",
          team.submission?.project_title || "",
          member.role === "leader" ? "Leader" : "Member",
          member.participant.registration_id,
          member.participant.full_name,
          member.participant.email,
          member.participant.phone,
          member.participant.university,
        ]
          .map(csvCell)
          .join(",")
      )
    );
    const blob = new Blob([[headers.map(csvCell).join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `HackIEEE_2027_Teams_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const sizeChartData = summary.sizeBuckets.map((bucket) => ({
    label: teamSizeName(bucket.size),
    fullLabel: bucket.label,
    total: bucket.total,
    ...bucket.bySegment,
  }));

  const summaryStrip = [
    { label: "Teams", value: summary.totalTeams },
    { label: "Full", value: summary.fullTeams },
    { label: "Solo", value: summary.soloTeams },
    { label: "Locked", value: summary.lockedTeams },
    { label: "SWE submitted", value: summary.submissions },
    { label: "Without a team", value: summary.participantsWithoutTeam, unit: "people" },
  ];

  return (
    <div className="space-y-4 sm:space-y-6 animate-in fade-in-0 duration-200">
      {/* ── Summary strip ── */}
      <dl className="grid grid-cols-3 md:grid-cols-6 rounded-xl border border-zinc-800/80 bg-zinc-900/40 divide-x divide-zinc-800/80">
        {summaryStrip.map((item) => (
          <div key={item.label} className="px-3 py-3 sm:px-4">
            <dt className="text-[11px] text-zinc-400">{item.label}</dt>
            <dd className="mt-0.5 text-xl font-semibold text-zinc-100">
              {item.value}
              {item.unit && <span className="ml-1 text-xs font-normal text-zinc-500">{item.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>

      {/* ── Charts ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">Team size by track</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Teams with 1, 2, 3 or a full {MAX_TEAM_SIZE} members, split by track and SWE theme.
            </p>
          </div>
          {activeSegments.length > 0 && (
            <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-zinc-300" aria-label="Legend">
              {activeSegments.map((segment) => (
                <li key={segment.key} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: segment.color }} />
                  {segment.shortLabel}
                </li>
              ))}
            </ul>
          )}
          <div className="h-[260px] w-full">
            {summary.totalTeams === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-1">
                <UsersRound className="h-6 w-6 text-zinc-600" />
                <p className="text-xs">No teams have been created yet.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sizeChartData} margin={{ top: 16, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#27272a" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#a1a1aa"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: "#3f3f46" }}
                  />
                  <YAxis stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const item = payload[0].payload as { fullLabel: string; total: number } & Record<string, number>;
                      return (
                        <div className="rounded-lg border border-zinc-700 bg-zinc-950/95 p-3 shadow-xl text-xs space-y-1.5 min-w-[220px]">
                          <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
                            <span className="font-semibold text-zinc-100">{item.fullLabel}</span>
                            <strong className="tabular-nums text-zinc-100">{item.total} teams</strong>
                          </div>
                          {activeSegments.map((segment) => (
                            <div key={segment.key} className="flex items-center justify-between gap-3 text-zinc-300">
                              <span className="flex items-center gap-1.5">
                                <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: segment.color }} />
                                {segment.shortLabel}
                              </span>
                              <strong className="tabular-nums">{item[segment.key] ?? 0}</strong>
                            </div>
                          ))}
                        </div>
                      );
                    }}
                  />
                  {activeSegments.map((segment, index) => (
                    <Bar
                      key={segment.key}
                      dataKey={segment.key}
                      name={segment.shortLabel}
                      stackId="size"
                      fill={segment.color}
                      stroke={SURFACE}
                      strokeWidth={1}
                      maxBarSize={40}
                      radius={index === activeSegments.length - 1 ? [4, 4, 0, 0] : 0}
                      isAnimationActive={false}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">Track and size matrix</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Teams per track and SWE theme at each size. Use it to size judging panels.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400">
                  <th className="text-left font-medium py-2 pr-3">Track</th>
                  {summary.sizeBuckets.map((bucket) => (
                    <th key={bucket.size} className="text-right font-medium py-2 px-2 whitespace-nowrap">
                      {teamSizeName(bucket.size)}
                    </th>
                  ))}
                  <th className="text-right font-medium py-2 px-2">Teams</th>
                  <th className="text-right font-medium py-2 pl-2">People</th>
                </tr>
              </thead>
              <tbody>
                {summary.segments.length === 0 && (
                  <tr>
                    <td colSpan={MAX_TEAM_SIZE + 3} className="py-6 text-center text-zinc-500">
                      No teams yet.
                    </td>
                  </tr>
                )}
                {summary.segments.map((row) => {
                  const nestUnderSwe = row.segment.group === "SWE" && sweSegments.length > 1;
                  const isLastSwe = nestUnderSwe && row.segment.key === sweSegments[sweSegments.length - 1].key;
                  return (
                    <React.Fragment key={row.segment.key}>
                      <tr className="text-zinc-300">
                        <td className={cn("py-1.5 pr-3", nestUnderSwe && "pl-3")}>
                          <span className="flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-sm flex-shrink-0" style={{ backgroundColor: row.segment.color }} />
                            <span className="truncate" title={row.segment.label}>
                              {row.segment.shortLabel}
                            </span>
                          </span>
                        </td>
                        {summary.sizeBuckets.map((bucket) => (
                          <td key={bucket.size} className="text-right py-1.5 px-2">
                            {bucket.bySegment[row.segment.key] || <span className="text-zinc-600">0</span>}
                          </td>
                        ))}
                        <td className="text-right py-1.5 px-2 text-zinc-100">{row.teams}</td>
                        <td className="text-right py-1.5 pl-2 text-zinc-100">{row.participants}</td>
                      </tr>
                      {isLastSwe && (
                        <tr className="text-zinc-200 border-t border-zinc-800/60">
                          <td className="py-1.5 pr-3 font-medium">SWE, all themes</td>
                          {summary.sizeBuckets.map((bucket) => (
                            <td key={bucket.size} className="text-right py-1.5 px-2">
                              {sweSegments.reduce((sum, segment) => sum + bucket.bySegment[segment.key], 0)}
                            </td>
                          ))}
                          <td className="text-right py-1.5 px-2 font-medium">{summary.groups.SWE.teams}</td>
                          <td className="text-right py-1.5 pl-2 font-medium">{summary.groups.SWE.participants}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {summary.segments.length > 0 && (
                  <tr className="text-zinc-100 font-semibold border-t border-zinc-700">
                    <td className="py-2 pr-3">All tracks</td>
                    {summary.sizeBuckets.map((bucket) => (
                      <td key={bucket.size} className="text-right py-2 px-2">
                        {bucket.total}
                      </td>
                    ))}
                    <td className="text-right py-2 px-2">{summary.totalTeams}</td>
                    <td className="text-right py-2 pl-2">{summary.participantsInTeams}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* ── Team Roster ── */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md w-full">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team, code, member, email, college"
              aria-label="Search teams"
              className="pl-9 pr-8 text-xs sm:text-sm"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-2.5 text-zinc-500 hover:text-zinc-200"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">
              <strong className="text-zinc-200">{filteredTeams.length}</strong> of{" "}
              <strong className="text-zinc-200">{teams.length}</strong> teams
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={exportTeamsCsv}
              disabled={filteredTeams.length === 0}
              className="text-xs h-8 border-zinc-800"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2">
            <span className="text-xs font-medium text-zinc-400 sm:w-12 flex-shrink-0">Size</span>
            <div className="flex flex-wrap gap-1.5">
              {SIZE_FILTERS.map((opt) => (
                <FilterPill key={opt.value} active={sizeFilter === opt.value} onClick={() => setSizeFilter(opt.value)}>
                  {opt.label}
                </FilterPill>
              ))}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2">
            <span className="text-xs font-medium text-zinc-400 sm:w-12 flex-shrink-0">Lock</span>
            <div className="flex flex-wrap gap-1.5">
              {LOCK_FILTERS.map((opt) => (
                <FilterPill key={opt.value} active={lockFilter === opt.value} onClick={() => setLockFilter(opt.value)}>
                  {opt.label}
                </FilterPill>
              ))}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-2">
            <span className="text-xs font-medium text-zinc-400 sm:w-12 flex-shrink-0 sm:pt-1">Track</span>
            <div className="flex flex-wrap gap-1.5">
              <FilterPill active={trackFilter === "all"} onClick={() => setTrackFilter("all")}>
                All tracks
              </FilterPill>
              {sweSegments.length > 1 && (
                <FilterPill active={trackFilter === "group:SWE"} onClick={() => setTrackFilter("group:SWE")}>
                  SWE, all themes
                </FilterPill>
              )}
              {activeSegments.map((segment) => (
                <FilterPill
                  key={segment.key}
                  active={trackFilter === segment.key}
                  onClick={() => setTrackFilter(segment.key)}
                  color={segment.color}
                >
                  {segment.shortLabel}
                </FilterPill>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 divide-y divide-zinc-800/80 overflow-hidden">
          {filteredTeams.length === 0 ? (
            <div className="h-40 flex flex-col items-center justify-center text-center space-y-1.5">
              <UsersRound className="h-7 w-7 text-zinc-600" />
              <p className="text-sm font-medium text-zinc-300">
                {teams.length === 0 ? "No teams have been created yet" : "No teams match these filters"}
              </p>
            </div>
          ) : (
            filteredTeams.map((team) => {
              const isOpen = expanded.has(team.id);
              const segment = getTrackSegment(team.segment);
              return (
                <div key={team.id}>
                  <button
                    type="button"
                    onClick={() => toggleExpanded(team.id)}
                    aria-expanded={isOpen}
                    className="w-full text-left px-3 sm:px-4 py-3 hover:bg-zinc-900/60 transition-colors grid grid-cols-1 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.1fr)_auto_minmax(0,1.4fr)] gap-2 md:gap-4 md:items-center"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-zinc-500 flex-shrink-0" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-zinc-500 flex-shrink-0" />
                      )}
                      <span className="flex flex-col min-w-0">
                        <span className="text-sm font-medium text-zinc-100 truncate" title={team.name}>
                          {team.name}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-500 flex items-center gap-1.5">
                          {team.code}
                          {team.isLocked && (
                            <Badge variant="outline" className="text-[9px] px-1 py-0 border-zinc-700 text-zinc-300">
                              <Lock className="mr-0.5 h-2.5 w-2.5" /> Locked
                            </Badge>
                          )}
                          {team.submission && (
                            <Badge variant="outline" className="text-[9px] px-1 py-0 border-emerald-800/70 text-emerald-300">
                              <FileCheck2 className="mr-0.5 h-2.5 w-2.5" /> Submitted
                            </Badge>
                          )}
                        </span>
                      </span>
                    </span>

                    <span className="flex items-center gap-1.5 text-xs text-zinc-300 min-w-0 pl-6 md:pl-0">
                      <span className="h-2 w-2 rounded-sm flex-shrink-0" style={{ backgroundColor: segment.color }} />
                      <span className="truncate" title={team.trackLabel}>
                        {team.trackLabel}
                      </span>
                    </span>

                    <span className="flex items-center gap-2 pl-6 md:pl-0" title={teamSizeLabel(team.memberCount)}>
                      <span className="flex gap-0.5" aria-hidden="true">
                        {Array.from({ length: team.maxMembers }, (_, i) => (
                          <span
                            key={i}
                            className={cn("h-2.5 w-2.5 rounded-sm", i < team.memberCount ? "bg-zinc-200" : "bg-zinc-800")}
                          />
                        ))}
                      </span>
                      <span className="text-xs tabular-nums text-zinc-300">
                        {team.memberCount}/{team.maxMembers}
                      </span>
                    </span>

                    <span className="text-xs text-zinc-400 truncate pl-6 md:pl-0">
                      {team.members.map((m) => m.participant.full_name).join(", ")}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-zinc-800/70 bg-zinc-900/30 px-3 py-4 sm:px-4 sm:pl-10">
                      <ul className="divide-y divide-zinc-800/70 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/60">
                        {team.members.map((member) => (
                          <li key={member.participant.id}>
                            <button
                              type="button"
                              onClick={() => onViewParticipant(member.participant)}
                              className="group grid w-full grid-cols-1 gap-1 px-3 py-2.5 text-left transition-colors hover:bg-zinc-900/70 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_auto] sm:items-center sm:gap-4"
                            >
                              <span className="min-w-0">
                                <span className="flex items-center gap-1.5">
                                  <span className="truncate text-sm font-medium text-zinc-100">
                                    {member.participant.full_name}
                                  </span>
                                  {member.role === "leader" && (
                                    <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full border border-amber-800/60 px-1.5 text-[10px] text-amber-300">
                                      <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                                      Leader
                                    </span>
                                  )}
                                </span>
                                <span className="block truncate text-xs text-zinc-500">{member.participant.email}</span>
                              </span>
                              <span className="min-w-0 text-xs">
                                <span className="block truncate text-zinc-300" title={member.participant.university}>
                                  {member.participant.university}
                                </span>
                                <span className="block truncate text-zinc-500">{member.participant.phone || "No phone"}</span>
                              </span>
                              <span className="flex items-center gap-2 text-xs text-zinc-500">
                                <span className="font-mono">{member.participant.registration_id}</span>
                                <ChevronRight className="h-4 w-4 text-zinc-700 transition-colors group-hover:text-zinc-300" />
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs">
                        <div className="flex gap-1.5">
                          <dt className="text-zinc-500">Created</dt>
                          <dd className="text-zinc-300">
                            {team.createdAt
                              ? new Date(team.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
                              : "Unknown"}
                          </dd>
                        </div>
                        {(team.pendingInvites ?? 0) > 0 && (
                          <div className="flex gap-1.5">
                            <dt className="text-zinc-500">Pending invites</dt>
                            <dd className="text-zinc-300 tabular-nums">{team.pendingInvites}</dd>
                          </div>
                        )}
                        {team.submission && (
                          <div className="flex min-w-0 gap-1.5">
                            <dt className="text-zinc-500">Project</dt>
                            <dd className="truncate text-zinc-300">{team.submission.project_title}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
