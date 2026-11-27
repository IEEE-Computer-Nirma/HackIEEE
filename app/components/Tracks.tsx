"use client";

import { useState, useEffect } from "react";
import { Vault } from "@lucasmarkes/hairline/react";
import CypherTimer from "./CypherTimer";
import {
  OFFICIAL_CHALLENGE_TRACKS,
  isProblemStatementUnlocked,
  getTimelinePhase,
  TimelinePhase,
} from "@/app/lib/timeline-config";
import { Layers, ShieldCheck, Cpu, Code2, Globe } from "lucide-react";

const TRACK_ICONS = [Cpu, ShieldCheck, Code2, Layers, Globe];

/* Problem statements and tracks are governed by the Cypher countdown timer.
   Until the declaration date, this section remains sealed inside the Vault.
   Once decrypted, the official unlock statement and all challenge tracks appear,
   accompanied by the 24-hour registration grace period timer. */
export default function Tracks() {
  const [phase, setPhase] = useState<TimelinePhase>("sealed");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const checkPhase = () => {
      setPhase(getTimelinePhase());
    };
    checkPhase();
    const interval = setInterval(checkPhase, 5000);
    return () => clearInterval(interval);
  }, []);

  const isUnlocked = mounted && (phase === "unlocked_24h" || phase === "ended");

  return (
    <section id="tracks" className="relative scroll-mt-4 overflow-hidden px-5 py-24 md:px-8 md:py-36">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 bottom-24 h-96 w-96 rounded-full bg-spice opacity-[0.07] blur-3xl"
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl">
        <div className="reveal max-w-3xl">
          <p className="eyebrow">02 — Tracks & Challenges</p>
          <h2 className="section-title mt-5">Problem Statements</h2>
          <p className="section-lead mt-6">
            Tracks and challenges are governed by the cryptographic lock protocol. Inspect the live cypher timer below for declaration countdown and 24-hour registration cutoff.
          </p>
        </div>

        {/* Live Cypher-Style Timer & Status */}
        <div className="reveal">
          <CypherTimer />
        </div>

        {/* State 1: Sealed Vault Card (Pre-launch) */}
        {!isUnlocked && (
          <div className="reveal card mt-8 flex flex-col-reverse items-stretch gap-6 p-6 sm:flex-row sm:items-center sm:p-8 md:mt-10 md:gap-10 md:p-10">
            <div className="flex-1">
              <p className="eyebrow">Cryptographic Vault</p>
              <h3 className="mt-4 text-2xl font-medium tracking-tight text-ink md:text-3xl">
                Problem Statements: Sealed
              </h3>
              <p className="mt-3 max-w-md text-base leading-relaxed text-ink-2">
                Challenge tracks and problem statements will be decrypted automatically when the countdown timer reaches zero. Registrations remain open until launch plus a strictly enforced 24-hour grace window.
              </p>
            </div>
            {/* A vault: its dial turns with the pointer until the bolts draw back. */}
            <div className="hl-panel w-full shrink-0 sm:w-72">
              <Vault label="A vault door; its dial turns with the pointer until the bolts draw back" play />
            </div>
          </div>
        )}

        {/* State 2: Unlocked Statement & Challenge Tracks (Post-launch) */}
        {isUnlocked && (
          <div className="mt-12 space-y-8">
            <div className="reveal p-6 md:p-8 rounded-2xl bg-gradient-to-r from-[rgba(248,207,150,0.08)] to-transparent border border-[rgba(248,207,150,0.2)]">
              <p className="eyebrow !text-emerald-400">Vault Decrypted — Official Declaration</p>
              <h3 className="mt-3 text-2xl md:text-3xl font-bold tracking-tight text-ink">
                HackIEEE 2027 Challenge Tracks Declared
              </h3>
              <p className="mt-3 text-base text-ink-2 max-w-3xl leading-relaxed">
                The cryptographic vault has been drawn back. Review the official challenge domains below to formulate your project proposal and select your development track.
              </p>
            </div>

            {/* Grid of Unlocked Challenge Tracks */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {OFFICIAL_CHALLENGE_TRACKS.map((trk, idx) => {
                const Icon = TRACK_ICONS[idx % TRACK_ICONS.length];
                return (
                  <div
                    key={trk.id}
                    className="card p-6 md:p-7 flex flex-col justify-between hover:border-[rgba(248,207,150,0.4)] transition-all hover:translate-y-[-2px] bg-[#140e0a]/90"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span className="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-white/5 border border-white/10 text-spice tracking-wider">
                          {trk.code}
                        </span>
                        <div className="w-8 h-8 rounded-lg bg-[rgba(248,207,150,0.06)] border border-[rgba(248,207,150,0.15)] flex items-center justify-center text-[#f8cf96]">
                          <Icon size={16} />
                        </div>
                      </div>

                      <h4 className="text-lg font-bold text-ink tracking-tight font-sans">
                        {trk.title}
                      </h4>
                      <p className="text-xs font-mono text-ink-2 mt-1">
                        Domain: {trk.domain}
                      </p>

                      <p className="text-sm text-ink-2 mt-3 leading-relaxed">
                        {trk.summary}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-white/5 flex flex-wrap gap-1.5">
                      {trk.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/[0.03] border border-white/10 text-ink-2"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
