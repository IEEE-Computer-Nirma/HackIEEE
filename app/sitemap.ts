import type { MetadataRoute } from "next";
import { FAQ_UPDATED } from "./data/faq";
import { WIKI_TRACKS } from "./data/wiki";
import { absoluteUrl } from "./lib/seo";

/* The day each page's content last changed. Search engines ignore the dates of a
   sitemap that says everything changed today. */
const UPDATED = { home: "2026-12-26", terms: "2026-12-26", wiki: "2026-12-24" };

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl("/"), lastModified: UPDATED.home },
    { url: absoluteUrl("/faq"), lastModified: FAQ_UPDATED },
    { url: absoluteUrl("/wiki"), lastModified: UPDATED.wiki },
    ...WIKI_TRACKS.map(({ slug }) => ({ url: absoluteUrl(`/wiki/${slug}`), lastModified: UPDATED.wiki })),
    { url: absoluteUrl("/terms"), lastModified: UPDATED.terms },
    { url: absoluteUrl("/register") },
  ];
}
