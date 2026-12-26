"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Link2 } from "lucide-react";
import { TRACK_BRIEFS } from "@/app/data/dev-themes";
import type { WikiBullet, WikiMetaItem, WikiRef, WikiSection } from "@/app/data/wiki-types";
import WikiTopBar from "./WikiTopBar";

const LINK_CLASS =
  "text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white";

interface RailNode {
  id: string;
  sectionId: string;
  label: string;
  level: 1 | 2;
}

/* Names that link wherever they appear in the text. */
const INLINE_LINKS: Record<string, string> = {
  "https://hack.ieeenirma.org/": "https://hack.ieeenirma.org/",
  "deep@computer.org": "mailto:deep@computer.org",
  "Healthcare & Accessibility": TRACK_BRIEFS.healthcare,
  "Sustainability & CleanTech": TRACK_BRIEFS.sustainability,
  "FinTech & Market Intelligence": TRACK_BRIEFS.fintech,
};
const INLINE_LINK_REGEX = new RegExp(
  `(${Object.keys(INLINE_LINKS)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})`,
);

function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} data-no-transition className={LINK_CLASS}>
        {children}
      </Link>
    );
  }
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className={LINK_CLASS}
    >
      {children}
    </a>
  );
}

function renderFormattedText(text: string) {
  return text.split(INLINE_LINK_REGEX).map((part, index) =>
    INLINE_LINKS[part] ? (
      <TextLink key={index} href={INLINE_LINKS[part]}>
        {part}
      </TextLink>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

function SeeAlso({ items }: { items?: WikiRef[] }) {
  if (!items?.length) return null;
  return (
    <div className="mt-4 text-sm leading-relaxed text-neutral-400">
      <p>See also</p>
      <ul className="mt-1 space-y-1">
        {items.map((ref) => (
          <li key={ref.href}>
            <TextLink href={ref.href}>{ref.label}</TextLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* Puts this heading in the address bar and copies the link, ready to share. */
function CiteLink({ id, title }: { id: string; title: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const Icon = copied ? Check : Link2;
  return (
    <a
      href={`#${id}`}
      aria-label={`Copy link to ${title}`}
      title="Copy link"
      onClick={() => {
        const { origin, pathname } = window.location;
        navigator.clipboard
          ?.writeText(`${origin}${pathname}#${id}`)
          .then(() => setCopied(true))
          .catch(() => {});
      }}
      className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded px-1.5 text-xs font-normal text-neutral-500 transition-colors hover:bg-white/[0.08] hover:text-white"
    >
      <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
      <span role="status">{copied && "Link copied"}</span>
    </a>
  );
}

/* The heading named in the address, such as /terms#2-3. */
function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}
const readHash = () => window.location.hash.slice(1);

const CITED_CLASS =
  "relative isolate before:absolute before:-inset-y-1.5 before:-left-3 before:right-0 before:-z-10 before:rounded-r-md before:border-l-2 before:border-white before:bg-white/[0.08]";

/* "1. Title" when the section is numbered, else just the title. */
const numbered = (section: WikiSection, title: string) =>
  section.number ? `${Number(section.number)}. ${title}` : title;

const PARAGRAPH_CLASS = "text-[15px] font-normal leading-[1.72] text-neutral-300";

function Paragraphs({ items }: { items?: string[] }) {
  return items?.map((paragraph) => (
    <p key={paragraph} className={`mt-2 ${PARAGRAPH_CLASS}`}>
      {renderFormattedText(paragraph)}
    </p>
  ));
}

function Bullets({ items }: { items?: WikiBullet[] }) {
  if (!items?.length) return null;
  return (
    <ul className="mt-2.5 space-y-2">
      {items.map((bullet) => (
        <li key={bullet.text} className={`flex items-start gap-2.5 ${PARAGRAPH_CLASS}`}>
          <span
            aria-hidden="true"
            className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-white/70"
          />
          <span>
            {bullet.lead && (
              <strong className="font-semibold text-white">{bullet.lead} </strong>
            )}
            {renderFormattedText(bullet.text)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Tables({ items }: { items: WikiSection["tables"] }) {
  return items?.map((table) => (
    <table key={table.head[0]} className="mt-5 w-full border-collapse text-left text-[15px] leading-relaxed">
      <thead>
        <tr className="border-b border-white/20">
          {table.head.map((cell) => (
            <th key={cell} scope="col" className="py-2 pr-4 font-semibold text-white">
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map(([name, ...cells]) => (
          <tr key={name} className="border-b border-white/[0.08] align-top">
            <th scope="row" className="w-32 py-2.5 pr-4 font-medium text-white">
              {name}
            </th>
            {cells.map((cell) => (
              <td key={cell} className="py-2.5 text-neutral-300">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  ));
}

interface WikiDocumentProps {
  title: string;
  meta: WikiMetaItem[];
  sections: WikiSection[];
  back: { href: string; label: string };
  /** Shown under the last section. */
  children?: React.ReactNode;
}

export default function WikiDocument({ title, meta, sections, back, children }: WikiDocumentProps) {
  const [openIds, setOpenIds] = useState<string[]>(() =>
    sections.map((section) => section.id),
  );
  const [activeNodeId, setActiveNodeId] = useState<string>(sections[0].id);
  const [activeSectionId, setActiveSectionId] = useState<string>(sections[0].id);
  const [hoveredSectionId, setHoveredSectionId] = useState<string | null>(null);
  const [railExpanded, setRailExpanded] = useState(false);
  const citedId = useSyncExternalStore(subscribeToHash, readHash, () => "");

  const nodeRefs = useRef<Record<string, HTMLElement | null>>({});

  const railNodes: RailNode[] = useMemo(
    () =>
      sections.flatMap((section) => [
        {
          id: section.id,
          sectionId: section.id,
          label: numbered(section, section.shortTitle ?? section.title),
          level: 1 as const,
        },
        ...(section.clauses ?? []).map((clause) => ({
          id: clause.id,
          sectionId: section.id,
          label: `${clause.number} ${clause.title}`,
          level: 2 as const,
        })),
      ]),
    [sections],
  );

  const allOpen = openIds.length === sections.length;

  useEffect(() => {
    const updateActiveOnScroll = () => {
      const anchorY = 140;
      let currentSection = sections[0].id;
      let currentNode = sections[0].id;

      for (const section of sections) {
        const sectionEl = nodeRefs.current[section.id];
        if (sectionEl && sectionEl.getBoundingClientRect().top <= anchorY) {
          currentSection = section.id;
          currentNode = section.id;
        }

        if (openIds.includes(section.id)) {
          for (const clause of section.clauses ?? []) {
            const clauseEl = nodeRefs.current[clause.id];
            if (clauseEl && clauseEl.getBoundingClientRect().top <= anchorY) {
              currentNode = clause.id;
            }
          }
        }
      }

      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 60;
      if (nearBottom) {
        const lastSection = sections[sections.length - 1];
        currentSection = lastSection.id;
        const lastClause = lastSection.clauses?.at(-1);
        currentNode =
          lastClause && openIds.includes(lastSection.id) ? lastClause.id : lastSection.id;
      }

      setActiveSectionId(currentSection);
      setActiveNodeId(currentNode);
    };

    updateActiveOnScroll();
    window.addEventListener("scroll", updateActiveOnScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateActiveOnScroll);
  }, [openIds, sections]);

  const toggleSection = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleAll = () => {
    setOpenIds(allOpen ? [] : sections.map((section) => section.id));
  };

  const jumpToNode = (nodeId: string, sectionId: string) => {
    setOpenIds((prev) => (prev.includes(sectionId) ? prev : [...prev, sectionId]));
    setActiveSectionId(sectionId);
    setActiveNodeId(nodeId);
    window.history.replaceState(null, "", `#${nodeId}`);

    window.requestAnimationFrame(() => {
      const target = nodeRefs.current[nodeId];
      if (!target) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "start",
      });
    });
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <WikiTopBar title={title} back={back} />

      {/* Notion-style document column */}
      <article className="mx-auto w-full max-w-[720px] px-6 pb-20 pt-12 sm:pt-16">
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-[38px] sm:leading-[1.2]">
          {title}
        </h1>

        <ul className="mt-6 space-y-2 text-[15px] font-normal leading-relaxed text-neutral-300">
          {meta.map((item) => (
            <li key={item.label} className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-white/75"
              />
              <span>
                <strong className="font-semibold text-white">{item.label}:</strong>{" "}
                {item.href ? (
                  <TextLink href={item.href}>{item.value}</TextLink>
                ) : (
                  item.value
                )}
              </span>
            </li>
          ))}
        </ul>

        {/* Mobile / tablet horizontal jump row */}
        <nav
          aria-label="Sections"
          className="mt-8 flex gap-3 overflow-x-auto border-y border-white/[0.08] py-2.5 lg:hidden"
        >
          {sections.map((section) => {
            const isActive = activeSectionId === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => jumpToNode(section.id, section.id)}
                className={`group shrink-0 text-left text-xs transition-colors ${
                  isActive ? "font-medium text-white" : "text-neutral-500 hover:text-white"
                }`}
              >
                <span>
                  {numbered(section, section.shortTitle ?? section.title)}
                </span>
                <span
                  aria-hidden="true"
                  className={`mt-1 block h-[1.5px] w-full origin-left bg-white transition-transform duration-300 motion-reduce:transition-none ${
                    isActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-50"
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Subtle Collapse / Expand all control */}
        <div className="mt-8 flex items-center justify-end pb-2">
          <button
            type="button"
            onClick={toggleAll}
            className="text-xs font-normal text-neutral-500 transition-colors hover:text-white"
          >
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        </div>

        {/* Expandable & Collapsible Sections */}
        <div className="space-y-6">
          {sections.map((section) => {
            const isOpen = openIds.includes(section.id);
            const isActive = activeSectionId === section.id;
            const isHovered = hoveredSectionId === section.id;

            const lineScaleClass = isActive
              ? "scale-x-100 opacity-100"
              : isHovered
                ? "scale-x-50 opacity-80"
                : isOpen
                  ? "scale-x-[0.14] opacity-55"
                  : "scale-x-[0.06] opacity-30";

            return (
              <section
                key={section.id}
                id={section.id}
                ref={(el) => {
                  nodeRefs.current[section.id] = el;
                }}
                onMouseEnter={() => setHoveredSectionId(section.id)}
                onMouseLeave={() =>
                  setHoveredSectionId((prev) => (prev === section.id ? null : prev))
                }
                className="scroll-mt-16"
              >
                {/* Modern animated monochrome horizontal line */}
                <div
                  aria-hidden="true"
                  className="h-px w-full overflow-hidden bg-white/10"
                >
                  <div
                    className={`h-full w-full origin-left bg-white transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${lineScaleClass}`}
                  />
                </div>

                {/* Notion Toggle Heading */}
                <div
                  className={`flex items-center justify-between gap-2 ${
                    citedId === section.id ? CITED_CLASS : ""
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`${section.id}-panel`}
                    onClick={() => toggleSection(section.id)}
                    className="group flex min-w-0 flex-1 items-start gap-2.5 py-3.5 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-neutral-500 transition-colors group-hover:bg-white/[0.08] group-hover:text-white"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        className={`h-3 w-3 fill-current transition-transform duration-200 ease-out motion-reduce:transition-none ${
                          isOpen ? "rotate-90 text-white" : "rotate-0"
                        }`}
                      >
                        <path d="M5.5 3.5L11.5 8L5.5 12.5V3.5Z" />
                      </svg>
                    </span>
                    <h2 className="text-xl font-semibold tracking-tight text-white">
                      {numbered(section, section.title)}
                    </h2>
                  </button>
                  <CiteLink id={section.id} title={section.title} />
                </div>

                {/* Collapsible Section Body */}
                <div
                  id={`${section.id}-panel`}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    isOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-6 pb-4 pl-7">
                      {(section.paragraphs || section.bullets || section.tables) && (
                        <div>
                          <Paragraphs items={section.paragraphs} />
                          <Bullets items={section.bullets} />
                          <Tables items={section.tables} />
                          <SeeAlso items={section.refs} />
                        </div>
                      )}
                      {section.clauses?.map((clause) => (
                        <div
                          key={clause.id}
                          id={clause.id}
                          ref={(el) => {
                            nodeRefs.current[clause.id] = el;
                          }}
                          className={`scroll-mt-16 ${
                            clause.callout ? "border-l-2 border-white/30 pl-4" : ""
                          } ${citedId === clause.id ? CITED_CLASS : ""}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-[16px] font-semibold text-white">
                              {clause.number} {clause.title}
                            </h3>
                            <CiteLink id={clause.id} title={`${clause.number} ${clause.title}`} />
                          </div>

                          <Paragraphs items={clause.paragraphs} />
                          <Bullets items={clause.bullets} />
                          <SeeAlso items={clause.refs} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        {children}
      </article>

      {/* Right-hand Notion minimap navigation lines */}
      <aside
        aria-label="Document navigation"
        onMouseEnter={() => setRailExpanded(true)}
        onMouseLeave={() => setRailExpanded(false)}
        onFocus={() => setRailExpanded(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setRailExpanded(false);
          }
        }}
        className="fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 items-center lg:flex"
      >
        {/* Expandable plain black TOC popover on hover */}
        <div
          className={`mr-3 max-h-[70vh] w-64 overflow-y-auto rounded-lg border border-white/15 bg-black/95 p-2 shadow-2xl backdrop-blur-sm transition-all duration-200 motion-reduce:transition-none ${
            railExpanded
              ? "pointer-events-auto translate-x-0 opacity-100"
              : "pointer-events-none translate-x-2 opacity-0"
          }`}
        >
          <div className="space-y-0.5">
            {railNodes.map((node) => {
              const isCurrent = activeNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => jumpToNode(node.id, node.sectionId)}
                  className={`block w-full truncate rounded px-2 py-1 text-left transition-colors ${
                    node.level === 1 ? "text-xs font-medium" : "pl-4 text-[11px] font-normal"
                  } ${
                    isCurrent
                      ? "bg-white/[0.1] text-white"
                      : "text-neutral-400 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  {node.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Minimal vertical stack of animated horizontal tick lines */}
        <div className="flex flex-col items-end gap-[7px] py-2 pl-2">
          {railNodes.map((node) => {
            const isCurrent = activeNodeId === node.id;
            const isSectionActive = node.level === 1 && activeSectionId === node.id;

            return (
              <button
                key={node.id}
                type="button"
                aria-label={`Jump to ${node.label}`}
                title={node.label}
                onClick={() => jumpToNode(node.id, node.sectionId)}
                className="group flex h-2 items-center justify-end focus:outline-none"
              >
                <span
                  aria-hidden="true"
                  className={`block rounded-full transition-all duration-300 ease-out motion-reduce:transition-none ${
                    isCurrent
                      ? "h-[2px] w-5 bg-white"
                      : isSectionActive
                        ? "h-[2px] w-4 bg-white/80"
                        : node.level === 1
                          ? "h-[1.5px] w-3.5 bg-white/30 group-hover:w-5 group-hover:bg-white/80"
                          : "h-[1px] w-2.5 bg-white/15 group-hover:w-4 group-hover:bg-white/60"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
