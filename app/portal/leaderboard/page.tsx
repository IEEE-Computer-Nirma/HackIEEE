"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, ChevronLeft, ChevronRight, ExternalLink, Medal, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import PortalClosedNotice from "@/app/components/portal/PortalClosedNotice";
import { FIELD_CLASS, SELECT_TRIGGER_CLASS } from "@/app/components/portal/form-styles";
import { usePortal } from "@/app/components/portal/PortalProvider";
import {
  formatAgo,
  formatScore,
  groupTopTwo,
  pageWindow,
  rankWithin,
  SHOW_ML_LEADERBOARD,
  type LeaderboardEntry,
  type LeaderboardPayload,
  type RegionGroup,
  type RegionScope,
} from "@/app/lib/leaderboard-view";
import { KAGGLE_COMPETITION_URL, resolveSubmissionEligibility } from "@/app/lib/submission-eligibility";
import { cn } from "@/lib/utils";

const POLL_MS = 60_000;
const LATE_AFTER_MS = 5 * 60_000;
const PAGE_SIZE = 10;
const ALL = "all";

type View = "overall" | RegionScope;

const VIEWS: { id: View; label: string }[] = [
  { id: "overall", label: "Overall" },
  { id: "country", label: "Top 2 by country" },
  { id: "continent", label: "Top 2 by continent" },
  { id: "state", label: "Indian states" },
];

const EMPTY_FILTERS = { query: "", continent: ALL, country: ALL, state: ALL, city: ALL, size: ALL };
type Filters = typeof EMPTY_FILTERS;

/** Gold, silver and bronze for the first three places. */
const PLACE_STYLE = [
  { label: "1st", chip: "border-[#f8cf96]/55 bg-[#f8cf96]/12 text-[#f8cf96]", card: "border-[#f8cf96]/45", ink: "text-[#f8cf96]" },
  { label: "2nd", chip: "border-[#d4d9df]/45 bg-[#d4d9df]/8 text-[#d4d9df]", card: "border-[#d4d9df]/30", ink: "text-[#d4d9df]" },
  { label: "3rd", chip: "border-[#d9a074]/50 bg-[#d9a074]/10 text-[#d9a074]", card: "border-[#d9a074]/35", ink: "text-[#d9a074]" },
];

function useLeaderboard() {
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/portal/leaderboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error);
      setData(json as LeaderboardPayload);
      setError(null);
    } catch {
      setError("Could not load the leaderboard. Trying again on its own.");
    } finally {
      setNow(Date.now());
    }
  }, []);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    refresh();
    const poll = setInterval(refresh, POLL_MS);
    const clock = setInterval(() => setNow(Date.now()), 10_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  return { data, error, now };
}

function CodeChip({ code }: { code: string | null }) {
  if (!code) return null;
  return (
    <span className="inline-flex h-5 min-w-7 shrink-0 items-center justify-center rounded border border-[#4d3d28] bg-[#1d150e] px-1.5 font-mono text-[10px] tracking-wide text-[#f3e5ce]">
      {code}
    </span>
  );
}

function RankChip({ rank, position = rank }: { rank: number; position?: number }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg border px-1.5 font-mono text-[13px] font-medium",
        PLACE_STYLE[position - 1]?.chip ?? "border-[#3d301f] bg-[#130d09] text-[#bfa988]"
      )}
    >
      {rank}
    </span>
  );
}

