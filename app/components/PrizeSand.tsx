"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { PLACES, PRIZE_TRACKS, TOTAL_POOL, TRACK_POOL } from "../data/prizes";

/* The prize money, drawn in sand. The same grains keep remixing themselves:
   the total, the two tracks, the four places, and back. A number at rest is
   perfectly still, with a little spice drifting off it; only the pointer
   stirs it.

   The numbers are real text laid out by CSS, and prizeSandEngine.ts pours the
   sand over them. Without motion or WebGL the text itself is shown (see
   .prize-scene in globals.css). */

/* One string, so each number is a single text node the canvas can measure. */
const dollars = (amount: number) => `$${amount}`;

/* Must match the media query around the moving layout in globals.css. */
const MOTION_QUERY = "(prefers-reduced-motion: no-preference) and (scripting: enabled)";

export default function PrizeSand({ children }: { children: ReactNode }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const stage = stageRef.current;
    const mount = canvasRef.current;
    if (!scene || !stage || !mount) return;

    // Nothing is built until the visitor is about a screen away.
    let stop: (() => void) | undefined;
    let visits = 0; // a download that finishes too late is ignored
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        const visit = ++visits;
        void import("./prizeSandEngine").then(({ startSand }) => {
          if (visit === visits) stop = startSand(scene, stage, mount);
        });
      },
      { rootMargin: "120% 0px" },
    );
    const media = window.matchMedia(MOTION_QUERY);
    const watch = () => {
      visits++;
      near.disconnect();
      stop?.();
      stop = undefined;
      if (media.matches) near.observe(scene);
    };
    watch();
    media.addEventListener("change", watch);
    return () => {
      media.removeEventListener("change", watch);
      visits++;
      near.disconnect();
      stop?.();
    };
  }, []);

  return (
    <div ref={sceneRef} className="prize-scene">
      <div ref={canvasRef} className="prize-canvas" aria-hidden="true" />

      <div className="prize-head">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </div>

      <div ref={stageRef} className="prize-stage">
        <div className="prize-beat" data-beat="1">
          <div className="prize-total">
            <p className="prize-num" data-sand="total" data-amount={TOTAL_POOL}>
              {dollars(TOTAL_POOL)}
            </p>
            <div className="prize-caption">
              <p className="text-xl font-medium tracking-tight text-ink md:text-3xl">across two tracks</p>
            </div>
          </div>
        </div>

        {/* The next beat repeats these totals, so assistive tech skips this one. */}
        <div className="prize-beat prize-beat--tracks" data-beat="2" aria-hidden="true">
          <div className="prize-cols">
            {PRIZE_TRACKS.map((track) => (
              <div key={track.id}>
                <p className="prize-num" data-sand="track" data-track={track.id} data-amount={TRACK_POOL}>
                  {dollars(TRACK_POOL)}
                </p>
                <div className="prize-caption">
                  <p className="text-xl font-medium tracking-tight text-ink md:text-3xl">{track.name}</p>
                  <p className="mt-2 text-base text-ink-2">{track.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="prize-beat prize-beat--places" data-beat="3">
          <div className="prize-cols">
            {PRIZE_TRACKS.map((track) => (
              <div key={track.id}>
                <h3 className="prize-caption prize-track">
                  {track.name} <span>{dollars(TRACK_POOL)}</span>
                </h3>
                {PLACES.map((place) => (
                  <div key={place.id} className="prize-place">
                    <p
                      className="prize-num"
                      data-sand="place"
                      data-track={track.id}
                      data-place={place.id}
                      data-amount={place.amount}
                    >
                      {dollars(place.amount)}
                    </p>
                    <p className="prize-caption prize-place__label">
                      {place.label} <span>+ {place.credits} Kiro credits per member</span>
                    </p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
