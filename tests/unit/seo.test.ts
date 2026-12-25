import { describe, expect, it } from "vitest";
import { FAQ_SECTIONS, HOME_FAQ } from "@/app/data/faq";
import { TERMS_SECTIONS } from "@/app/data/terms";
import { WIKI_TRACKS } from "@/app/data/wiki";
import { llmsFull, llmsIndex } from "@/app/lib/llms";
import { SITE_URL, absoluteUrl, pageMetadata } from "@/app/lib/seo";
import { eventStructuredData, faqStructuredData } from "@/app/lib/structured-data";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

const PUBLIC_PAGES = ["/", "/faq", "/wiki", "/terms", "/register", ...WIKI_TRACKS.map(({ slug }) => `/wiki/${slug}`)];

describe("search and AI visibility", () => {
  it("lists every public page in the sitemap once, and nothing private", () => {
    expect(sitemap().map(({ url }) => url).sort()).toEqual(PUBLIC_PAGES.map(absoluteUrl).sort());
  });

  it("lets crawlers read everything but the API", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
      sitemap: `${SITE_URL}/sitemap.xml`,
    });
  });

  it("gives each page its own address and share preview", () => {
    const page = pageMetadata({ title: "FAQ", description: "Answers.", path: "/faq" });
    expect(page.alternates?.canonical).toBe("/faq");
    expect(page.openGraph).toMatchObject({ title: "FAQ | HackIEEE 2027", description: "Answers.", url: "/faq" });
    expect(page.twitter).toMatchObject({ title: "FAQ | HackIEEE 2027", description: "Answers." });
  });

  it("keeps track titles and descriptions short enough to show in full", () => {
    for (const { seo } of WIKI_TRACKS) {
      expect(`${seo.title} | HackIEEE 2027`.length).toBeLessThanOrEqual(60);
      expect(seo.description.length).toBeLessThanOrEqual(160);
    }
  });

  it("answers every question, and links only to pages and clauses that exist", () => {
    const clauses = TERMS_SECTIONS.flatMap(({ clauses = [] }) => clauses.map(({ id }) => `/terms#${id}`));
    expect(new Set(FAQ_SECTIONS.map(({ id }) => id)).size).toBe(FAQ_SECTIONS.length);
    expect(HOME_FAQ).toHaveLength(3);
    for (const { name, acceptedAnswer } of faqStructuredData(FAQ_SECTIONS).mainEntity) {
      expect(name).toMatch(/\?$/);
      expect(acceptedAnswer.text.length).toBeGreaterThan(10);
    }
    for (const { href } of FAQ_SECTIONS.flatMap(({ refs = [] }) => refs)) {
      if (href.startsWith("/")) expect([...PUBLIC_PAGES, "/login", ...clauses]).toContain(href);
    }
  });

  it("stops offering places once registration is closed", () => {
    expect(eventStructuredData(true).offers.availability).toBe("https://schema.org/InStock");
    expect(eventStructuredData(false).offers.availability).toBe("https://schema.org/SoldOut");
  });

  it("writes the AI files with full links to every track, and all of the terms", () => {
    const index = llmsIndex();
    for (const { slug, title } of WIKI_TRACKS) expect(index).toContain(`[${title}](${SITE_URL}/wiki/${slug})`);
    const full = llmsFull();
    for (const { title } of TERMS_SECTIONS.flatMap(({ clauses = [] }) => clauses)) expect(full).toContain(title);
    for (const file of [index, full]) expect(file).not.toMatch(/\]\(\/|undefined|\u00a0/);
  });
});
