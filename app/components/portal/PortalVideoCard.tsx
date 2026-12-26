"use client";

import { useState } from "react";
import Image from "next/image";
import { ExternalLink, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const VIDEO_ID = "4-TigHAYH3o";
const VIDEO_LENGTH = "7:08";

/** Where each step starts, in seconds. Same times as the chapters on YouTube. */
const CHAPTERS = [
  { start: 42, label: "Get a team" },
  { start: 167, label: "What leaders and members do" },
  { start: 212, label: "Link Discord" },
  { start: 257, label: "Choose a track" },
  { start: 288, label: "Verify Kaggle for ML" },
  { start: 343, label: "Submit your project" },
];

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// Kept outside the component so it runs once per player, not on every portal refresh.
const focusPlayer = (player: HTMLIFrameElement | null) => player?.focus();

/** The portal walkthrough. YouTube's player loads only after someone presses play. */
export default function PortalVideoCard() {
  const [playing, setPlaying] = useState<{ start: number; run: number } | null>(null);
  const playFrom = (start: number) => setPlaying((prev) => ({ start, run: (prev?.run ?? 0) + 1 }));

  return (
    <section
      aria-labelledby="portal-video-title"
      className="grid overflow-hidden rounded-2xl border border-border bg-card md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]"
    >
      <div className="relative aspect-video self-center bg-[#130d09]">
        {playing ? (
          // A new key gives each jump a fresh player, so the Back button still leaves the page.
          <iframe
            key={playing.run}
            ref={focusPlayer}
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&playsinline=1&rel=0&start=${playing.start}`}
            title="hackieee participant portal walkthrough"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => playFrom(0)}
            aria-label={`Play the portal walkthrough, ${VIDEO_LENGTH} long`}
            className="group absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#f8cf96]"
          >
            <Image
              src="/branding/portal-video-cover.webp"
              alt=""
              fill
              sizes="(min-width: 768px) 604px, 100vw"
              loading="eager"
              className="object-cover"
            />
            {/* In the corner, so it never covers the name carved in the sand. */}
            <span className="absolute bottom-3 left-3 inline-flex h-9 items-center gap-2 rounded-lg bg-[#f8cf96] px-3.5 text-[13px] font-medium text-[#1e140a] group-hover:bg-[#ffe0b0]">
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Play video
            </span>
            <span className="absolute bottom-3 right-3 rounded-md bg-black/80 px-1.5 py-0.5 font-mono text-xs text-white">
              {VIDEO_LENGTH}
            </span>
          </button>
        )}
      </div>

      <div className="flex flex-col p-5">
        <h2 id="portal-video-title" className="text-sm font-semibold text-foreground">
          See how the portal works
        </h2>
        <p className="mt-0.5 text-[13px] leading-relaxed text-[#8f7f66]">
          Watch it all, or jump to the step you need.
        </p>
        <ul className="-mx-2 mt-3 space-y-0.5">
          {CHAPTERS.map(({ start, label }) => {
            const active = playing?.start === start;
            return (
              <li key={start}>
                <button
                  type="button"
                  onClick={() => playFrom(start)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-left text-[13px]",
                    active
                      ? "bg-[#1f160e] text-[#f8cf96]"
                      : "text-[#d9c7a8] hover:bg-[#1a130d] hover:text-foreground"
                  )}
                >
                  <span className="w-8 shrink-0 font-mono text-xs text-[#f8cf96]">{formatTime(start)}</span>
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
        <a
          href={`https://youtu.be/${VIDEO_ID}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex w-fit items-center gap-1.5 pt-3 text-xs font-medium text-[#f8cf96] hover:underline"
        >
          Watch on YouTube
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
