"use client";

import React, { useEffect, useState, useRef, useId } from "react";
import Link from "next/link";
import { ArrowRight, Lock, Unlock, ShieldAlert, Sparkles, Terminal } from "lucide-react";
import {
  getProblemStatementDate,
  getRegistrationEndDate,
  getTimelinePhase,
  TimelinePhase,
} from "@/app/lib/timeline-config";

const CYPHER_GLYPHS = "0123456789ABCDEF#%&*<>§ØλΔΨΞZ";

function scrambleText(actual: string, intensity = 1): string {
  return actual
    .split("")
    .map((char) => {
      if (char === ":" || char === " " || char === "[" || char === "]") return char;
      if (Math.random() > 0.45 * intensity) return char;
      return CYPHER_GLYPHS[Math.floor(Math.random() * CYPHER_GLYPHS.length)];
    })
    .join("");
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
}

function calculateTimeRemaining(targetMs: number): TimeRemaining {
  const now = Date.now();
  const diff = Math.max(0, targetMs - now);

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  return { days, hours, minutes, seconds, totalMs: diff };
}

export default function CypherTimer() {
  const [mounted, setMounted] = useState(false);
  const [phase, setPhase] = useState<TimelinePhase>("sealed");
  const [time, setTime] = useState<TimeRemaining>({ days: 0, hours: 0, minutes: 0, seconds: 0, totalMs: 0 });
  const [isScrambling, setIsScrambling] = useState(false);
  const [displayDigits, setDisplayDigits] = useState({
    days: "00",
    hours: "00",
    minutes: "00",
    seconds: "00",
  });

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setMounted(true);
    const update = () => {
      const now = Date.now();
      const currentPhase = getTimelinePhase(now);
      setPhase(currentPhase);

      const targetMs =
        currentPhase === "sealed"
          ? getProblemStatementDate().getTime()
          : getRegistrationEndDate().getTime();

      const rem = calculateTimeRemaining(targetMs);
      setTime(rem);

      const realD = String(rem.days).padStart(2, "0");
      const realH = String(rem.hours).padStart(2, "0");
      const realM = String(rem.minutes).padStart(2, "0");
      const realS = String(rem.seconds).padStart(2, "0");

      // Brief cypher scramble on tick
      setIsScrambling(true);
      setDisplayDigits({
        days: scrambleText(realD, 0.8),
        hours: scrambleText(realH, 0.8),
        minutes: scrambleText(realM, 0.8),
        seconds: scrambleText(realS, 0.9),
      });

      // Settle digits after 120ms
      const settleTimeout = setTimeout(() => {
        setDisplayDigits({
          days: realD,
          hours: realH,
          minutes: realM,
          seconds: realS,
        });
        setIsScrambling(false);
      }, 120);

      return () => clearTimeout(settleTimeout);
    };

    update();
    timerRef.current = setInterval(update, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  if (!mounted) {
    return (
      <div className="card mt-8 p-6 md:p-8 bg-[#120b07]/90 border-[rgba(248,207,150,0.18)]">
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-white/5 rounded w-1/3"></div>
          <div className="h-16 bg-white/5 rounded w-2/3"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="card mt-8 overflow-hidden bg-gradient-to-b from-[#160e09]/95 via-[#120a06]/98 to-[#0b0604] border-[rgba(248,207,150,0.22)] shadow-[0_16px_50px_rgba(0,0,0,0.6)] backdrop-blur-xl">
      {/* Terminal Top Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-[rgba(248,207,150,0.14)] bg-[rgba(248,207,150,0.03)] text-xs font-mono">
        <div className="flex items-center gap-2 text-ink-2">
          <span
            className={`w-2 h-2 rounded-full animate-ping ${
              phase === "sealed"
                ? "bg-amber-400"
                : phase === "unlocked_24h"
                ? "bg-emerald-400"
                : "bg-red-400"
            }`}
          />
          <Terminal size={14} className="text-spice" />
          <span className="tracking-wider uppercase">
            CYPH-VLT-02 // {phase === "sealed" ? "SEALED" : phase === "unlocked_24h" ? "UNSEALED" : "LOCKED"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {phase === "sealed" && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] uppercase font-semibold tracking-wider bg-amber-500/10 border border-amber-500/30 text-amber-300">
              <Lock size={11} /> Cryptographically Sealed
            </span>
          )}
          {phase === "unlocked_24h" && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] uppercase font-semibold tracking-wider bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
              <Unlock size={11} /> 24H Grace Window Active
            </span>
          )}
          {phase === "ended" && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] uppercase font-semibold tracking-wider bg-red-500/10 border border-red-500/30 text-red-300">
              <ShieldAlert size={11} /> Registrations Terminated
            </span>
          )}
        </div>
      </div>

      {/* Main Countdown Display Body */}
      <div className="p-6 md:p-8">
        {/* Phase 1: Sealed State (Countdown to PS Launch) */}
        {phase === "sealed" && (
          <div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
              <div>
                <p className="eyebrow mb-2">Protocol: Countdown to Unlock</p>
                <h4 className="text-xl md:text-2xl font-bold tracking-tight text-ink font-sans">
                  Problem Statement Declaration Countdown
                </h4>
              </div>
              <p className="text-xs font-mono text-ink-2">
                TARGET: <span className="text-[#f8cf96]">DEC 20, 2026 00:00:00 IST</span>
              </p>
            </div>

            {/* Cypher Timer Digits */}
            <div className="grid grid-cols-4 gap-2 sm:gap-4 max-w-xl my-4 text-center">
              {/* Days */}
              <div className="relative group flex flex-col items-center justify-center p-3 sm:p-4 rounded-xl bg-[#0a0604] border border-[rgba(248,207,150,0.16)] shadow-inner">
                <span className="text-2xl sm:text-4xl md:text-5xl font-mono font-bold tracking-wider text-[#f8cf96] tabular-nums">
                  {displayDigits.days}
                </span>
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-ink-2 mt-1">
                  Days
                </span>
              </div>

              {/* Hours */}
              <div className="relative group flex flex-col items-center justify-center p-3 sm:p-4 rounded-xl bg-[#0a0604] border border-[rgba(248,207,150,0.16)] shadow-inner">
                <span className="text-2xl sm:text-4xl md:text-5xl font-mono font-bold tracking-wider text-[#f8cf96] tabular-nums">
                  {displayDigits.hours}
                </span>
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-ink-2 mt-1">
                  Hours
                </span>
              </div>

              {/* Minutes */}
              <div className="relative group flex flex-col items-center justify-center p-3 sm:p-4 rounded-xl bg-[#0a0604] border border-[rgba(248,207,150,0.16)] shadow-inner">
                <span className="text-2xl sm:text-4xl md:text-5xl font-mono font-bold tracking-wider text-[#f8cf96] tabular-nums">
                  {displayDigits.minutes}
                </span>
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-ink-2 mt-1">
                  Mins
                </span>
              </div>

              {/* Seconds */}
              <div className="relative group flex flex-col items-center justify-center p-3 sm:p-4 rounded-xl bg-[#0a0604] border border-[rgba(248,207,150,0.16)] shadow-inner">
                <span
                  className={`text-2xl sm:text-4xl md:text-5xl font-mono font-bold tracking-wider tabular-nums transition-colors ${
                    isScrambling ? "text-spice" : "text-[#f8cf96]"
                  }`}
                >
                  {displayDigits.seconds}
                </span>
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-ink-2 mt-1">
                  Secs
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-ink-2 mt-4 leading-relaxed font-sans max-w-2xl">
              Problem statements remain securely encrypted inside the vault until the countdown reaches zero.
              Once unlocked, an emergency <strong className="text-[#f8cf96]">24-hour registration grace period</strong> will commence before the registration portal permanently terminates.
            </p>
          </div>
        )}

        {/* Phase 2: Unlocked 24H Grace Period (Countdown to Registration End) */}
        {phase === "unlocked_24h" && (
          <div>
            <div className="p-4 mb-6 rounded-xl bg-gradient-to-r from-emerald-950/40 via-amber-950/20 to-transparent border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shrink-0">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h4 className="text-base font-bold text-emerald-200 uppercase tracking-wider font-mono">
                    Problem Statements Unlocked // Vault Decrypted
                  </h4>
                  <p className="text-xs text-ink-2 mt-0.5 font-sans">
                    Official challenge tracks are now declared. Final 24-hour registration countdown is active!
                  </p>
                </div>
              </div>

              <Link
                href="/register"
                className="btn btn-sand !py-2 !px-5 !text-xs font-bold rounded-full uppercase tracking-wider shrink-0 flex items-center gap-1.5 shadow-lg !text-[#1d130a]"
                style={{ color: "#1d130a" }}
              >
                <span>Register Now</span>
                <ArrowRight size={14} className="!text-[#1d130a]" />
              </Link>
            </div>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
              <div>
                <p className="eyebrow mb-1 !text-red-400">Emergency Protocol: Final Cutoff</p>
                <h4 className="text-xl md:text-2xl font-bold tracking-tight text-ink font-sans">
                  Registration Closes In:
                </h4>
              </div>
              <p className="text-xs font-mono text-ink-2">
                DEADLINE: <span className="text-red-400 font-bold">24 HOURS POST-LAUNCH</span>
              </p>
            </div>

            {/* Cypher Timer (Hours : Mins : Secs) */}
            <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-md my-4 text-center">
              {/* Hours */}
              <div className="p-3 sm:p-4 rounded-xl bg-[#0a0604] border border-amber-500/30 shadow-inner">
                <span className="text-3xl sm:text-5xl font-mono font-bold tracking-wider text-amber-300 tabular-nums">
                  {displayDigits.hours}
                </span>
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-ink-2 mt-1 block">
                  Hours
                </span>
              </div>

              {/* Minutes */}
              <div className="p-3 sm:p-4 rounded-xl bg-[#0a0604] border border-amber-500/30 shadow-inner">
                <span className="text-3xl sm:text-5xl font-mono font-bold tracking-wider text-amber-300 tabular-nums">
                  {displayDigits.minutes}
                </span>
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-ink-2 mt-1 block">
                  Mins
                </span>
              </div>

              {/* Seconds */}
              <div className="p-3 sm:p-4 rounded-xl bg-[#0a0604] border border-amber-500/30 shadow-inner">
                <span className="text-3xl sm:text-5xl font-mono font-bold tracking-wider text-spice tabular-nums">
                  {displayDigits.seconds}
                </span>
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-ink-2 mt-1 block">
                  Secs
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-ink-2 mt-4 leading-relaxed font-sans max-w-2xl">
              As per HackIEEE regulations, registrations remain accessible for strictly 24 hours following the release of problem statements.
              Once this timer expires, all registration routes and API endpoints will be sealed.
            </p>
          </div>
        )}

        {/* Phase 3: Registration Ended State */}
        {phase === "ended" && (
          <div>
            <div className="p-4 mb-4 rounded-xl bg-red-950/20 border border-red-500/30 flex items-center gap-3">
              <ShieldAlert className="text-red-400 shrink-0" size={24} />
              <div>
                <h4 className="text-sm sm:text-base font-bold text-red-300 uppercase tracking-wider font-mono">
                  Registration Window Terminated
                </h4>
                <p className="text-xs text-ink-2 mt-0.5 font-sans">
                  The 24-hour post-launch registration window has officially ended. Problem statements remain unlocked below for registered participants.
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-black/60 border border-white/10 font-mono text-xs text-white/50">
              <span>CYPHER_STATUS: [00:00:00:00]</span>
              <span>// PORTAL_LOCKED</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
