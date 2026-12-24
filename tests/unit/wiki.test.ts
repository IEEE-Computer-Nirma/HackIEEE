import { describe, expect, it } from "vitest";
import { TRACK_BRIEFS } from "@/app/data/dev-themes";
import { TERMS_SECTIONS } from "@/app/data/terms";
import { WIKI_TRACKS } from "@/app/data/wiki";
import { OFFICIAL_CHALLENGE_TRACKS } from "@/app/lib/timeline-config";

describe("track wiki", () => {
  it("has a page for every brief the site links to, and links to every page", () => {
    const pages = WIKI_TRACKS.map(({ slug }) => `/wiki/${slug}`).sort();
    expect(Object.values(TRACK_BRIEFS).sort()).toEqual(pages);
  });

  it("links only to sections of the terms that exist", () => {
    const ids = TERMS_SECTIONS.flatMap(({ id, clauses = [] }) => [id, ...clauses.map((clause) => clause.id)]);
    const links = WIKI_TRACKS.flatMap(({ meta, sections }) => [
      ...meta.map(({ href }) => href),
      ...sections.flatMap(({ refs = [] }) => refs.map(({ href }) => href)),
    ]).filter((href) => href?.startsWith("/terms#"));
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) expect(ids).toContain(href?.split("#")[1]);
  });

  it("sends each home page card to the brief of its own track", () => {
    for (const { title, brief } of OFFICIAL_CHALLENGE_TRACKS) {
      expect(WIKI_TRACKS.find(({ slug }) => brief === `/wiki/${slug}`)?.title).toBe(title);
    }
  });
});
