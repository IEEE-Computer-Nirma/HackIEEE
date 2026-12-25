import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { HOME_FAQ } from "../data/faq";

const ROW = "flex items-center justify-between gap-6 px-5 py-5 md:px-8 md:py-6";

export default function Faq() {
  return (
    <section id="faq" className="relative scroll-mt-4 px-5 py-24 md:px-8 md:py-36">
      <div className="mx-auto w-full max-w-6xl">
        <div className="reveal">
          <p className="eyebrow">05 — FAQ</p>
          <h2 className="section-title mt-5 max-[450px]:text-[calc((100vw-2.5rem)/10.9)]!">Frequently asked questions</h2>
        </div>

        <div className="reveal card mt-12 divide-y divide-line overflow-hidden md:mt-16">
          {HOME_FAQ.map(({ id, title, paragraphs }, i) => (
            <details
              key={id}
              name="home-faq"
              open={i === 0}
              className="group [interpolate-size:allow-keywords] details-content:h-0 details-content:overflow-clip details-content:transition-[height,content-visibility] details-content:transition-discrete details-content:duration-300 open:details-content:h-auto motion-reduce:details-content:transition-none"
            >
              <summary
                className={`${ROW} cursor-pointer list-none text-ink transition-colors hover:text-sand focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sand [&::-webkit-details-marker]:hidden`}
              >
                <h3 className="text-lg font-medium tracking-tight md:text-xl">{title}</h3>
                <Plus
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="shrink-0 text-spice transition-transform duration-300 group-open:rotate-45"
                />
              </summary>
              <div className="max-w-[75ch] space-y-3 px-5 pb-6 text-base leading-relaxed text-ink-2 md:px-8 md:pb-7">
                {paragraphs?.map((text) => <p key={text}>{text}</p>)}
              </div>
            </details>
          ))}
          <Link
            href="/faq"
            className={`${ROW} group text-lg font-medium tracking-tight text-sand transition-colors hover:bg-sand/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sand md:text-xl`}
          >
            View more
            <ArrowRight
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 transition-transform duration-300 group-hover:translate-x-1"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
