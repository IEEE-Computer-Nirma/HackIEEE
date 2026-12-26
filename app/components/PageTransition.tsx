"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createRenderer, type Renderer } from "./transition/renderer";
import scene from "./transition/two-moons";

/* Page transition for the public pages. The scene covers the old page, keeps
   moving for as long as the next page needs to load, then uncovers it. */

const HOLD_S = 0.25; // shortest wait, so the new page gets to paint
const MAX_STEP_S = 0.08; // a longer frame than this means the page is still busy
const CALM_S = 0.12; // smooth running needed before the reveal starts...
const MAX_WAIT_S = 1.2; // ...unless the page never calms down
const COMPILE_LIMIT_MS = 400; // then the plain fade takes over
const CARRY_COMPILE_LIMIT_MS = 1500; // after a reload the screen is already covered
const STUCK_MS = 8000; // no new page by then: let the browser load it itself

/* Next reloads the whole page when leaving a 404. This note lets the new page
   pick the scene up where the old one stopped. */
const CARRY_KEY = "hackieee-page-transition";
const CARRY_LIMIT_MS = 15000;

const EXCLUDED = ["/portal", "/register", "/registration", "/login", "/admin"];
// Never delay or hijack auth, registration, admin, or Participants Portal routes
const isExcluded = (path: string) => EXCLUDED.some((prefix) => path.startsWith(prefix));

function setCarry(on: boolean) {
  try {
    if (on) sessionStorage.setItem(CARRY_KEY, String(Date.now()));
    else sessionStorage.removeItem(CARRY_KEY);
  } catch {}
}

