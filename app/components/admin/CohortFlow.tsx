"use client";

import * as React from "react";
import { sankey, sankeyLinkHorizontal, type SankeyLink, type SankeyNode } from "d3-sankey";
import { TRACK_SEGMENTS, getTrackSegment } from "@/app/lib/admin-teams";
import {
  TEAM_STAGES,
  YEAR_GROUPS,
  buildFlowRows,
  type CohortParticipant,
} from "@/app/lib/admin-cohorts";

interface CohortFlowProps {
  registrations: CohortParticipant[];
}

interface NodeDatum {
  id: string;
  label: string;
  column: 0 | 1 | 2;
  order: number;
  color: string;
}

interface LinkDatum {
  source: string;
  target: string;
  value: number;
}

type LaidNode = SankeyNode<NodeDatum, LinkDatum>;
type LaidLink = SankeyLink<NodeDatum, LinkDatum>;

const HEIGHT = 340;
const MIN_WIDTH = 640;
/** Room for labels outside the first and last columns so they never sit on a band. */
const LABEL_LEFT = 76;
const LABEL_RIGHT = 128;
const LABEL_HALO = { paintOrder: "stroke", stroke: "#151518", strokeWidth: 3, strokeLinejoin: "round" } as const;
const NEUTRAL = "#71717a";
const NO_TEAM = "#3f3f46";
const LINK_NEUTRAL = "#a1a1aa";

const COLUMN_TITLES = ["Year of study", "Team status", "Track"] as const;

function nodeOf(link: LaidLink, end: "source" | "target") {
  return link[end] as LaidNode;
}

