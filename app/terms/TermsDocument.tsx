"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TERMS_META, TERMS_SECTIONS } from "@/app/data/terms";

interface RailNode {
  id: string;
  sectionId: string;
  label: string;
  level: 1 | 2;
}

function renderFormattedText(text: string) {
  const tokenRegex = /(https:\/\/hack\.ieeenirma\.org\/|deep@computer\.org)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, index) => {
    if (part === "https://hack.ieeenirma.org/") {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
        >
          {part}
        </a>
      );
    }

    if (part === "deep@computer.org") {
      return (
        <a
          key={index}
          href={`mailto:${part}`}
          className="text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
        >
          {part}
        </a>
      );
    }

    return <Fragment key={index}>{part}</Fragment>;
  });
}

export default function TermsDocument() {
  const [openIds, setOpenIds] = useState<string[]>(() =>
    TERMS_SECTIONS.map((section) => section.id),
  );
  const [activeNodeId, setActiveNodeId] = useState<string>(TERMS_SECTIONS[0].id);
  const [activeSectionId, setActiveSectionId] = useState<string>(TERMS_SECTIONS[0].id);
  const [hoveredSectionId, setHoveredSectionId] = useState<string | null>(null);
  const [railExpanded, setRailExpanded] = useState(false);

  const nodeRefs = useRef<Record<string, HTMLElement | null>>({});

  const railNodes: RailNode[] = useMemo(
    () =>
      TERMS_SECTIONS.flatMap((section) => [
        {
          id: section.id,
          sectionId: section.id,
          label: `${Number(section.number)}. ${section.shortTitle}`,
          level: 1 as const,
        },
        ...section.clauses.map((clause) => ({
          id: clause.id,
          sectionId: section.id,
          label: `${clause.number} ${clause.title}`,
          level: 2 as const,
        })),
      ]),
    [],
  );

  const allOpen = openIds.length === TERMS_SECTIONS.length;

  useEffect(() => {
    const updateActiveOnScroll = () => {
      const anchorY = 140;
      let currentSection = TERMS_SECTIONS[0].id;
      let currentNode = TERMS_SECTIONS[0].id;

      for (const section of TERMS_SECTIONS) {
        const sectionEl = nodeRefs.current[section.id];
        if (sectionEl && sectionEl.getBoundingClientRect().top <= anchorY) {
          currentSection = section.id;
          currentNode = section.id;
        }

        if (openIds.includes(section.id)) {
          for (const clause of section.clauses) {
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
        const lastSection = TERMS_SECTIONS[TERMS_SECTIONS.length - 1];
        currentSection = lastSection.id;
        currentNode = openIds.includes(lastSection.id)
          ? lastSection.clauses[lastSection.clauses.length - 1].id
          : lastSection.id;
      }

      setActiveSectionId(currentSection);
      setActiveNodeId(currentNode);
    };

    updateActiveOnScroll();
    window.addEventListener("scroll", updateActiveOnScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateActiveOnScroll);
  }, [openIds]);

  const toggleSection = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleAll = () => {
    setOpenIds(allOpen ? [] : TERMS_SECTIONS.map((section) => section.id));
  };

  const jumpToNode = (nodeId: string, sectionId: string) => {
    setOpenIds((prev) => (prev.includes(sectionId) ? prev : [...prev, sectionId]));
    setActiveSectionId(sectionId);
    setActiveNodeId(nodeId);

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
      {/* Minimal Notion-style monochrome top bar */}
      <header className="sticky top-0 z-20 flex h-12 w-full items-center justify-between gap-4 border-b border-white/[0.08] bg-black/95 px-4 backdrop-blur-sm sm:px-6">
        <span className="truncate text-sm font-normal text-neutral-300">
          HackIEEE 2027 — Official Rules, Governance &amp; Prize Terms
        </span>

        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-white px-3 py-1 text-xs font-medium text-black transition-colors hover:bg-neutral-200"
        >
          <ArrowLeft size={13} strokeWidth={1.75} />
          <span>Back to site</span>
        </Link>
      </header>

      {/* Notion-style document column */}
      <article className="mx-auto w-full max-w-[720px] px-6 pb-20 pt-12 sm:pt-16">
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-[38px] sm:leading-[1.2]">
          HackIEEE 2027 — Official Rules, Governance &amp; Prize Terms
        </h1>

        <ul className="mt-6 space-y-2 text-[15px] font-normal leading-relaxed text-neutral-300">
          {TERMS_META.map((item) => (
            <li key={item.label} className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-white/75"
              />
              <span>
                <strong className="font-semibold text-white">{item.label}:</strong>{" "}
                {item.href ? (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
                  >
                    {item.value}
                  </a>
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
          {TERMS_SECTIONS.map((section) => {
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
                  {Number(section.number)}. {section.shortTitle}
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
          {TERMS_SECTIONS.map((section) => {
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
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`${section.id}-panel`}
                  onClick={() => toggleSection(section.id)}
                  className="group flex w-full items-start gap-2.5 py-3.5 text-left"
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
                    {Number(section.number)}. {section.title}
                  </h2>
                </button>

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
                      {section.clauses.map((clause) => (
                        <div
                          key={clause.id}
                          id={clause.id}
                          ref={(el) => {
                            nodeRefs.current[clause.id] = el;
                          }}
                          className={`scroll-mt-16 ${
                            clause.callout
                              ? "border-l-2 border-white/30 pl-4"
                              : ""
                          }`}
                        >
                          <h3 className="text-[16px] font-semibold text-white">
                            {clause.number} {clause.title}
                          </h3>

                          {clause.paragraphs?.map((paragraph, pIdx) => (
                            <p
                              key={pIdx}
                              className="mt-2 text-[15px] font-normal leading-[1.72] text-neutral-300"
                            >
                              {renderFormattedText(paragraph)}
                            </p>
                          ))}

                          {clause.bullets && clause.bullets.length > 0 && (
                            <ul className="mt-2.5 space-y-2">
                              {clause.bullets.map((bullet, bIdx) => (
                                <li
                                  key={bIdx}
                                  className="flex items-start gap-2.5 text-[15px] font-normal leading-[1.72] text-neutral-300"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-white/70"
                                  />
                                  <span>
                                    {bullet.lead ? (
                                      <>
                                        <strong className="font-semibold text-white">
                                          {bullet.lead}{" "}
                                        </strong>
                                        {renderFormattedText(bullet.text)}
                                      </>
                                    ) : (
                                      renderFormattedText(bullet.text)
                                    )}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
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
