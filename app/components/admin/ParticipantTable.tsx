"use client";

import * as React from "react";
import {
  Search,
  X,
  Filter,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Crown,
} from "lucide-react";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  getPortalMembership,
  getTrackSegment,
  resolveTrackSegmentKey,
} from "@/app/lib/admin-teams";

export interface Registration {
  id: number;
  registration_id: string;
  full_name: string;
  email: string;
  college_email?: string | null;
  phone: string;
  university: string;
  degree: string;
  branch: string;
  year_of_study: string;
  graduation_year?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  hear_about?: string | null;
  is_ieee_member: boolean;
  is_ieee_cs_member: boolean;
  ieee_membership_number?: string | null;
  created_at: string;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

interface ParticipantTableProps {
  registrations: Registration[];
  onViewDetails: (participant: Registration) => void;
  onFilteredRegistrationsChange?: (filtered: Registration[]) => void;
  /** Team status filter to open with, e.g. "no-team" from an Overview shortcut. */
  initialTeamStatus?: TeamStatusFilter;
}

const MEMBERSHIP_OPTIONS = [
  { label: "Everyone", value: "all" },
  { label: "IEEE members", value: "ieee" },
  { label: "Non-members", value: "non-ieee" },
  { label: "IEEE CS members", value: "ieee-cs" },
] as const;

type MembershipFilter = (typeof MEMBERSHIP_OPTIONS)[number]["value"];

const TEAM_STATUS_OPTIONS = [
  { label: "Everyone", value: "all" },
  { label: "In a team", value: "in-team" },
  { label: "No team", value: "no-team" },
  { label: "Team leaders", value: "leaders" },
] as const;

export type TeamStatusFilter = (typeof TEAM_STATUS_OPTIONS)[number]["value"];

const YEAR_OPTIONS = ["1st Year", "2nd Year", "3rd Year", "4th Year", "Postgrad"];
const DEGREE_OPTIONS = ["B.Tech", "M.Tech", "BCA/MCA", "Other"];

function matchesYear(yearOfStudy: string, selected: string): boolean {
  const normalized = (yearOfStudy || "").toLowerCase();
  if (selected === "1st Year") return normalized.includes("1") || normalized.includes("first");
  if (selected === "2nd Year") return normalized.includes("2") || normalized.includes("second");
  if (selected === "3rd Year") return normalized.includes("3") || normalized.includes("third");
  if (selected === "4th Year") return normalized.includes("4") || normalized.includes("fourth") || normalized.includes("final");
  if (selected === "Postgrad") return normalized.includes("post") || normalized.includes("m.tech") || normalized.includes("mca") || normalized.includes("master");
  return false;
}

function matchesDegree(degreeStr: string, selected: string): boolean {
  const normalized = (degreeStr || "").toLowerCase();
  if (selected === "B.Tech") return normalized.includes("b.tech") || normalized.includes("btech") || normalized.includes("b.e");
  if (selected === "M.Tech") return normalized.includes("m.tech") || normalized.includes("mtech") || normalized.includes("m.e");
  if (selected === "BCA/MCA") return normalized.includes("bca") || normalized.includes("mca");
  if (selected === "Other") return !normalized.includes("tech") && !normalized.includes("bca") && !normalized.includes("mca") && !normalized.includes("b.e");
  return false;
}


const HEAD_CLASS = "h-9 normal-case tracking-normal text-[11px] font-medium text-zinc-500 whitespace-nowrap";

function triggerClass(active: boolean) {
  return cn(
    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-500",
    active
      ? "border-emerald-700/70 bg-emerald-950/40 text-emerald-200"
      : "border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
  );
}

function SingleSelectFilter<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ label: string; value: T }>;
  onChange: (value: T) => void;
}) {
  const active = value !== "all";
  const current = options.find((option) => option.value === value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={triggerClass(active)}>
        {active ? current?.label : label}
        <ChevronDown className="h-3.5 w-3.5 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[11rem]">
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as T)}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="text-xs">
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface MultiOption {
  value: string;
  count?: number;
}