export default function CohortFlow({ registrations }: CohortFlowProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(800);
  const [hoveredNode, setHoveredNode] = React.useState<string | null>(null);
  const [hoveredLink, setHoveredLink] = React.useState<number | null>(null);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(MIN_WIDTH, Math.floor(entry.contentRect.width)));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const layout = React.useMemo(() => {
    const rows = buildFlowRows(registrations);
    if (rows.length === 0) return null;

    const nodes = new Map<string, NodeDatum>();
    const links = new Map<string, LinkDatum>();
    const addLink = (source: string, target: string) => {
      const key = `${source}>${target}`;
      const link = links.get(key) ?? { source, target, value: 0 };
      link.value++;
      links.set(key, link);
    };

    for (const row of rows) {
      const yearId = `y:${row.year}`;
      const stageId = `s:${row.stage}`;
      nodes.set(yearId, {
        id: yearId,
        label: row.year,
        column: 0,
        order: YEAR_GROUPS.indexOf(row.year),
        color: NEUTRAL,
      });
      nodes.set(stageId, {
        id: stageId,
        label: row.stage,
        column: 1,
        order: TEAM_STAGES.indexOf(row.stage),
        color: row.stage === "No team" ? NO_TEAM : NEUTRAL,
      });
      addLink(yearId, stageId);
      if (row.segment) {
        const segment = getTrackSegment(row.segment);
        const trackId = `t:${segment.key}`;
        nodes.set(trackId, {
          id: trackId,
          label: segment.shortLabel,
          column: 2,
          order: TRACK_SEGMENTS.findIndex((s) => s.key === segment.key),
          color: segment.color,
        });
        addLink(stageId, trackId);
      }
    }

    const generator = sankey<NodeDatum, LinkDatum>()
      .nodeId((d) => d.id)
      .nodeAlign((d) => d.column)
      .nodeSort((a, b) => a.column - b.column || a.order - b.order)
      .nodeWidth(10)
      .nodePadding(18)
      .extent([
        [LABEL_LEFT, 24],
        [width - LABEL_RIGHT, HEIGHT - 4],
      ]);

    return generator({
      nodes: Array.from(nodes.values()).map((d) => ({ ...d })),
      links: Array.from(links.values()).map((d) => ({ ...d })),
    });
  }, [registrations, width]);

  const path = sankeyLinkHorizontal<NodeDatum, LinkDatum>();
  const total = registrations.length;

  const linkTouches = (link: LaidLink, id: string) =>
    nodeOf(link, "source").id === id || nodeOf(link, "target").id === id;

  const activeLink = hoveredLink !== null && layout ? layout.links[hoveredLink] : null;
  const activeNode = hoveredNode && layout ? layout.nodes.find((n) => n.id === hoveredNode) : null;

  let readout = "Hover a node or a band to follow that group.";
  if (activeLink) {
    readout = `${nodeOf(activeLink, "source").label} to ${nodeOf(activeLink, "target").label}: ${activeLink.value} ${
      activeLink.value === 1 ? "person" : "people"
    }`;
  } else if (activeNode) {
    readout = `${activeNode.label}: ${activeNode.value ?? 0} people, ${Math.round(((activeNode.value ?? 0) / Math.max(total, 1)) * 100)}% of everyone`;
  }

  return (
    <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-zinc-100">How each year of study is teaming up</h2>
        <p className="text-xs text-zinc-400 mt-0.5">
          People flow from their year, to their team status, to the track their team chose. Band width is the number of people.
        </p>
      </div>

      <p className="min-h-[1.25rem] text-xs text-zinc-300" aria-live="polite">
        {readout}
      </p>

      <div ref={containerRef} className="w-full overflow-x-auto">
        {!layout ? (
          <p className="py-16 text-center text-xs text-zinc-500">No registrations yet.</p>
        ) : (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label="Flow from year of study to team status to track"
            className="select-none"
            onMouseLeave={() => {
              setHoveredNode(null);
              setHoveredLink(null);
            }}
          >
            {COLUMN_TITLES.map((title, column) => {
              const node = layout.nodes.find((n) => n.column === column);
              if (!node) return null;
              const x0 = node.x0 ?? 0;
              const x1 = node.x1 ?? 0;
              return (
                <text
                  key={title}
                  x={column === 0 ? x1 : column === 1 ? (x0 + x1) / 2 : x0}
                  y={10}
                  textAnchor={column === 0 ? "end" : column === 1 ? "middle" : "start"}
                  className="fill-zinc-500 text-[11px]"
                >
                  {title}
                </text>
              );
            })}

            <g fill="none">
              {layout.links.map((link, i) => {
                const target = nodeOf(link, "target");
                const toTrack = target.column === 2;
                const lit =
                  hoveredLink === i || (hoveredNode !== null && linkTouches(link, hoveredNode));
                const anyHover = hoveredLink !== null || hoveredNode !== null;
                return (
                  <path
                    key={i}
                    d={path(link) ?? undefined}
                    stroke={toTrack ? target.color : LINK_NEUTRAL}
                    strokeOpacity={anyHover ? (lit ? 0.6 : 0.05) : toTrack ? 0.35 : 0.16}
                    strokeWidth={Math.max(1, link.width ?? 1)}
                    className="transition-[stroke-opacity] duration-150"
                    onMouseEnter={() => {
                      setHoveredLink(i);
                      setHoveredNode(null);
                    }}
                  >
                    <title>{`${nodeOf(link, "source").label} to ${target.label}: ${link.value}`}</title>
                  </path>
                );
              })}
            </g>

            {layout.nodes.map((node) => {
              const x0 = node.x0 ?? 0;
              const x1 = node.x1 ?? 0;
              const y0 = node.y0 ?? 0;
              const y1 = node.y1 ?? 0;
              const labelRight = node.column > 0;
              return (
                <g
                  key={node.id}
                  onMouseEnter={() => {
                    setHoveredNode(node.id);
                    setHoveredLink(null);
                  }}
                  className="cursor-default"
                >
                  <rect x={x0} y={y0} width={x1 - x0} height={Math.max(1, y1 - y0)} rx={2} fill={node.color} />
                  <text
                    x={labelRight ? x1 + 6 : x0 - 6}
                    y={(y0 + y1) / 2}
                    dy="0.35em"
                    textAnchor={labelRight ? "start" : "end"}
                    style={LABEL_HALO}
                    className="fill-zinc-200 text-[11px]"
                  >
                    {node.label}
                    <tspan className="fill-zinc-500"> {node.value}</tspan>
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </section>
  );
}
