"use client";

import * as React from "react";
import { ArrowUpRight, CheckCircle2, ChevronRight, Compass, Layers, User, UserX } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  MAX_TEAM_SIZE,
  buildAdminTeams,
  getTrackSegment,
  summarizeTeams,
  teamSizeName,
  type TeamLockFilter,
  type TeamSizeFilter,
  type TrackSegmentKey,
} from "@/app/lib/admin-teams";
import type { Registration, TeamStatusFilter } from "./ParticipantTable";
import type { TeamsViewPreset } from "./TeamsOverview";

interface AdminOverviewProps {
  registrations: Registration[];
  loading: boolean;
  /** Time of the last roster sync; anchors "today" and "last 7 days". */
  syncedAt: Date | null;
  onOpenTeams: (preset: TeamsViewPreset) => void;
  onOpenDirectory: (teamStatus: TeamStatusFilter) => void;
}

/** Always listed so a track or theme with no teams still shows as 0 when planning panels. */
const CORE_SEGMENTS: TrackSegmentKey[] = ["ml", "swe-healthcare", "swe-sustainability", "swe-fintech"];
/** Track table columns; "Submitted" drops below the sm breakpoint so names keep room. */
const TRACK_GRID =
  "grid grid-cols-[minmax(0,1fr)_2.75rem_2.75rem] sm:grid-cols-[minmax(0,1fr)_3.5rem_3.5rem_4.5rem]";
/** Locked = private or full, not locked = public. Used for the bars and their column headings. */
const LOCKED_COLOR = "#10b981";
const OPEN_COLOR = "#71717a";
const SIZE_GRID = "grid grid-cols-[2.5rem_minmax(0,1fr)_3.5rem_4.25rem_2.75rem] items-center gap-2";
const DAY_MS = 24 * 60 * 60 * 1000;

const sentenceCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const formatNumber = (value: number) => value.toLocaleString("en-IN");
const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function Panel({
  title,
  description,
  className,
  children,
}: {
  title: string;
  description?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-5", className)}>
      <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
      {description && <p className="mt-0.5 text-xs text-zinc-400">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function StatTile({
  label,
  value,
  suffix,
  detail,
  meter,
}: {
  label: string;
  value: number;
  suffix?: string;
  detail?: string;
  meter?: number;
}) {
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 flex flex-col">
      <span className="text-xs text-zinc-400">{label}</span>
      <span className="mt-2 flex items-baseline gap-1.5">
        <span className="text-3xl font-semibold tracking-tight text-zinc-50">{formatNumber(value)}</span>
        {suffix && <span className="text-sm text-zinc-500">{suffix}</span>}
      </span>
      {meter !== undefined && (
        <span
          className="mt-3 h-1.5 w-full rounded-full bg-emerald-950/70 overflow-hidden"
          role="meter"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={meter}
        >
          <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${meter}%` }} />
        </span>
      )}
      {detail && <span className="mt-auto pt-3 text-xs text-zinc-400">{detail}</span>}
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-6 animate-pulse" aria-busy="true" aria-label="Loading overview">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-32 rounded-xl border border-zinc-800/80 bg-zinc-900/40" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-6">
        <div className="h-80 rounded-xl border border-zinc-800/80 bg-zinc-900/40 lg:col-span-3" />
        <div className="h-80 rounded-xl border border-zinc-800/80 bg-zinc-900/40 lg:col-span-2" />
      </div>
    </div>
  );
}

export default function AdminOverview({
  registrations,
  loading,
  syncedAt,
  onOpenTeams,
  onOpenDirectory,
}: AdminOverviewProps) {
  const teams = React.useMemo(() => buildAdminTeams(registrations), [registrations]);
  const summary = React.useMemo(() => summarizeTeams(teams, registrations.length), [teams, registrations.length]);

  const recentSignups = React.useMemo(() => {
    if (!syncedAt) return null;
    const syncedMs = syncedAt.getTime();
    const startOfDay = new Date(syncedAt.getFullYear(), syncedAt.getMonth(), syncedAt.getDate()).getTime();
    let today = 0;
    let week = 0;
    for (const registration of registrations) {
      const created = registration.created_at ? new Date(registration.created_at).getTime() : 0;
      if (created >= startOfDay) today += 1;
      if (created >= syncedMs - 7 * DAY_MS) week += 1;
    }
    return { today, week };
  }, [registrations, syncedAt]);

  const newestTeams = React.useMemo(
    () =>
      [...teams]
        .filter((team) => team.createdAt)
        .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
        .slice(0, 6),
    [teams]
  );

  if (loading && registrations.length === 0) return <OverviewSkeleton />;

  const total = registrations.length;
  const segmentCounts = new Map(summary.segments.map((row) => [row.segment.key, row]));
  const segmentRow = (key: TrackSegmentKey) =>
    segmentCounts.get(key) ?? { segment: getTrackSegment(key), teams: 0, participants: 0, fullTeams: 0, submissions: 0 };
  const extraSegments = summary.segments
    .map((row) => row.segment.key)
    .filter((key) => !CORE_SEGMENTS.includes(key));
  const sweRows = (["swe-healthcare", "swe-sustainability", "swe-fintech"] as TrackSegmentKey[]).concat(
    extraSegments.filter((key) => key === "swe-pending")
  );
  const tailRows = extraSegments.filter((key) => key !== "swe-pending");
  const largestBucket = Math.max(1, ...summary.sizeBuckets.map((bucket) => bucket.total));

  const attention = [
    {
      count: summary.participantsWithoutTeam,
      icon: UserX,
      title: `${formatNumber(summary.participantsWithoutTeam)} ${summary.participantsWithoutTeam === 1 ? "participant has" : "participants have"} no team`,
      body: "Registered, but not in any team yet.",
      action: () => onOpenDirectory("no-team"),
    },
    {
      count: summary.soloTeams,
      icon: User,
      title: `${formatNumber(summary.soloTeams)} solo ${summary.soloTeams === 1 ? "team" : "teams"}`,
      body: "One member only. They can take teammates or merge.",
      action: () => onOpenTeams({ size: "1" }),
    },
    {
      count: segmentRow("swe-pending").teams,
      icon: Layers,
      title: `${formatNumber(segmentRow("swe-pending").teams)} SWE ${segmentRow("swe-pending").teams === 1 ? "team has" : "teams have"} no theme`,
      body: "Picked SWE but not Healthcare, Sustainability or FinTech.",
      action: () => onOpenTeams({ track: "swe-pending" }),
    },
    {
      count: segmentRow("none").teams,
      icon: Compass,
      title: `${formatNumber(segmentRow("none").teams)} ${segmentRow("none").teams === 1 ? "team has" : "teams have"} no track`,
      body: "Not counted in any judging panel yet.",
      action: () => onOpenTeams({ track: "none" }),
    },
  ].filter((item) => item.count > 0);

  const renderTrackRow = (key: TrackSegmentKey, nested = false) => {
    const row = segmentRow(key);
    return (
      <li key={key}>
        <button
          type="button"
          onClick={() => onOpenTeams({ track: key })}
          className={cn(TRACK_GRID, "group w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-zinc-800/50 transition-colors")}
        >
          <span className={cn("flex items-center gap-2 min-w-0", nested && "pl-3 sm:pl-4")}>
            <span className="h-2.5 w-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: row.segment.color }} />
            <span className="truncate text-zinc-200" title={row.segment.label}>
              {nested ? sentenceCase(row.segment.label.replace("SWE: ", "")) : row.segment.label}
            </span>
          </span>
          <span className={cn("text-right tabular-nums", row.teams ? "text-zinc-100" : "text-zinc-600")}>{row.teams}</span>
          <span className={cn("text-right tabular-nums", row.participants ? "text-zinc-300" : "text-zinc-600")}>
            {row.participants}
          </span>
          <span className={cn("hidden sm:block text-right tabular-nums", row.submissions ? "text-zinc-300" : "text-zinc-600")}>
            {row.segment.group === "SWE" ? row.submissions : row.segment.group === "ML" ? "Kaggle" : "-"}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6 animate-in fade-in-0 duration-200">
      {/* ── Headline numbers ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatTile
          label="Registered"
          value={total}
          detail={
            recentSignups
              ? `+${formatNumber(recentSignups.today)} today, +${formatNumber(recentSignups.week)} in 7 days`
              : undefined
          }
        />
        <StatTile
          label="In a team"
          value={summary.participantsInTeams}
          suffix={`${percent(summary.participantsInTeams, total)}%`}
          meter={percent(summary.participantsInTeams, total)}
          detail={`${formatNumber(summary.participantsWithoutTeam)} still without a team`}
        />
        <StatTile
          label="Teams formed"
          value={summary.totalTeams}
          detail={`${formatNumber(summary.fullTeams)} full, ${formatNumber(summary.soloTeams)} solo`}
        />
        <StatTile
          label="SWE projects submitted"
          value={summary.submissions}
          suffix={`of ${formatNumber(summary.portalSubmitters)}`}
          detail="ML teams submit on Kaggle"
        />
      </div>

      {/* ── Tracks and sizes ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-6">
        <Panel
          title="Tracks and SWE themes"
          description="Teams per track. This is the judging load for each panel."
          className="lg:col-span-3"
        >
          {summary.totalTeams > 0 && (
            <div className="mb-4 flex h-2 w-full gap-[2px] overflow-hidden rounded-full" aria-hidden="true">
              {summary.segments.map((row) => (
                <span
                  key={row.segment.key}
                  className="h-full first:rounded-l-full last:rounded-r-full"
                  style={{ width: `${(row.teams / summary.totalTeams) * 100}%`, backgroundColor: row.segment.color }}
                  title={`${row.segment.label}: ${row.teams} teams (${percent(row.teams, summary.totalTeams)}%)`}
                />
              ))}
            </div>
          )}
          <div className={cn(TRACK_GRID, "gap-2 px-2 pb-1.5 text-[11px] text-zinc-500 border-b border-zinc-800/80")}>
            <span>Track</span>
            <span className="text-right">Teams</span>
            <span className="text-right">People</span>
            <span className="hidden sm:block text-right">Submitted</span>
          </div>
          <ul className="mt-1">
            {renderTrackRow("ml")}
            <li>
              <button
                type="button"
                onClick={() => onOpenTeams({ track: "group:SWE" })}
                className={cn(
                  TRACK_GRID,
                  "w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium hover:bg-zinc-800/50 transition-colors"
                )}
              >
                <span className="text-zinc-100">Software Engineering</span>
                <span className="text-right tabular-nums text-zinc-100">{summary.groups.SWE.teams}</span>
                <span className="text-right tabular-nums text-zinc-300">{summary.groups.SWE.participants}</span>
                <span className="hidden sm:block text-right tabular-nums text-zinc-300">{summary.groups.SWE.submissions}</span>
              </button>
              <ul>{sweRows.map((key) => renderTrackRow(key, true))}</ul>
            </li>
            {tailRows.map((key) => renderTrackRow(key))}
          </ul>
        </Panel>

        <Panel
          title="Team sizes: locked or not"
          description="Locked means the team is private or full. Not locked means it is public and still open to join requests."
          className="lg:col-span-2"
        >
          <div className={cn(SIZE_GRID, "px-2 pb-1.5 text-[11px] text-zinc-400 border-b border-zinc-800/80")}>
            <span className="col-span-2">Team</span>
            <span className="flex items-center justify-end gap-1">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: LOCKED_COLOR }} />
              Locked
            </span>
            <span className="flex items-center justify-end gap-1 whitespace-nowrap">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: OPEN_COLOR }} />
              Not locked
            </span>
            <span className="text-right">Teams</span>
          </div>
          <ul className="mt-1">
            {summary.sizeBuckets.map((bucket) => {
              const name = teamSizeName(bucket.size);
              const size: TeamSizeFilter = bucket.size >= MAX_TEAM_SIZE ? "full" : (String(bucket.size) as "1" | "2" | "3");
              const open = bucket.total - bucket.locked;
              const count = (value: number, lock: TeamLockFilter, label: string) => (
                <button
                  type="button"
                  onClick={() => onOpenTeams({ size, lock })}
                  aria-label={`${name}, ${label}: ${value} teams`}
                  className={cn(
                    "rounded-md px-1.5 py-1.5 text-right tabular-nums hover:bg-zinc-800 transition-colors",
                    value ? "text-zinc-100" : "text-zinc-600"
                  )}
                >
                  {value}
                </button>
              );
              return (
                <li key={bucket.size} className={cn(SIZE_GRID, "px-2 py-1 text-sm")}>
                  <span className="text-zinc-200">{name}</span>
                  <span
                    className="flex h-3 w-full gap-[2px]"
                    title={`${name}: ${bucket.locked} locked, ${open} not locked`}
                    aria-hidden="true"
                  >
                    {[
                      { value: bucket.locked, color: LOCKED_COLOR },
                      { value: open, color: OPEN_COLOR },
                    ].map(
                      (part) =>
                        part.value > 0 && (
                          <span
                            key={part.color}
                            className="h-full last:rounded-r"
                            style={{ width: `${(part.value / largestBucket) * 100}%`, backgroundColor: part.color }}
                          />
                        )
                    )}
                  </span>
                  {count(bucket.locked, "locked", "locked")}
                  {count(open, "open", "not locked")}
                  {count(bucket.total, "all", "all")}
                </li>
              );
            })}
            <li className={cn(SIZE_GRID, "mt-1 border-t border-zinc-800/80 px-2 pt-2.5 text-sm font-medium tabular-nums text-zinc-100")}>
              <span className="col-span-2">All teams</span>
              <span className="px-1.5 text-right">{summary.lockedTeams}</span>
              <span className="px-1.5 text-right">{summary.totalTeams - summary.lockedTeams}</span>
              <span className="px-1.5 text-right">{summary.totalTeams}</span>
            </li>
          </ul>
          <p className="mt-4 text-xs text-zinc-400">
            {summary.totalTeams > 0
              ? `${percent(summary.lockedTeams, summary.totalTeams)}% of teams are locked. Select a number to see those teams.`
              : "No teams have been created yet."}
          </p>
        </Panel>
      </div>

      {/* ── Follow-ups ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-6">
        <Panel title="Needs attention" className="lg:col-span-2">
          {attention.length === 0 ? (
            <div className="flex items-start gap-3 rounded-lg bg-zinc-950/50 p-3 text-sm text-zinc-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-400" />
              Every registrant is in a team, and every team has a track and theme.
            </div>
          ) : (
            <ul className="space-y-1">
              {attention.map((item) => (
                <li key={item.title}>
                  <button
                    type="button"
                    onClick={item.action}
                    className="group w-full flex items-start gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-zinc-800/50 transition-colors"
                  >
                    <item.icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-400" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium text-zinc-100">{item.title}</span>
                      <span className="block text-xs text-zinc-400">{item.body}</span>
                    </span>
                    <ChevronRight className="mt-0.5 h-4 w-4 flex-shrink-0 text-zinc-600 group-hover:text-zinc-300" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Newest teams" className="lg:col-span-3">
          {newestTeams.length === 0 ? (
            <p className="text-sm text-zinc-500">No teams have been created yet.</p>
          ) : (
            <ul className="space-y-0.5">
              {newestTeams.map((team) => {
                const segment = getTrackSegment(team.segment);
                return (
                  <li key={team.id}>
                    <button
                      type="button"
                      onClick={() => onOpenTeams({ search: team.code })}
                      className="group w-full grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_2.5rem_auto] sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_2.5rem_7.5rem] items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-zinc-800/50 transition-colors"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-zinc-100" title={team.name}>
                          {team.name}
                        </span>
                        <span className="block font-mono text-[11px] text-zinc-500">{team.code}</span>
                      </span>
                      <span className="flex items-center gap-1.5 min-w-0 text-xs text-zinc-300">
                        <span className="h-2 w-2 rounded-sm flex-shrink-0" style={{ backgroundColor: segment.color }} />
                        <span className="truncate" title={team.trackLabel}>
                          {segment.shortLabel}
                        </span>
                      </span>
                      <span className="text-right text-xs tabular-nums text-zinc-300">
                        {team.memberCount}/{team.maxMembers}
                      </span>
                      <span className="hidden sm:block text-right text-xs text-zinc-500">
                        {new Date(team.createdAt!).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <ArrowUpRight className="sm:hidden h-3.5 w-3.5 text-zinc-600" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
