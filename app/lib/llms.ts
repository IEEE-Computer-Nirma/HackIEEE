import { CONTACT_EMAIL } from "@/app/data/contact";
import { EVENT, KIRO_VALID_UNTIL, KIRO_WINDOW } from "@/app/data/event";
import { FAQ_META, FAQ_SECTIONS, FAQ_TITLE } from "@/app/data/faq";
import { CHAPTER_URL, INSTAGRAM_URL, LINKEDIN_URL } from "@/app/data/links";
import { PARTICIPANT_CREDITS, PLACES, PRIZE_TRACKS, TOTAL_POOL, TRACK_POOL } from "@/app/data/prizes";
import { TERMS_META, TERMS_SECTIONS, TERMS_TITLE } from "@/app/data/terms";
import { WIKI_TRACKS } from "@/app/data/wiki";
import type { WikiBullet, WikiMetaItem, WikiRef, WikiSection } from "@/app/data/wiki-types";
import { SITE_URL, absoluteUrl } from "./seo";

/* The site's documents as Markdown for AI assistants (see llmstxt.org). They are
   written from the same data as the pages, so they never say something else. */

const link = ({ label, href }: WikiRef) => `[${label}](${absoluteUrl(href)})`;

const metaLine = ({ label, value, href }: WikiMetaItem) =>
  `- ${label}: ${href && href !== value ? link({ label: value, href }) : value}`;

const bulletLine = ({ lead, text }: WikiBullet) => `- ${lead ? `**${lead}** ` : ""}${text}`;

const row = (cells: string[]) => `| ${cells.join(" | ")} |`;

function body({ paragraphs = [], bullets = [], tables = [], refs = [] }: Partial<WikiSection>): string[] {
  return [
    ...paragraphs,
    bullets.map(bulletLine).join("\n"),
    ...tables.map(({ head, rows }) => [row(head), row(head.map(() => "---")), ...rows.map(row)].join("\n")),
    refs.length > 0 ? `See also: ${refs.map(link).join(", ")}` : "",
  ];
}

const documentBlocks = (title: string, path: string, meta: WikiMetaItem[], sections: WikiSection[]) => [
  `## ${title}`,
  `Source: ${absoluteUrl(path)}`,
  meta.map(metaLine).join("\n"),
  ...sections.flatMap((section) => [
    `### ${section.number ? `${Number(section.number)}. ` : ""}${section.title}`,
    ...body(section),
    ...(section.clauses ?? []).flatMap((clause) => [`#### ${clause.number} ${clause.title}`, ...body(clause)]),
  ]),
];

/** Blocks with an empty line between them, and plain spaces. */
const toMarkdown = (blocks: string[]) => `${blocks.filter(Boolean).join("\n\n").replace(/\u00a0/g, " ")}\n`;

const PRIZES = [
  "## Prizes",
  [
    `- Total prize pool: $${TOTAL_POOL} across ${PRIZE_TRACKS.length} tracks`,
    ...PRIZE_TRACKS.map(({ name }) => `- ${name}: $${TRACK_POOL}`),
    ...PLACES.map(
      ({ label, amount, credits }) => `- ${label} in each track: $${amount}, plus ${credits} Kiro credits per team member`,
    ),
    `- Every participant: ${PARTICIPANT_CREDITS} Kiro credits, claimed in the participants portal ${KIRO_WINDOW}, first come, first served, and valid until ${KIRO_VALID_UNTIL}`,
  ].join("\n"),
];

const INTRO = ["# hackieee 2027", `> ${EVENT.summary}`];

/** /llms.txt: the key facts and where to read more. */
export const llmsIndex = () =>
  toMarkdown([
    ...INTRO,
    [
      ...FAQ_META.map(metaLine),
      `- Organiser: ${EVENT.organiser}`,
      `- Co-host: ${EVENT.coHost}`,
      `- Contact: ${CONTACT_EMAIL}`,
    ].join("\n"),
    "## Event pages",
    [
      `- ${link({ label: "FAQ", href: "/faq" })}: dates, eligibility, teams, submissions and judging`,
      `- ${link({ label: "Terms & Conditions", href: "/terms" })}: the official rules, prize terms and code of conduct`,
      `- ${link({ label: "Registration", href: "/register" })}: the form, or a notice when registration is closed`,
    ].join("\n"),
    "## Tracks",
    WIKI_TRACKS.map(
      ({ slug, title, track, summary }) => `- ${link({ label: title, href: `/wiki/${slug}` })} (${track}): ${summary}`,
    ).join("\n"),
    ...PRIZES,
    "## Optional",
    [
      `- ${link({ label: "Full text", href: "/llms-full.txt" })}: the FAQ, every track brief and the terms in one file`,
      `- ${link({ label: "Organising chapter", href: CHAPTER_URL })}`,
      `- ${link({ label: "LinkedIn", href: LINKEDIN_URL })}`,
      `- ${link({ label: "Instagram", href: INSTAGRAM_URL })}`,
    ].join("\n"),
  ]);

/** /llms-full.txt: everything the public pages say. */
export const llmsFull = () =>
  toMarkdown([
    ...INTRO,
    `Website: ${SITE_URL}`,
    ...PRIZES,
    ...documentBlocks(FAQ_TITLE, "/faq", FAQ_META, FAQ_SECTIONS),
    ...WIKI_TRACKS.flatMap(({ slug, title, meta, sections }) =>
      documentBlocks(title, `/wiki/${slug}`, meta, sections),
    ),
    ...documentBlocks(TERMS_TITLE, "/terms", TERMS_META, TERMS_SECTIONS),
  ]);
