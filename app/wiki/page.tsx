import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Footer from "@/app/components/Footer";
import StructuredData from "@/app/components/StructuredData";
import WikiTopBar from "@/app/components/WikiTopBar";
import { WIKI_TRACKS } from "@/app/data/wiki";
import { pageMetadata } from "@/app/lib/seo";
import { breadcrumbStructuredData } from "@/app/lib/structured-data";

const TITLE = "HackIEEE 2027 — Track Wiki";

export const metadata = pageMetadata({
  title: "Tracks & Problem Statements",
  description:
    "The four HackIEEE 2027 tracks: FinTech & Market Intelligence, Healthcare & Accessibility, Sustainability & CleanTech, and the ML Challenge on Kaggle.",
  path: "/wiki",
});

export default function WikiPage() {
  return (
    <main className="relative flex min-h-screen flex-col bg-black text-zinc-100">
      <StructuredData data={breadcrumbStructuredData({ name: "Track Wiki", path: "/wiki" })} />
      <div className="min-h-screen bg-black text-white">
        <WikiTopBar title={TITLE} back={{ href: "/", label: "Back to site" }} />

        <article className="mx-auto w-full max-w-[720px] px-6 pb-20 pt-12 sm:pt-16">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-[38px] sm:leading-[1.2]">
            {TITLE}
          </h1>
          <p className="mt-6 text-[15px] leading-relaxed text-neutral-300">
            There are four tracks: three Development Track themes and one Machine Learning challenge hosted
            on Kaggle. Open a track to read its brief. The{" "}
            <Link
              href="/terms"
              data-no-transition
              className="text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
            >
              Terms &amp; Conditions
            </Link>{" "}
            apply to every track. Dates, team size and what to submit are in the{" "}
            <Link
              href="/faq"
              data-no-transition
              className="text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
            >
              FAQ
            </Link>
            .
          </p>

          <ul className="mt-10 border-b border-white/10">
            {WIKI_TRACKS.map((track) => (
              <li key={track.slug} className="border-t border-white/10">
                <Link
                  href={`/wiki/${track.slug}`}
                  data-no-transition
                  className="group flex items-start justify-between gap-6 py-6"
                >
                  <span className="min-w-0">
                    <span className="block text-xl font-semibold tracking-tight text-white underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-white/60">
                      {track.title}
                    </span>
                    <span className="mt-1 block text-sm text-neutral-400">{track.track}</span>
                    <span className="mt-3 block text-[15px] leading-[1.72] text-neutral-300">
                      {track.summary}
                    </span>
                  </span>
                  <ArrowRight
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="mt-1.5 shrink-0 text-neutral-500 transition-colors group-hover:text-white"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </article>
      </div>
      <Footer blackSurface />
    </main>
  );
}