function MultiSelectFilter({
  label,
  options,
  selected,
  onToggle,
  onClear,
  searchPlaceholder,
}: {
  label: string;
  options: MultiOption[];
  selected: string[];
  onToggle: (value: string) => void;
  onClear: () => void;
  searchPlaceholder?: string;
}) {
  const [query, setQuery] = React.useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const visible = normalizedQuery
    ? options.filter((option) => option.value.toLowerCase().includes(normalizedQuery))
    : options;
  const active = selected.length > 0;

  return (
    <DropdownMenu onOpenChange={(open) => !open && setQuery("")}>
      <DropdownMenuTrigger className={triggerClass(active)}>
        {label}
        {active && (
          <span className="rounded bg-emerald-500/20 px-1 text-[10px] font-semibold tabular-nums">
            {selected.length}
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className={cn("p-0", searchPlaceholder ? "w-80" : "min-w-[11rem]")}>
        {searchPlaceholder && (
          <div className="border-b border-zinc-800 p-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-8 text-xs"
            />
          </div>
        )}
        <div className="max-h-72 overflow-y-auto p-1">
          {visible.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-zinc-500">No matches</p>
          ) : (
            visible.map((option) => (
              <DropdownMenuCheckboxItem
                key={option.value}
                checked={selected.includes(option.value)}
                onCheckedChange={() => onToggle(option.value)}
                onSelect={(e) => e.preventDefault()}
                className="text-xs gap-2"
              >
                <span className="truncate flex-1" title={option.value}>
                  {option.value}
                </span>
                {option.count !== undefined && (
                  <span className="text-zinc-500 tabular-nums">{option.count}</span>
                )}
              </DropdownMenuCheckboxItem>
            ))
          )}
        </div>
        {active && (
          <>
            <DropdownMenuSeparator className="my-0" />
            <DropdownMenuItem onSelect={onClear} className="m-1 text-xs text-zinc-400">
              Clear {label.toLowerCase()} selection
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export default function ParticipantTable({
  registrations,
  onViewDetails,
  onFilteredRegistrationsChange,
  initialTeamStatus = "all",
}: ParticipantTableProps) {
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");

  const [membership, setMembership] = React.useState<MembershipFilter>("all");
  const [teamStatus, setTeamStatus] = React.useState<TeamStatusFilter>(initialTeamStatus);
  const [selectedYears, setSelectedYears] = React.useState<string[]>([]);
  const [selectedDegrees, setSelectedDegrees] = React.useState<string[]>([]);
  const [selectedColleges, setSelectedColleges] = React.useState<string[]>([]);

  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(25);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim().toLowerCase());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  // Colleges, most registrations first, so the long tail sits at the bottom of the menu.
  const collegeOptions = React.useMemo<MultiOption[]>(() => {
    const counts = new Map<string, number>();
    registrations.forEach((r) => {
      const name = (r.university || "").trim();
      if (name) counts.set(name, (counts.get(name) || 0) + 1);
    });
    return Array.from(counts, ([value, count]) => ({ value, count })).sort(
      (a, b) => b.count - a.count || a.value.localeCompare(b.value)
    );
  }, [registrations]);

  // Filtering engine
  const filteredRegistrations = React.useMemo(() => {
    return registrations.filter((r) => {
      // 1. Text Search across 7 key fields
      if (debouncedSearch) {
        const text = [
          r.registration_id,
          r.full_name,
          r.email,
          r.college_email || "",
          r.phone,
          r.university,
          r.branch,
          getPortalMembership(r)?.team.name || "",
          getPortalMembership(r)?.team.team_code || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!text.includes(debouncedSearch)) return false;
      }

      // Team status filter
      if (teamStatus !== "all") {
        const teamMembership = getPortalMembership(r);
        if (teamStatus === "in-team" && !teamMembership) return false;
        if (teamStatus === "no-team" && teamMembership) return false;
        if (teamStatus === "leaders" && teamMembership?.role !== "leader") return false;
      }

      // 2. Membership Filter
      if (membership === "ieee" && !r.is_ieee_member) return false;
      if (membership === "non-ieee" && r.is_ieee_member) return false;
      if (membership === "ieee-cs" && !r.is_ieee_cs_member) return false;

      // 3. Year of Study Multi-select
      if (selectedYears.length > 0) {
        const matched = selectedYears.some((year) => matchesYear(r.year_of_study, year));
        if (!matched) return false;
      }

      // 4. Degree Multi-select
      if (selectedDegrees.length > 0) {
        const matched = selectedDegrees.some((deg) => matchesDegree(r.degree, deg));
        if (!matched) return false;
      }

      // 5. College Multi-select
      if (selectedColleges.length > 0) {
        if (!selectedColleges.includes(r.university)) return false;
      }

      return true;
    });
  }, [
    registrations,
    debouncedSearch,
    membership,
    teamStatus,
    selectedYears,
    selectedDegrees,
    selectedColleges,
  ]);

  React.useEffect(() => {
    onFilteredRegistrationsChange?.(filteredRegistrations);
  }, [filteredRegistrations, onFilteredRegistrationsChange]);

  const resetFilters = React.useCallback(() => {
    setSearch("");
    setDebouncedSearch("");
    setMembership("all");
    setTeamStatus("all");
    setSelectedYears([]);
    setSelectedDegrees([]);
    setSelectedColleges([]);
    setPage(1);
  }, []);

  const hasActiveFilters =
    search !== "" ||
    membership !== "all" ||
    teamStatus !== "all" ||
    selectedYears.length > 0 ||
    selectedDegrees.length > 0 ||
    selectedColleges.length > 0;

  const toggleIn = (setter: React.Dispatch<React.SetStateAction<string[]>>) => (item: string) => {
    setter((prev) => (prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]));
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filteredRegistrations.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedRegistrations = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRegistrations.slice(start, start + pageSize);
  }, [filteredRegistrations, currentPage, pageSize]);
  const firstShown = filteredRegistrations.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastShown = Math.min(currentPage * pageSize, filteredRegistrations.length);

  return (
    <div className="space-y-3">
      {/* Toolbar: search, one row of filter menus, result count */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-xs">
          <Search className="absolute left-3 top-2 h-4 w-4 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, email, phone, college, team"
            aria-label="Search participants"
            className="h-8 pl-9 pr-8 text-xs"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-2 text-zinc-500 hover:text-zinc-200"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <SingleSelectFilter
            label="Team"
            value={teamStatus}
            options={TEAM_STATUS_OPTIONS}
            onChange={(value) => {
              setTeamStatus(value);
              setPage(1);
            }}
          />
          <SingleSelectFilter
            label="IEEE"
            value={membership}
            options={MEMBERSHIP_OPTIONS}
            onChange={(value) => {
              setMembership(value);
              setPage(1);
            }}
          />
          <MultiSelectFilter
            label="Year"
            options={YEAR_OPTIONS.map((value) => ({ value }))}
            selected={selectedYears}
            onToggle={toggleIn(setSelectedYears)}
            onClear={() => setSelectedYears([])}
          />
          <MultiSelectFilter
            label="Degree"
            options={DEGREE_OPTIONS.map((value) => ({ value }))}
            selected={selectedDegrees}
            onToggle={toggleIn(setSelectedDegrees)}
            onClear={() => setSelectedDegrees([])}
          />
          <MultiSelectFilter
            label="College"
            options={collegeOptions}
            selected={selectedColleges}
            onToggle={toggleIn(setSelectedColleges)}
            onClear={() => setSelectedColleges([])}
            searchPlaceholder={`Search ${collegeOptions.length} colleges`}
          />
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-8 px-2 text-xs text-zinc-400 hover:text-zinc-100"
            >
              <RotateCcw className="mr-1 h-3 w-3" />
              Reset
            </Button>
          )}
        </div>

        <p className="text-xs text-zinc-500 whitespace-nowrap lg:ml-auto">
          <span className="font-medium text-zinc-200 tabular-nums">{filteredRegistrations.length}</span>
          {filteredRegistrations.length === registrations.length ? " participants" : ` of ${registrations.length} participants`}
        </p>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 overflow-hidden">
        <Table>
          <TableHeader className="bg-zinc-900/60">
            <TableRow className="border-b border-zinc-800 hover:bg-transparent">
              <TableHead className={cn(HEAD_CLASS, "pl-4")}>ID</TableHead>
              <TableHead className={HEAD_CLASS}>Participant</TableHead>
              <TableHead className={HEAD_CLASS}>College</TableHead>
              <TableHead className={HEAD_CLASS}>Year</TableHead>
              <TableHead className={HEAD_CLASS}>Team</TableHead>
              <TableHead className={HEAD_CLASS}>IEEE</TableHead>
              <TableHead className={HEAD_CLASS}>Registered</TableHead>
              <TableHead className={cn(HEAD_CLASS, "w-8")}>
                <span className="sr-only">Open</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedRegistrations.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={8} className="h-44 text-center">
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <Filter className="h-7 w-7 text-zinc-600" />
                    <p className="text-sm font-medium text-zinc-300">No participants match</p>
                    <p className="text-xs text-zinc-500">Loosen the search or clear a filter.</p>
                    {hasActiveFilters && (
                      <Button variant="outline" size="sm" onClick={resetFilters} className="mt-2 text-xs">
                        Reset filters
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              paginatedRegistrations.map((reg) => {
                const teamMembership = getPortalMembership(reg);
                const segment = teamMembership
                  ? getTrackSegment(resolveTrackSegmentKey(teamMembership.team))
                  : null;
                return (
                  <TableRow
                    key={reg.id || reg.registration_id}
                    tabIndex={0}
                    onClick={() => onViewDetails(reg)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onViewDetails(reg);
                      }
                    }}
                    className="group cursor-pointer border-zinc-800/70 hover:bg-zinc-900/60 focus-visible:bg-zinc-900/80 focus-visible:outline-none"
                  >
                    <TableCell className="py-2.5 pl-4">
                      <span className="font-mono text-xs text-zinc-400 whitespace-nowrap">
                        {reg.registration_id}
                      </span>
                    </TableCell>

                    <TableCell className="py-2.5">
                      <div className="min-w-[170px] max-w-[240px]">
                        <p className="truncate text-sm font-medium text-zinc-100">{reg.full_name}</p>
                        <p className="truncate text-xs text-zinc-500" title={reg.email}>
                          {reg.email}
                        </p>
                      </div>
                    </TableCell>

                    <TableCell className="py-2.5">
                      <div className="min-w-[180px] max-w-[260px]">
                        <p className="truncate text-xs text-zinc-200" title={reg.university}>
                          {reg.university}
                        </p>
                        <p className="truncate text-xs text-zinc-500" title={reg.branch}>
                          {reg.branch}
                        </p>
                      </div>
                    </TableCell>

                    <TableCell className="py-2.5">
                      <div className="text-xs whitespace-nowrap">
                        <p className="text-zinc-300">{reg.year_of_study || "-"}</p>
                        <p className="text-zinc-500">{reg.degree || "-"}</p>
                      </div>
                    </TableCell>

                    <TableCell className="py-2.5">
                      {teamMembership && segment ? (
                        <div className="min-w-[150px] max-w-[210px]">
                          <p className="flex items-center gap-1.5 text-xs font-medium text-zinc-100">
                            <span className="truncate" title={teamMembership.team.name}>
                              {teamMembership.team.name}
                            </span>
                            {teamMembership.role === "leader" && (
                              <Crown className="h-3 w-3 flex-shrink-0 text-amber-400" aria-label="Team leader" />
                            )}
                          </p>
                          <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                            <span
                              className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
                              style={{ backgroundColor: segment.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{segment.shortLabel}</span>
                            <span className="flex-shrink-0 tabular-nums">
                              {teamMembership.team.member_count}/{teamMembership.team.max_members}
                            </span>
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-600">No team</span>
                      )}
                    </TableCell>

                    <TableCell className="py-2.5">
                      {reg.is_ieee_member || reg.is_ieee_cs_member ? (
                        <span className="inline-flex rounded-full border border-emerald-800/60 px-2 py-0.5 text-[11px] text-emerald-300 whitespace-nowrap">
                          {reg.is_ieee_cs_member ? "IEEE CS" : "Member"}
                        </span>
                      ) : (
                        <span className="text-xs text-zinc-600">No</span>
                      )}
                    </TableCell>

                    <TableCell className="py-2.5">
                      {reg.created_at ? (
                        <div className="text-xs whitespace-nowrap">
                          <p className="text-zinc-300">{formatDay(reg.created_at)}</p>
                          <p className="text-zinc-500">{formatTime(reg.created_at)}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-600">-</span>
                      )}
                    </TableCell>

                    <TableCell className="py-2.5 pr-3">
                      <ChevronRight className="h-4 w-4 text-zinc-700 transition-colors group-hover:text-zinc-300" />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        {filteredRegistrations.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-zinc-800 px-4 py-2.5 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex items-center gap-2">
              Rows per page
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-7 rounded-md border border-zinc-800 bg-zinc-900 px-1.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-zinc-500"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-3">
              <span className="tabular-nums">
                {firstShown}-{lastShown} of {filteredRegistrations.length}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-7 w-7 border-zinc-800"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 w-7 border-zinc-800"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