function wasCarried() {
  try {
    return Date.now() - Number(sessionStorage.getItem(CARRY_KEY)) < CARRY_LIMIT_MS;
  } catch {
    return false;
  }
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/* The page a click on this link would open, or null when it isn't ours to animate. */
function transitionTarget(target: EventTarget | null) {
  const anchor = (target as Element | null)?.closest?.("a");
  if (!anchor || anchor.hasAttribute("download")) return null;
  if (anchor.target && anchor.target !== "_self") return null;
  if (anchor.dataset.noTransition !== undefined) return null;

  const raw = anchor.getAttribute("href");
  if (!raw || raw.startsWith("#")) return null;

  let url: URL;
  try {
    url = new URL(anchor.href, window.location.href);
  } catch {
    return null;
  }
  if (url.origin !== window.location.origin) return null;
  if (url.pathname === window.location.pathname) return null;
  if (isExcluded(url.pathname) || /\.\w+$/.test(url.pathname)) return null;
  return { anchor, href: url.pathname + url.search + url.hash };
}

export default function PageTransition() {
  const pathname = usePathname();
  return isExcluded(pathname) ? null : <Curtain pathname={pathname} />;
}

function Curtain({ pathname }: { pathname: string }) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const arrivedRef = useRef(false);

  useEffect(() => {
    arrivedRef.current = true;
  }, [pathname]);

  useEffect(() => {
    const root = rootRef.current;
    const host = sceneRef.current;
    const veil = veilRef.current;
    const label = labelRef.current;
    if (!root || !host || !veil || !label) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer: Renderer | null | undefined;
    let raf = 0;
    let stuck: number | undefined;

    const settle = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      window.clearTimeout(stuck);
      setCarry(false);
      root.classList.remove("is-active");
      veil.style.opacity = "0";
      label.style.opacity = "0";
      renderer?.destroy();
      renderer = undefined;
    };

    // Compiling takes a moment, so it starts when the pointer reaches a link.
    const prepare = () => {
      if (renderer?.lost()) {
        renderer.destroy();
        renderer = undefined;
      }
      if (renderer === undefined) renderer = createRenderer(host, scene.fragment);
    };

    // Without a href the page is already the new one, and only the reveal is left.
    const start = (href: string | null, origin = { x: 0.5, y: 0.5 }) => {
      prepare();
      root.classList.add("is-active");
      veil.style.opacity = href ? "0" : "1";

      const startedAt = performance.now();
      let compiled = false;
      let last = 0;
      let time = href ? 0 : scene.coverS;
      let pushed = !href;
      let revealAt = time + HOLD_S;
      let latest = time + MAX_WAIT_S;

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (!last) {
          compiled = renderer?.ready() ?? false;
          const limit = href ? COMPILE_LIMIT_MS : CARRY_COMPILE_LIMIT_MS;
          if (renderer && !compiled && now - startedAt < limit) return;
          last = now;
        }
        // Mounting the next page can block for a while; a capped step pauses the
        // scene there instead of skipping ahead.
        const elapsed = (now - last) / 1000;
        time += Math.min(elapsed, MAX_STEP_S);
        last = now;

        const cover = clamp(time / scene.coverS);
        if (href && cover === 1 && !pushed) {
          pushed = true;
          arrivedRef.current = false;
          setCarry(true);
          router.push(href);
          stuck = window.setTimeout(() => {
            if (!arrivedRef.current) window.location.assign(href);
          }, STUCK_MS);
        }
        if (pushed && !arrivedRef.current) {
          revealAt = time + HOLD_S;
          latest = time + MAX_WAIT_S;
        } else if (elapsed > MAX_STEP_S && time < revealAt) {
          revealAt = Math.min(latest, Math.max(revealAt, time + CALM_S));
        }
        const reveal = pushed ? clamp((time - revealAt) / scene.revealS) : 0;
        if (reveal === 1) return settle();

        const held = pushed ? Math.min(time, revealAt) - scene.coverS : 0;
        const drawn = compiled && renderer?.draw({ time, held, cover, reveal, origin });
        veil.style.opacity = drawn ? "0" : String(cover * (1 - reveal));
        const word = clamp((cover - 0.72) / 0.28) * (1 - clamp(reveal * 4));
        label.style.opacity = String(word);
        label.style.transform = `translateY(${scene.labelY}vh) scale(${0.8 + 0.2 * word + 1.6 * reveal})`;
      };
      raf = requestAnimationFrame(frame);
    };

    const onIntent = (event: Event) => {
      if (reduced.matches) return;
      const link = transitionTarget(event.target);
      if (!link) return;
      prepare();
      router.prefetch(link.href);
    };

    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        reduced.matches
      ) {
        return;
      }
      const link = transitionTarget(event.target);
      if (!link) return;

      event.preventDefault();
      event.stopPropagation();
      if (raf) return;

      // Enter on a focused link reports no pointer position: open on the link itself.
      let { clientX: x, clientY: y } = event;
      if (event.detail === 0) {
        const box = link.anchor.getBoundingClientRect();
        x = box.left + box.width / 2;
        y = box.top + box.height / 2;
      }
      start(link.href, { x: x / window.innerWidth, y: y / window.innerHeight });
    };

    // Restored from the back/forward cache after the browser loaded the page itself.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) settle();
    };

    // The first-visit intro has its own entrance, so it wins over the reveal.
    if (wasCarried() && !document.querySelector(".intro:not(.is-done)")) start(null);
    else setCarry(false);

    document.addEventListener("click", onClick, true);
    document.addEventListener("pointerover", onIntent, { passive: true });
    document.addEventListener("focusin", onIntent);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("pointerover", onIntent);
      document.removeEventListener("focusin", onIntent);
      window.removeEventListener("pageshow", onPageShow);
      cancelAnimationFrame(raf);
      window.clearTimeout(stuck);
      renderer?.destroy();
    };
  }, [router]);

  return (
    <div ref={rootRef} className="page-curtain" aria-hidden="true">
      <div ref={veilRef} className="page-curtain__veil" />
      <div ref={sceneRef} className="page-curtain__scene" />
      <span ref={labelRef} className="page-curtain__label">
        HackIEEE
      </span>
    </div>
  );
}
