import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Footer from "@/app/components/Footer";
import StructuredData from "@/app/components/StructuredData";
import WikiDocument from "@/app/components/WikiDocument";
import { WIKI_TRACKS } from "@/app/data/wiki";
import { pageMetadata } from "@/app/lib/seo";
import { breadcrumbStructuredData } from "@/app/lib/structured-data";

type Props = { params: Promise<{ track: string }> };

const findTrack = async (params: Props["params"]) => {
  const { track } = await params;
  return WIKI_TRACKS.find((item) => item.slug === track);
};

export function generateStaticParams() {
  return WIKI_TRACKS.map(({ slug }) => ({ track: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const track = await findTrack(params);
  if (!track) return {};
  return pageMetadata({ ...track.seo, path: `/wiki/${track.slug}` });
}

export default async function WikiTrackPage({ params }: Props) {
  const track = await findTrack(params);
  if (!track) notFound();

  return (
    <main className="relative flex min-h-screen flex-col bg-black text-zinc-100">
      <StructuredData
        data={breadcrumbStructuredData(
          { name: "Track Wiki", path: "/wiki" },
          { name: track.title, path: `/wiki/${track.slug}` },
        )}
      />
      {/* Keyed, so moving to another track starts with its sections open. */}
      <WikiDocument
        key={track.slug}
        title={track.title}
        meta={track.meta}
        sections={track.sections}
        back={{ href: "/wiki", label: "All tracks" }}
      >
        <nav aria-label="Other tracks" className="mt-12 border-t border-white/10 pt-6">
          <h2 className="text-sm font-medium text-neutral-400">Other tracks</h2>
          <ul className="mt-3 space-y-2.5">
            {WIKI_TRACKS.filter((item) => item !== track).map((item) => (
              <li key={item.slug}>
                <Link
                  href={`/wiki/${item.slug}`}
                  data-no-transition
                  className="text-[15px] text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </WikiDocument>
      <Footer blackSurface />
    </main>
  );
}
