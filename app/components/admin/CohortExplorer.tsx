"use client";

import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  EXPLORER_MODES,
  buildCohortTree,
  findCohortPath,
  type CohortNode,
  type CohortParticipant,
  type ExplorerMode,
} from "@/app/lib/admin-cohorts";

interface CohortExplorerProps {
  registrations: CohortParticipant[];
}

type SortKey = "people" | "team-rate";

const SIZE = 320;
const CENTER = SIZE / 2;
const INNER = [62, 112] as const;
const OUTER = [115, 150] as const;
const GAP = 0.006; // radians between arcs
const LIST_LIMIT = 8;

/** Ring fills: neutral by default, emerald for the one item in focus (spotlight). */
const FILL = {
  inner: "#a1a1aa",
  outer: "#52525b",
  highlight: "#10b981",
  surface: "#151518",
} as const;

function arcPath(r0: number, r1: number, a0: number, a1: number) {
  const sweep = Math.min(a1 - a0, Math.PI * 2 - 0.0001);
  const s = a0 - Math.PI / 2;
  const e = s + sweep;
  const large = sweep > Math.PI ? 1 : 0;
  const p = (r: number, a: number) => `${CENTER + r * Math.cos(a)} ${CENTER + r * Math.sin(a)}`;
  return `M ${p(r1, s)} A ${r1} ${r1} 0 ${large} 1 ${p(r1, e)} L ${p(r0, e)} A ${r0} ${r0} 0 ${large} 0 ${p(r0, s)} Z`;
}

interface Arc {
  node: CohortNode;
  parent: CohortNode | null;
  a0: number;
  a1: number;
}

function layoutArcs(focus: CohortNode): { inner: Arc[]; outer: Arc[] } {
  const inner: Arc[] = [];
  const outer: Arc[] = [];
  if (!focus.people) return { inner, outer };
  let angle = 0;
  for (const child of focus.children) {
    const span = (child.people / focus.people) * Math.PI * 2;
    inner.push({ node: child, parent: null, a0: angle, a1: angle + span });
    let inside = angle;
    for (const grandchild of child.children) {
      const sub = (grandchild.people / focus.people) * Math.PI * 2;
      outer.push({ node: grandchild, parent: child, a0: inside, a1: inside + sub });
      inside += sub;
    }
    angle += span;
  }
  return { inner, outer };
}

function pad(arc: Arc) {
  const g = arc.a1 - arc.a0 > GAP * 3 ? GAP / 2 : 0;
  return [arc.a0 + g, arc.a1 - g] as const;
}

function teamRate(node: CohortNode) {
  return node.people ? node.inTeam / node.people : 0;
}

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

