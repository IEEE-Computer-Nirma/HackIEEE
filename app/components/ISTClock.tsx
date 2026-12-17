"use client";

import { Fragment, useEffect, useState } from "react";

const DIGITS: Record<string, string[]> = {
  "0": ["11111", "10001", "10001", "10001", "10001", "10001", "11111"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["11111", "00001", "00001", "11111", "10000", "10000", "11111"],
  "3": ["11111", "00001", "00001", "01111", "00001", "00001", "11111"],
  "4": ["10001", "10001", "10001", "11111", "00001", "00001", "00001"],
  "5": ["11111", "10000", "10000", "11111", "00001", "00001", "11111"],
  "6": ["11111", "10000", "10000", "11111", "10001", "10001", "11111"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["11111", "10001", "10001", "11111", "10001", "10001", "11111"],
  "9": ["11111", "10001", "10001", "11111", "00001", "00001", "11111"],
};

const TARGET_DATE_ISO = "2027-01-02T00:00:00+05:30";
const TARGET_TIMESTAMP_MS = Date.parse(TARGET_DATE_ISO);

interface CountdownSegment {
  value: string;
  label: string;
}

function getCountdownSegments(now: Date | null): CountdownSegment[] {
  if (!now) {
    return [
      { value: "00", label: "Days" },
      { value: "00", label: "Hrs" },
      { value: "00", label: "Min" },
      { value: "00", label: "Sec" },
    ];
  }

  const remainingSeconds = Math.max(
    0,
    Math.floor((TARGET_TIMESTAMP_MS - now.getTime()) / 1000),
  );
  const days = Math.floor(remainingSeconds / 86400);
  const hours = Math.floor((remainingSeconds % 86400) / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;

  return [
    { value: String(days).padStart(2, "0"), label: "Days" },
    { value: String(hours).padStart(2, "0"), label: "Hrs" },
    { value: String(minutes).padStart(2, "0"), label: "Min" },
    { value: String(seconds).padStart(2, "0"), label: "Sec" },
  ];
}

function DotDigit({ digit }: { digit: string }) {
  const rows = DIGITS[digit] ?? DIGITS["0"];

  return (
    <span className="grid grid-cols-5 gap-[2px] sm:gap-[2.5px]" aria-hidden="true">
      {rows.flatMap((row, rowIndex) =>
        [...row].map((dot, columnIndex) => (
          <span
            key={`${rowIndex}-${columnIndex}`}
            className={`h-[3px] w-[3px] rounded-full sm:h-1 sm:w-1 ${
              dot === "1" ? "bg-sand" : "bg-white/[0.07]"
            }`}
          />
        )),
      )}
    </span>
  );
}

function DotColon() {
  return (
    <span className="grid grid-rows-7 gap-[2px] sm:gap-[2.5px]" aria-hidden="true">
      {Array.from({ length: 7 }, (_, rowIndex) => (
        <span
          key={rowIndex}
          className={`h-[3px] w-[3px] rounded-full sm:h-1 sm:w-1 ${
            rowIndex === 2 || rowIndex === 4 ? "bg-spice" : "bg-transparent"
          }`}
        />
      ))}
    </span>
  );
}

export default function ISTClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    const initialTimer = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 1000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, []);

  const segments = getCountdownSegments(now);
  const formattedCountdown = segments.map((s) => s.value).join(":");

  return (
    <section
      aria-label="Countdown to January 2, 2027 IST"
      className="relative w-fit max-w-full overflow-hidden rounded-2xl border border-white/10 bg-black/50 px-3.5 pt-2 pb-2.5 shadow-2xl backdrop-blur-xl transition-all duration-300 hover:border-spice/40 hover:bg-black/65 sm:px-5 sm:pt-2.5 sm:pb-3"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-sand/25 to-transparent"
      />
      <div className="mb-2 flex items-center justify-between gap-4 sm:mb-2.5">
        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-3 sm:text-[10px]">
          HackIEEE 2027
        </p>
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-sand/85 sm:text-[10px]">
          2 Jan 2027 · IST
        </p>
      </div>
      <time
        dateTime={TARGET_DATE_ISO}
        aria-label={`${formattedCountdown} until January 2, 2027 IST`}
        aria-live="off"
        className="flex items-start justify-center gap-1.5 sm:gap-2"
      >
        <span className="sr-only">{formattedCountdown}</span>
        {segments.map((segment, segmentIndex) => (
          <Fragment key={segment.label}>
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-[3px] sm:gap-1">
                {segment.value.split("").map((digit, digitIndex) => (
                  <DotDigit key={`${segment.label}-${digitIndex}`} digit={digit} />
                ))}
              </div>
              <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-ink-3 sm:text-[9px]">
                {segment.label}
              </span>
            </div>
            {segmentIndex < segments.length - 1 ? <DotColon /> : null}
          </Fragment>
        ))}
      </time>
    </section>
  );
}
