import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import PrizeSand from "./PrizeSand";
import { getAuthNavMode } from "../flags";

export default async function Prizes() {
  const mode = await getAuthNavMode();
  const registrationActive = mode === "registration_only" || mode === "both";

  return (
    <section id="prizes" className="relative scroll-mt-0">
      <PrizeSand>
        <div className="reveal max-w-3xl">
          <p className="eyebrow">03 — Prizes</p>
          <h2 className="section-title mt-5">Prize Pool</h2>
          <p className="section-lead mt-5 md:max-w-none">
            Two tracks with the same prizes, and Kiro credits for everyone who takes part.
          </p>
        </div>
      </PrizeSand>

      <div className="relative z-10 px-5 pb-24 pt-16 md:px-8 md:pb-36 md:pt-24">
        <div className="reveal mx-auto flex w-full max-w-6xl flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h3 className="prize-credits">
              <Image
                src="/collab/kiro-logo.webp"
                alt="Kiro"
                width={2000}
                height={511}
                unoptimized
                className="prize-credits__logo"
              />{" "}
              credits for every&nbsp;participant
            </h3>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-2">
              Winners and runners-up get Kiro credits on top of the prize money. Credits depend on availability and
              per-team limits, as set out in the{" "}
              <Link href="/terms" className="text-sand underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-sand">
                official rules
              </Link>
              .
            </p>
          </div>
          {registrationActive && (
            <Link href="/register" prefetch={true} data-no-transition className="btn btn-sand shrink-0 self-start lg:self-auto">
              Register for HackIEEE <ArrowRight size={18} strokeWidth={1.75} />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