export default function CohortExplorer({ registrations }: CohortExplorerProps) {
  const [mode, setMode] = React.useState<ExplorerMode>("location");
  const [path, setPath] = React.useState<string[]>([]);
  const [hovered, setHovered] = React.useState<string | null>(null);
  const [sort, setSort] = React.useState<SortKey>("people");
  const [showAll, setShowAll] = React.useState(false);

  const tree = React.useMemo(() => buildCohortTree(registrations, mode), [registrations, mode]);
  const trail = findCohortPath(tree, path);
  const focus = trail[trail.length - 1];
  const levels = EXPLORER_MODES.find((m) => m.value === mode)!.levels;
  const childLevel = levels[trail.length - 1];
  const { inner, outer } = layoutArcs(focus);

  const goTo = (nextPath: string[]) => {
    setPath(nextPath);
    setHovered(null);
    setShowAll(false);
  };
  const drillInto = (node: CohortNode) => {
    if (node.children.length) goTo([...trail.slice(1).map((n) => n.name), node.name]);
  };

  const rows =
    sort === "team-rate"
      ? [...focus.children].sort((a, b) => teamRate(a) - teamRate(b) || b.people - a.people)
      : focus.children;
  const visibleRows = showAll ? rows : rows.slice(0, LIST_LIMIT);
  const maxPeople = Math.max(1, ...focus.children.map((c) => c.people));
  const hoveredNode = focus.children.find((c) => c.name === hovered) ?? null;
  const readout = hoveredNode ?? focus;

  return (
    <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">Who is registering, and are they teaming up?</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Click a ring or a row to drill in. The centre steps back out.
          </p>
        </div>
        <div role="tablist" aria-label="Group participants by" className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950/60 p-0.5">
          {EXPLORER_MODES.map((m) => (
            <button
              key={m.value}
              role="tab"
              aria-selected={mode === m.value}
              onClick={() => {
                setMode(m.value);
                goTo([]);
              }}
              className={cn(
                "rounded-md px-3 py-1 text-xs transition-colors",
                mode === m.value ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <nav aria-label="Drill-down path" className="flex flex-wrap items-center gap-1 text-xs">
        {trail.map((node, i) => {
          const last = i === trail.length - 1;
          return (
            <React.Fragment key={`${i}-${node.name}`}>
              {i > 0 && <ChevronRight className="h-3 w-3 text-zinc-600" aria-hidden="true" />}
              {last ? (
                <span className="font-medium text-zinc-100" aria-current="page">
                  {node.name}
                </span>
              ) : (
                <button
                  onClick={() => goTo(trail.slice(1, i + 1).map((n) => n.name))}
                  className="text-zinc-400 underline-offset-4 hover:text-zinc-100 hover:underline"
                >
                  {node.name}
                </button>
              )}
            </React.Fragment>
          );
        })}
      </nav>

      {focus.people === 0 ? (
        <p className="py-16 text-center text-xs text-zinc-500">No registrations yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
          <div className="relative mx-auto w-full max-w-[340px]">
            <svg
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="h-auto w-full select-none"
              role="img"
              aria-label={`${focus.name}: ${focus.people} participants split by ${childLevel ?? "group"}`}
              onMouseLeave={() => setHovered(null)}
            >
              {inner.map((arc) => {
                const [a0, a1] = pad(arc);
                const isHot = hovered === arc.node.name;
                const dim = hovered !== null && !isHot;
                const canDrill = arc.node.children.length > 0;
                return (
                  <path
                    key={`i-${arc.node.name}`}
                    d={arcPath(INNER[0], INNER[1], a0, a1)}
                    fill={isHot ? FILL.highlight : FILL.inner}
                    fillOpacity={dim ? 0.25 : 0.9}
                    stroke={FILL.surface}
                    strokeWidth={1}
                    className={cn("transition-[fill-opacity] duration-150", canDrill && "cursor-pointer")}
                    onMouseEnter={() => setHovered(arc.node.name)}
                    onClick={() => drillInto(arc.node)}
                  >
                    <title>{`${arc.node.name}: ${arc.node.people} people, ${percent(teamRate(arc.node))} in a team`}</title>
                  </path>
                );
              })}
              {outer.map((arc, i) => {
                const [a0, a1] = pad(arc);
                const parentName = arc.parent?.name ?? "";
                const isHot = hovered === parentName;
                const dim = hovered !== null && !isHot;
                return (
                  <path
                    key={`o-${parentName}-${arc.node.name}-${i}`}
                    d={arcPath(OUTER[0], OUTER[1], a0, a1)}
                    fill={isHot ? FILL.highlight : FILL.outer}
                    fillOpacity={dim ? 0.2 : isHot ? 0.55 : 0.85}
                    stroke={FILL.surface}
                    strokeWidth={1}
                    className="cursor-pointer transition-[fill-opacity] duration-150"
                    onMouseEnter={() => setHovered(parentName)}
                    onClick={() => arc.parent && drillInto(arc.parent)}
                  >
                    <title>{`${parentName} / ${arc.node.name}: ${arc.node.people} people`}</title>
                  </path>
                );
              })}
            </svg>
            <button
              type="button"
              onClick={() => trail.length > 1 && goTo(trail.slice(1, -1).map((n) => n.name))}
              disabled={trail.length === 1}
              aria-label={trail.length > 1 ? "Step back out" : undefined}
              className={cn(
                "absolute left-1/2 top-1/2 flex h-[36%] w-[36%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full px-2 text-center",
                trail.length > 1 && "hover:bg-zinc-800/50 cursor-pointer"
              )}
            >
              <span className="line-clamp-2 text-[11px] leading-tight text-zinc-400">{readout.name}</span>
              <span className="text-2xl font-semibold text-zinc-50">{readout.people}</span>
              <span className="text-[11px] text-zinc-500">{percent(teamRate(readout))} in a team</span>
            </button>
          </div>

          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 px-2 pb-2">
              <span className="text-[11px] text-zinc-500">
                {focus.children.length} {(childLevel ?? "group").toLowerCase()}
                {focus.children.length === 1 ? "" : "s"}
              </span>
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                Sort
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="h-6 rounded-md border border-zinc-800 bg-zinc-900 px-1 text-[11px] text-zinc-200 focus:outline-none focus:ring-1 focus:ring-zinc-500"
                >
                  <option value="people">Most people</option>
                  <option value="team-rate">Lowest team rate</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_3rem_4.5rem] gap-3 px-2 py-1.5 text-[11px] text-zinc-500">
              <span>{childLevel}</span>
              <span className="text-right">People</span>
              <span className="text-right">In a team</span>
            </div>
            <ul onMouseLeave={() => setHovered(null)}>
              {visibleRows.map((node) => {
                const canDrill = node.children.length > 0;
                const isHot = hovered === node.name;
                return (
                  <li key={node.name}>
                    <button
                      type="button"
                      onMouseEnter={() => setHovered(node.name)}
                      onFocus={() => setHovered(node.name)}
                      onClick={() => drillInto(node)}
                      aria-disabled={!canDrill}
                      className={cn(
                        "grid w-full grid-cols-[minmax(0,1fr)_3rem_4.5rem] items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition-colors",
                        isHot && "bg-zinc-800/60",
                        canDrill ? "cursor-pointer" : "cursor-default"
                      )}
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-1 text-zinc-200">
                          <span className="truncate" title={node.name}>
                            {node.name}
                          </span>
                          {canDrill && <ChevronRight className="h-3.5 w-3.5 flex-shrink-0 text-zinc-600" />}
                        </span>
                        <span className="mt-1 block h-1 rounded-full bg-zinc-800">
                          <span
                            className="block h-1 rounded-full transition-colors"
                            style={{
                              width: `${(node.people / maxPeople) * 100}%`,
                              backgroundColor: isHot ? FILL.highlight : FILL.inner,
                            }}
                          />
                        </span>
                      </span>
                      <span className="text-right tabular-nums text-zinc-200">{node.people}</span>
                      <span className="text-right tabular-nums text-zinc-400">{percent(teamRate(node))}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {rows.length > LIST_LIMIT && (
              <button
                onClick={() => setShowAll((v) => !v)}
                className="mt-1 px-2 text-xs text-zinc-400 hover:text-zinc-100"
              >
                {showAll ? "Show fewer" : `Show all ${rows.length}`}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