function SyncStatus({ syncedAt, now }: { syncedAt: string; now: number }) {
  const late = now - new Date(syncedAt).getTime() > LATE_AFTER_MS;
  return (
    <div className="flex shrink-0 flex-col gap-1.5 sm:items-end">
      <span
        className={cn(
          "inline-flex h-7 items-center gap-2 self-start whitespace-nowrap rounded-full border px-3 text-xs sm:self-auto",
          late
            ? "border-[#e2822f]/40 bg-[#e2822f]/10 text-[#f0a868]"
            : "border-[#8fcf9a]/35 bg-[#8fcf9a]/10 text-[#8fcf9a]"
        )}
      >
        <span className={cn("h-1.5 w-1.5 rounded-full", late ? "bg-[#e2822f]" : "bg-[#8fcf9a]")} aria-hidden="true" />
        {late ? "Sync delayed" : "Live"}, updated {formatAgo(syncedAt, now)}
      </span>
      <span className="text-xs text-[#8f7f66]">
        {late ? "Kaggle is slow to answer. This is the last good copy." : "Refreshes every minute, no reload needed"}
      </span>
    </div>
  );
}

function NoticeCard({
  title,
  children,
  action,
  tone = "neutral",
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  tone?: "neutral" | "todo";
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:p-6",
        tone === "todo" ? "border-[#e2822f]/45" : "border-border"
      )}
    >
      {tone === "todo" && <AlertCircle className="h-5 w-5 shrink-0 text-[#e2822f]" aria-hidden="true" />}
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="mt-0.5 max-w-[72ch] text-[13px] leading-relaxed text-[#bfa988]">{children}</p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </section>
  );
}

const KaggleButton = ({ children, primary }: { children: React.ReactNode; primary?: boolean }) => (
  <Button asChild size="sm" variant={primary ? "default" : "outline"} className="h-9 rounded-lg">
    <a href={KAGGLE_COMPETITION_URL} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink className="h-3.5 w-3.5" />
    </a>
  </Button>
);

const KaggleIdsButton = ({ children }: { children: React.ReactNode }) => (
  <Button asChild size="sm" className="h-9 rounded-lg">
    <Link href="/portal/tracks#kaggle-verification">{children}</Link>
  </Button>
);

