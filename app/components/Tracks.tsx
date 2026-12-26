"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Vault } from "@lucasmarkes/hairline/react";
import CardSwap, { Card, type CardSwapHandle } from "@/components/CardSwap";
import {
  OFFICIAL_CHALLENGE_TRACKS,
  getTimelinePhase,
  TimelinePhase,
} from "@/app/lib/timeline-config";
import {
  HeartPulse,
  Leaf,
  TrendingUp,
  Cpu,
  ArrowRight,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const TRACK_META = [
  {
    icon: HeartPulse,
    headerLabel: "SWE Track • Healthcare & Accessibility",
    accentBorder: "border-rose-500/40",
    accentBadge: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    accentIcon: "border-rose-500/35 bg-rose-500/15 text-rose-400",
  },
  {
    icon: Leaf,
    headerLabel: "SWE Track • Sustainability & CleanTech",
    accentBorder: "border-emerald-500/40",
    accentBadge: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    accentIcon: "border-emerald-500/35 bg-emerald-500/15 text-emerald-400",
  },
  {
    icon: TrendingUp,
    headerLabel: "SWE Track • FinTech & Market Intelligence",
    accentBorder: "border-sky-500/40",
    accentBadge: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    accentIcon: "border-sky-500/35 bg-sky-500/15 text-sky-400",
  },
  {
    icon: Cpu,
    headerLabel: "ML Track • Kaggle Competition",
    accentBorder: "border-[#e2822f]/45",
    accentBadge: "border-[#e2822f]/45 bg-[#e2822f]/15 text-[#f8cf96]",
    accentIcon: "border-[#e2822f]/40 bg-[#e2822f]/15 text-[#f8cf96]",
  },
] as const;

/* Problem statements and tracks follow the launch timeline phase.
   Until the declaration date, this section remains sealed inside the Vault.
   Once unlocked, the official unlock statement and all 4 challenge cards appear in CardSwap.
   The page passes the phase in, so the tracks are in the HTML that search engines read. */
export default function Tracks({ initialPhase }: { initialPhase: TimelinePhase }) {
  const [phase, setPhase] = useState(initialPhase);
  const [activeIndex, setActiveIndex] = useState(0);
  const swapRef = useRef<CardSwapHandle>(null);

  useEffect(() => {
    const checkPhase = () => {
      setPhase(getTimelinePhase());
    };
    const initialTimer = setTimeout(checkPhase, 0);
    const interval = setInterval(checkPhase, 5000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, []);

  const isUnlocked = phase === "unlocked";

  return (
    <section id="tracks" className="relative scroll-mt-4 overflow-hidden px-5 py-24 md:px-8 md:py-36">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 bottom-24 h-96 w-96 rounded-full bg-spice opacity-[0.07] blur-3xl"
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl">
        <div className="reveal max-w-3xl">
          <p className="eyebrow">02 — Tracks &amp; Challenges</p>
          <h2 className="section-title mt-5">Problem Statements</h2>
          <p className="section-lead mt-6">
            {isUnlocked
              ? "Pick one of four tracks: three software themes and one machine learning challenge on Kaggle."
              : "Problem statements and challenge tracks release at declaration time."}
          </p>
        </div>

        {/* State 1: Sealed Vault Card (Pre-launch) */}
        {!isUnlocked && (
          <div className="reveal card mt-8 flex flex-col-reverse items-stretch gap-6 p-6 sm:flex-row sm:items-center sm:p-8 md:mt-10 md:gap-10 md:p-10">
            <div className="flex-1">
              <p className="eyebrow">Sealed</p>
              <h3 className="mt-4 text-2xl font-medium tracking-tight text-ink md:text-3xl">
                Problem Statements: Sealed
              </h3>
              <p className="mt-3 max-w-md text-base leading-relaxed text-ink-2">
                Challenge tracks and problem statements unlock automatically at launch.
              </p>
            </div>
            {/* A vault: its dial turns with the pointer until the bolts draw back. */}
            <div className="hl-panel w-full shrink-0 sm:w-72">
              <Vault label="A vault door; its dial turns with the pointer until the bolts draw back" play />
            </div>
          </div>
        )}

        {/* State 2: Unlocked Statement & Interactive CardSwap Deck (Post-launch) */}
        {isUnlocked && (
          <div className="mt-12 space-y-10">
            <div className="reveal p-6 md:p-8 rounded-2xl bg-gradient-to-r from-[rgba(248,207,150,0.08)] to-transparent border border-[rgba(248,207,150,0.2)]">
              <p className="eyebrow !text-emerald-400">Vault Decrypted — Official Declaration</p>
              <h3 className="mt-3 text-2xl md:text-3xl font-bold tracking-tight text-ink">
                HackIEEE 2027 Challenge Tracks Declared
              </h3>
              <p className="mt-3 text-base text-ink-2 max-w-3xl leading-relaxed">
                Three semi-open SWE (Dev Track) themes under a unified prize pool, plus one official ML Challenge hosted on Kaggle. Drag or cycle through the cards to inspect each track.
              </p>
            </div>

            <div className="flex flex-col items-center gap-7 pt-2">
              {/* Centered Large CardSwap Interactive Stack (Responsive across Mobile / Tablet / Desktop) */}
              <div className="w-full max-w-full sm:max-w-[620px] md:max-w-[740px] lg:max-w-[840px] h-[400px] sm:h-[470px] md:h-[520px] lg:h-[540px] mx-auto flex items-center justify-center overflow-visible">
                <CardSwap
                  ref={swapRef}
                  width={680}
                  height={430}
                  cardDistance={36}
                  verticalDistance={36}
                  delay={5000}
                  autoplay={true}
                  pauseOnHover={true}
                  draggable={true}
                  theme="dark"
                  onChange={setActiveIndex}
                >
                  {OFFICIAL_CHALLENGE_TRACKS.map((trk, idx) => {
                    const meta = TRACK_META[idx % TRACK_META.length];
                    const Icon = meta.icon;
                    return (
                      <Card
                        key={trk.id}
                        customClass={`!rounded-[22px] !border !bg-[#140e0a] ${meta.accentBorder} p-6 sm:p-8 md:p-9 flex flex-col justify-between shadow-2xl select-none`}
                      >
                        {/* Card Header: Track/Sub-track + Portal Micrologo */}
                        <div className="space-y-5">
                          <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${meta.accentIcon}`}
                              >
                                <Icon className="h-5 w-5" />
                              </span>
                              <span className="font-mono text-xs sm:text-sm font-semibold tracking-wide text-[#f8cf96] truncate">
                                {meta.headerLabel}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${meta.accentBadge}`}
                            >
                              {trk.code}
                            </span>
                          </div>

                          <div>
                            <h4 className="text-2xl sm:text-3xl font-bold text-[#f3e6cf] tracking-tight">
                              {trk.title}
                            </h4>
                            <p className="text-xs sm:text-sm font-mono text-white/60 mt-1.5">
                              {trk.domain}
                            </p>
                            <p className="text-base sm:text-lg text-[#f3e6cf]/85 mt-4 leading-relaxed">
                              {trk.summary}
                            </p>
                          </div>
                        </div>

                        {/* Card Footer: tags, Kaggle link and the brief. Only the front card's links work,
                            so a click on a card behind it brings that card forward. */}
                        <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap gap-2">
                            {trk.tags.map((tag) => (
                              <span
                                key={tag}
                                className="px-3 py-1 rounded-md text-xs font-mono bg-white/[0.05] border border-white/10 text-[#f3e6cf]/80"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                          <div
                            className={`ml-auto flex shrink-0 items-center gap-5 ${
                              idx === activeIndex ? "" : "pointer-events-none"
                            }`}
                          >
                            {trk.href && (
                              <a
                                href={trk.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                draggable={false}
                                tabIndex={idx === activeIndex ? undefined : -1}
                                className="inline-flex items-center gap-1.5 text-lg sm:text-sm font-mono font-semibold text-[#7dd9ff] hover:underline"
                              >
                                <span>{trk.ctaLabel || "Open"}</span>
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            )}
                            {/* The whole card is scaled down on phones, so the button starts out bigger there. */}
                            <Link
                              href={trk.brief}
                              draggable={false}
                              tabIndex={idx === activeIndex ? undefined : -1}
                              aria-label={`Read the brief: ${trk.title}`}
                              className="inline-flex items-center gap-2 rounded-full bg-[#f8cf96] px-7 py-4 text-xl font-semibold text-[#1d130a] transition-colors hover:bg-[#ffe0b5] sm:px-4 sm:py-2 sm:text-sm"
                            >
                              <span>Read the brief</span>
                              <ArrowRight className="h-5 w-5 sm:h-4 sm:w-4" />
                            </Link>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </CardSwap>
              </div>

              {/* Compact Deck Controls */}
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => swapRef.current?.prev()}
                  aria-label="Previous challenge card"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#16100b] text-ink hover:border-[#f8cf96]/50 transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="font-mono text-xs text-ink-2 min-w-[3.5rem] text-center">
                  {activeIndex + 1} / {OFFICIAL_CHALLENGE_TRACKS.length}
                </span>
                <button
                  type="button"
                  onClick={() => swapRef.current?.next()}
                  aria-label="Next challenge card"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#16100b] text-ink hover:border-[#f8cf96]/50 transition-colors"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