function YourStanding({ data, teamName, now }: { data: LeaderboardPayload; teamName: string; now: number }) {
  const { viewer, entries } = data;
  switch (viewer.kind) {
    case "unverified":
      return (
        <NoticeCard tone="todo" title={`${teamName} is not ranked yet`} action={<KaggleIdsButton>Verify Kaggle ID</KaggleIdsButton>}>
          Nobody on your team has a verified Kaggle ID, so we cannot tell which Kaggle entry is yours.
        </NoticeCard>
      );
    case "mixed":
      return (
        <NoticeCard tone="todo" title={`${teamName} is not ranked yet`} action={<KaggleIdsButton>See your team&apos;s IDs</KaggleIdsButton>}>
          Your Kaggle team includes{" "}
          <span className="font-mono text-foreground">{viewer.unknownUsernames.join(", ")}</span>, not verified as{" "}
          {viewer.unknownUsernames.length === 1 ? "a member" : "members"} of {teamName}. Everyone in the Kaggle team has
          to be on your HackIEEE team and verify their own ID.
        </NoticeCard>
      );
    case "no-entry":
      return (
        <NoticeCard
          title={`${teamName} has no Kaggle entry yet`}
          action={<KaggleButton primary>Submit on Kaggle</KaggleButton>}
        >
          Your Kaggle ID is verified. Make your first submission and your team shows up here within a few minutes.
        </NoticeCard>
      );
    case "ranked": {
      const me = entries[viewer.rank - 1];
      const ahead = entries[viewer.rank - 2];
      const places = [
        { scope: "country" as const, label: me.country, code: me.countryCode },
        { scope: "state" as const, label: me.state, code: null },
        { scope: "continent" as const, label: me.continent, code: null },
      ].filter((p) => p.label);
      return (
        <section className="rounded-2xl border border-[#f8cf96]/45 bg-card p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <div className="flex h-16 min-w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#f8cf96]/50 bg-[#f8cf96]/10 px-2">
                <span className="text-[11px] text-[#bfa988]">Rank</span>
                <span className="font-mono text-xl font-medium leading-tight text-[#f8cf96]">{me.rank}</span>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#8f7f66]">Your team</p>
                <h2 className="truncate text-lg font-semibold text-foreground">{me.name}</h2>
                <p className="text-[13px] text-[#bfa988]">
                  Score <span className="font-mono text-foreground">{formatScore(me.score)}</span>, {me.entries}{" "}
                  {me.entries === 1 ? "entry" : "entries"}, last one {formatAgo(me.lastEntryAt, now)}
                </p>
              </div>
            </div>
            <ul className="flex flex-wrap gap-2">
              {places.map((p) => (
                <li
                  key={p.scope}
                  className="inline-flex h-7 items-center gap-2 rounded-full border border-[#3d301f] px-3 text-xs text-[#d9c7a8]"
                >
                  <CodeChip code={p.code} />
                  <span>
                    <span className="font-mono text-foreground">#{rankWithin(entries, me, p.scope)}</span> in {p.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-5 flex flex-col gap-3 border-t border-[#2c2217] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-[#bfa988]">
              {!ahead ? (
                "You are leading. Every new submission counts towards keeping it."
              ) : ahead.score === me.score ? (
                <>Level with #{ahead.rank} {ahead.name}, who got there first.</>
              ) : (
                <>
                  <span className="font-mono text-[#f0a868]">{formatScore(Math.abs(ahead.score - me.score))}</span> behind
                  #{ahead.rank} {ahead.name}.
                </>
              )}
            </p>
            <KaggleButton>Open the challenge on Kaggle</KaggleButton>
          </div>
        </section>
      );
    }
  }
}

function Podium({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-3" aria-label="Top three teams">
      {entries.slice(0, 3).map((entry, i) => (
        <li key={entry.teamId} className={cn("rounded-2xl border bg-card p-5", PLACE_STYLE[i].card)}>
          <div className="flex items-center justify-between">
            <span
              className={cn(
                "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold",
                PLACE_STYLE[i].chip
              )}
            >
              <Medal className="h-3.5 w-3.5" aria-hidden="true" />
              {PLACE_STYLE[i].label}
            </span>
            <CodeChip code={entry.countryCode} />
          </div>
          <p className="mt-4 truncate text-base font-semibold text-foreground">{entry.name}</p>
          <p className="truncate text-xs text-[#8f7f66]">{entry.university}</p>
          <p className="mt-3 flex items-baseline justify-between gap-2">
            <span className={cn("font-mono text-xl", PLACE_STYLE[i].ink)}>{formatScore(entry.score)}</span>
            <span className="text-xs text-[#8f7f66]">
              {entry.entries} {entry.entries === 1 ? "entry" : "entries"}
            </span>
          </p>
        </li>
      ))}
    </ol>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const id = `leaderboard-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div className="min-w-0 space-y-1.5 max-lg:last:odd:col-span-2">
      <Label htmlFor={id} className="text-xs text-[#bfa988]">
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className={cn(SELECT_TRIGGER_CLASS, "w-full")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="portal-dune">
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function regionOptions(entries: LeaderboardEntry[], key: RegionScope, anyLabel: string) {
  const values = [...new Set(entries.flatMap((e) => e[key] ?? []))].sort((a, b) => a.localeCompare(b));
  return [{ value: ALL, label: anyLabel }, ...values.map((v) => ({ value: v, label: v }))];
}

/** Two countries can share a city name, so a city is identified together with its country. */
const cityId = (entry: LeaderboardEntry) => `${entry.countryCode}:${entry.city}`;

function cityOptions(entries: LeaderboardEntry[], withCountry: boolean) {
  const cities = new Map<string, string>();
  for (const e of entries) {
    if (e.city) cities.set(cityId(e), withCountry && e.countryCode ? `${e.city}, ${e.countryCode}` : e.city);
  }
  return [
    { value: ALL, label: "All cities" },
    ...[...cities].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
  ];
}

function matches(entry: LeaderboardEntry, f: Filters): boolean {
  const query = f.query.trim().toLowerCase();
  return (
    (!query || entry.name.toLowerCase().includes(query) || entry.university.toLowerCase().includes(query)) &&
    (f.continent === ALL || entry.continent === f.continent) &&
    (f.country === ALL || entry.country === f.country) &&
    (f.state === ALL || entry.state === f.state) &&
    (f.city === ALL || cityId(entry) === f.city) &&
    (f.size === ALL || entry.memberCount === Number(f.size))
  );
}

const sizeLabel = (n: number) => (n === 1 ? "Solo" : `${n} members`);

function YourTeamTag() {
  return (
    <span className="ml-2 inline-flex h-5 shrink-0 items-center rounded-full border border-[#f8cf96]/50 px-2 text-[11px] font-normal text-[#f8cf96]">
      Your team
    </span>
  );
}

function Standings({ rows, myTeamId, now }: { rows: LeaderboardEntry[]; myTeamId: string | null; now: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      {/* Phones: one compact row per team */}
      <ol className="divide-y divide-[#2c2217] md:hidden">
        {rows.map((r) => (
          <li
            key={r.teamId}
            className={cn("flex items-center gap-3 px-4 py-3", r.teamId === myTeamId && "bg-[#1f170f]")}
          >
            <RankChip rank={r.rank} />
            <div className="min-w-0 flex-1">
              <p className="flex min-w-0 items-center text-sm font-medium text-foreground">
                <span className="truncate">{r.name}</span>
                {r.teamId === myTeamId && <YourTeamTag />}
              </p>
              <p className="truncate text-xs text-[#8f7f66]">
                {[r.city, r.country, sizeLabel(r.memberCount)].filter(Boolean).join(", ")}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-mono text-sm text-foreground">{formatScore(r.score)}</p>
              <p className="text-xs text-[#8f7f66]">{formatAgo(r.lastEntryAt, now)}</p>
            </div>
          </li>
        ))}
      </ol>

      <table className="hidden w-full table-fixed text-left md:table">
        <thead className="border-b border-[#2c2217] bg-[#130d09] text-xs text-[#8f7f66]">
          <tr>
            <th scope="col" className="w-20 px-5 py-3 font-medium">Rank</th>
            <th scope="col" className="px-3 py-3 font-medium">Team</th>
            <th scope="col" className="w-44 px-3 py-3 font-medium">Region</th>
            <th scope="col" className="w-24 px-3 py-3 text-right font-medium">Score</th>
            <th scope="col" className="w-20 px-3 py-3 text-right font-medium">Entries</th>
            <th scope="col" className="w-28 px-5 py-3 text-right font-medium">Last entry</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#2c2217]">
          {rows.map((r) => (
            <tr key={r.teamId} className={r.teamId === myTeamId ? "bg-[#1f170f]" : undefined}>
              <td className="px-5 py-3">
                <RankChip rank={r.rank} />
              </td>
              <th scope="row" className="px-3 py-3 font-normal">
                <p className="flex min-w-0 items-center text-sm font-medium text-foreground">
                  <span className="truncate">{r.name}</span>
                  {r.teamId === myTeamId && <YourTeamTag />}
                </p>
                <p className="truncate text-xs text-[#8f7f66]">
                  {[r.university, sizeLabel(r.memberCount)].filter(Boolean).join(", ")}
                </p>
              </th>
              <td className="px-3 py-3">
                <span className="flex min-w-0 items-center gap-2 text-xs text-[#bfa988]">
                  <CodeChip code={r.countryCode} />
                  <span className="min-w-0">
                    <span className="block truncate">{r.city ?? r.state ?? r.country ?? "Not given"}</span>
                    {r.city && <span className="block truncate text-[#8f7f66]">{r.state ?? r.country}</span>}
                  </span>
                </span>
              </td>
              <td className="px-3 py-3 text-right font-mono text-sm text-foreground">{formatScore(r.score)}</td>
              <td className="px-3 py-3 text-right font-mono text-[13px] text-[#bfa988]">{r.entries}</td>
              <td className="px-5 py-3 text-right text-xs text-[#bfa988]">{formatAgo(r.lastEntryAt, now)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  const base =
    "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 font-mono text-xs disabled:cursor-not-allowed disabled:opacity-40";
  const idle = "border-[#3d301f] text-[#bfa988] enabled:hover:border-[#4d3d28] enabled:hover:text-foreground";
  return (
    <nav aria-label="Leaderboard pages" className="flex items-center gap-1.5">
      <button type="button" aria-label="Previous page" className={cn(base, idle)} disabled={page === 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft className="h-3.5 w-3.5" />
      </button>
      {pageWindow(page, pages).map((n, i) =>
        n === null ? (
          <span key={`gap-${i}`} className="px-1 text-xs text-[#8f7f66]" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={n}
            type="button"
            aria-label={`Page ${n}`}
            aria-current={n === page ? "page" : undefined}
            className={cn(base, n === page ? "border-[#f8cf96] bg-[#f8cf96] text-[#1e140a]" : idle)}
            onClick={() => onPage(n)}
          >
            {n}
          </button>
        )
      )}
      <button type="button" aria-label="Next page" className={cn(base, idle)} disabled={page === pages} onClick={() => onPage(page + 1)}>
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </nav>
  );
}

function RegionCard({ group, total, onOpen }: { group: RegionGroup; total: number; onOpen: () => void }) {
  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
          <CodeChip code={group.code} />
          <span className="truncate">{group.label}</span>
        </h3>
        <span className="shrink-0 text-xs text-[#8f7f66]">
          {group.count} {group.count === 1 ? "team" : "teams"}
        </span>
      </div>
      <div className="mt-3 h-1 rounded-full bg-[#2c2217]" aria-hidden="true">
        <div className="h-1 rounded-full bg-[#e2822f]" style={{ width: `${Math.max(3, (group.count / total) * 100)}%` }} />
      </div>
      <ol className="mt-4 flex-1 space-y-2">
        {group.top.map((entry, i) => (
          <li key={entry.teamId} className="flex items-center gap-3 rounded-xl border border-[#2c2217] bg-[#130d09] p-3">
            <RankChip rank={i + 1} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-foreground">{entry.name}</p>
              <p className="text-xs text-[#8f7f66]">#{entry.rank} overall</p>
            </div>
            <span className={cn("font-mono text-[13px]", PLACE_STYLE[i].ink)}>{formatScore(entry.score)}</span>
          </li>
        ))}
        {group.top.length === 1 && (
          <li className="rounded-xl border border-dashed border-[#3d301f] p-3 text-xs text-[#8f7f66]">
            Second place is open
          </li>
        )}
      </ol>
      <Button type="button" size="sm" variant="outline" className="mt-4 h-8 rounded-lg" onClick={onOpen}>
        See all teams
      </Button>
    </section>
  );
}

function LoadingState() {
  return (
    <div className="space-y-4" aria-label="Loading the leaderboard">
      <Skeleton className="h-28 rounded-2xl bg-[#1a140e]" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-2xl bg-[#1a140e]" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl bg-[#1a140e]" />
    </div>
  );
}

/** The page belongs to ML teams. Anyone else who opens the link is told where to go instead. */
export default function LeaderboardPage() {
  const { portalData } = usePortal();
  const team = portalData?.team;
  const track = resolveSubmissionEligibility({
    trackSlug: team?.track?.slug,
    requiresKaggle: team?.track?.requires_kaggle,
    trackPreference: team?.track_preference,
    devTheme: team?.dev_theme,
  }).kind;

  if (!SHOW_ML_LEADERBOARD) {
    return (
      <PortalClosedNotice
        title="This page is not open"
        description="Machine Learning teams submit and see their score on Kaggle."
      />
    );
  }
  if (team && track === "ml") return <MlLeaderboard teamName={team.name} />;

  const rule = "The leaderboard opens once your team is on the Machine Learning track.";
  if (!team) {
    return <PortalClosedNotice title="Leaderboard is for ML teams" description={`${rule} You are not on a team yet.`} />;
  }
  if (track === "no-track") {
    return (
      <PortalClosedNotice
        title="Leaderboard is for ML teams"
        description={`${rule} ${team.name} has not chosen a track yet.`}
        action={{ href: "/portal/tracks", label: "Go to Tracks" }}
      />
    );
  }
  return (
    <PortalClosedNotice
      title="Leaderboard is for ML teams"
      description={`${team.name} is on the Software Engineering track, so its project goes on the Submissions page.`}
      action={{ href: "/portal/submissions", label: "Go to Submissions" }}
    />
  );
}

function MlLeaderboard({ teamName }: { teamName: string }) {
  const { data, error, now } = useLeaderboard();
  const [view, setView] = useState<View>("overall");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  const entries = useMemo(() => data?.entries ?? [], [data]);
  const filtered = useMemo(() => entries.filter((e) => matches(e, filters)), [entries, filters]);
  const groups = useMemo(() => (view === "overall" ? [] : groupTopTwo(entries, view)), [entries, view]);

  const hasFilters = Object.entries(filters).some(([key, value]) => value !== EMPTY_FILTERS[key as keyof Filters]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const rows = filtered.slice(firstIndex, firstIndex + PAGE_SIZE);

  const updateFilters = (patch: Partial<Filters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  const openRegion = (scope: RegionScope, label: string) => {
    setFilters({ ...EMPTY_FILTERS, [scope]: label, ...(scope === "state" ? { country: "India" } : {}) });
    setPage(1);
    setView("overall");
  };

  const count = (key: "country" | "continent") => new Set(entries.flatMap((e) => e[key] ?? [])).size;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Leaderboard</h1>
          <p className="mt-1 max-w-[62ch] text-sm text-muted-foreground">
            Live standings of the ML challenge on Kaggle. Only HackIEEE teams on the Machine Learning track with verified
            Kaggle IDs are ranked.
          </p>
        </div>
        {data?.syncedAt && <SyncStatus syncedAt={data.syncedAt} now={now} />}
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-[#e2822f]/35 bg-[#e2822f]/10 px-4 py-3 text-[13px] text-[#f0a868]">
          {error}
        </p>
      )}

      {!data ? (
        error ? null : <LoadingState />
      ) : (
        <>
          <YourStanding data={data} teamName={teamName} now={now} />

          {!data.available ? (
            <NoticeCard title="Kaggle cannot be reached right now">
              Standings appear here as soon as Kaggle answers. This page keeps trying on its own.
            </NoticeCard>
          ) : entries.length === 0 ? (
            <NoticeCard title="No team is ranked yet">
              Teams appear here once they have verified their Kaggle IDs and made a submission on Kaggle.
            </NoticeCard>
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  { label: "Ranked teams", value: entries.length },
                  { label: "Countries", value: count("country") },
                  { label: "Continents", value: count("continent") },
                  { label: "Top score", value: formatScore(entries[0].score), highlight: true },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-2xl border border-border bg-card px-5 py-4">
                    <dt className="text-xs text-[#8f7f66]">{stat.label}</dt>
                    <dd className={cn("mt-1 font-mono text-xl", stat.highlight ? "text-[#f8cf96]" : "text-foreground")}>
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div
                  role="group"
                  aria-label="Leaderboard view"
                  className="grid grid-cols-2 gap-1 rounded-xl border border-[#2c2217] bg-[#130d09] p-1 sm:inline-flex"
                >
                  {VIEWS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={view === v.id}
                      onClick={() => setView(v.id)}
                      className={cn(
                        "h-9 rounded-lg border px-3 text-[13px] font-medium",
                        view === v.id
                          ? "border-[#4d3d28] bg-[#1f160e] text-[#f8cf96]"
                          : "border-transparent text-[#bfa988] hover:text-foreground"
                      )}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#8f7f66] lg:max-w-[44ch] lg:text-right">
                  A team belongs to the region most of its members are from. A tie goes to the leader&apos;s.
                </p>
              </div>

              {view === "overall" ? (
                <div className="space-y-4">
                  {entries.length > 3 && !hasFilters && <Podium entries={entries} />}

                  <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="leaderboard-search" className="text-xs text-[#bfa988]">
                        Search
                      </Label>
                      <div className="relative">
                        <Search
                          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8f7f66]"
                          aria-hidden="true"
                        />
                        <Input
                          id="leaderboard-search"
                          type="search"
                          placeholder="Team or university"
                          value={filters.query}
                          onChange={(e) => updateFilters({ query: e.target.value })}
                          className={cn(FIELD_CLASS, "pl-9")}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
                      <FilterSelect
                        label="Continent"
                        value={filters.continent}
                        options={regionOptions(entries, "continent", "All continents")}
                        onChange={(continent) => updateFilters({ continent, country: ALL, state: ALL, city: ALL })}
                      />
                      <FilterSelect
                        label="Country"
                        value={filters.country}
                        options={regionOptions(
                          entries.filter((e) => filters.continent === ALL || e.continent === filters.continent),
                          "country",
                          "All countries"
                        )}
                        onChange={(country) => updateFilters({ country, state: ALL, city: ALL })}
                      />
                      {filters.country === "India" && (
                        <FilterSelect
                          label="State"
                          value={filters.state}
                          options={regionOptions(entries, "state", "All states")}
                          onChange={(state) => updateFilters({ state, city: ALL })}
                        />
                      )}
                      <FilterSelect
                        label="City"
                        value={filters.city}
                        options={cityOptions(
                          entries.filter((e) => matches(e, { ...EMPTY_FILTERS, continent: filters.continent, country: filters.country, state: filters.state })),
                          filters.country === ALL
                        )}
                        onChange={(city) => updateFilters({ city })}
                      />
                      <FilterSelect
                        label="Team size"
                        value={filters.size}
                        options={[
                          { value: ALL, label: "Any size" },
                          ...[1, 2, 3, 4].map((n) => ({ value: String(n), label: sizeLabel(n) })),
                        ]}
                        onChange={(size) => updateFilters({ size })}
                      />
                    </div>
                  </div>

                  {rows.length > 0 ? (
                    <Standings rows={rows} myTeamId={data.viewer.teamId} now={now} />
                  ) : (
                    <p className="rounded-2xl border border-dashed border-[#3d301f] px-4 py-10 text-center text-[13px] text-[#bfa988]">
                      No ranked team matches these filters.
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="flex items-center gap-3 text-xs text-[#8f7f66]">
                      <span aria-live="polite">
                        {rows.length > 0
                          ? `Showing ${firstIndex + 1} to ${firstIndex + rows.length} of ${filtered.length}`
                          : "Showing 0"}
                      </span>
                      {hasFilters && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-lg"
                          onClick={() => {
                            setFilters(EMPTY_FILTERS);
                            setPage(1);
                          }}
                        >
                          Clear filters
                        </Button>
                      )}
                    </p>
                    {pages > 1 && <Pagination page={currentPage} pages={pages} onPage={setPage} />}
                  </div>
                </div>
              ) : groups.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {groups.map((group) => (
                    <RegionCard
                      key={group.label}
                      group={group}
                      total={entries.length}
                      onOpen={() => openRegion(view, group.label)}
                    />
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-[#3d301f] px-4 py-10 text-center text-[13px] text-[#bfa988]">
                  No ranked team from {view === "state" ? "an Indian state" : `a known ${view}`} yet.
                </p>
              )}

              <p className="text-xs leading-relaxed text-[#8f7f66]">
                Scores come from Kaggle&apos;s public leaderboard and can change until the challenge closes.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
