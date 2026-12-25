import { CONTACT_EMAIL } from "./contact";
import { EVENT } from "./event";
import { INSTAGRAM_URL } from "./links";
import { REGISTRATION_CLOSES_LABEL } from "./registration-deadline";
import { WIKI_TRACKS, terms } from "./wiki";
import type { WikiMetaItem, WikiSection } from "./wiki-types";

export const FAQ_TITLE = "hackieee 2027: frequently asked questions";

/** Change this when an answer changes. The page and the sitemap both show it. */
export const FAQ_UPDATED = "2026-12-25";

const UPDATED_LABEL = new Date(FAQ_UPDATED).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });

export const FAQ_META: WikiMetaItem[] = [
  { label: "When", value: EVENT.dates },
  { label: "Where", value: "Online" },
  { label: "Cost", value: "Free" },
  { label: "Team size", value: "1 to 4 people" },
  { label: "Registration deadline", value: REGISTRATION_CLOSES_LABEL },
  { label: "Last updated", value: UPDATED_LABEL },
];

/** Every answer repeats what the terms, the briefs or the portal say, and links there. */
export const FAQ_SECTIONS: WikiSection[] = [
  {
    id: "what-is-hackieee",
    title: "What is hackieee 2027?",
    refs: terms("1.1", "1.2"),
    paragraphs: [
      EVENT.summary,
      "Teams build software on one of three themes or compete in a machine learning challenge on Kaggle. IEEE Computer Society Students and Young Professionals (IEEE CS SYP) co-hosts the event under its TechX initiative. This is the first edition.",
    ],
  },
  {
    id: "when",
    title: "When is hackieee 2027?",
    refs: terms("2.1"),
    paragraphs: [
      "The hackathon runs on January 2 and 3, 2027. Judging and the live-streamed closing and award ceremony follow on January 4, 2027.",
      "Workshops run before the hackathon, from December 25, 2026 to January 2, 2027.",
    ],
  },
  {
    id: "online",
    title: "Is hackieee online or in person?",
    paragraphs: ["It is fully online, so you can take part from anywhere. Nobody needs to travel to Nirma University."],
  },
  {
    id: "who-can-join",
    title: "Who can take part?",
    refs: terms("3.1"),
    paragraphs: [
      "Students, developers and innovators from any country, at any skill level.",
    ],
  },
  {
    id: "cost",
    title: "Does it cost anything to enter?",
    paragraphs: ["No. Registration is free and there is no entry fee."],
  },
  {
    id: "registration",
    title: "How do I register, and what is the deadline?",
    refs: [{ label: "Registration page", href: "/register" }],
    paragraphs: [
      `Fill in the form on the registration page. Registration opened on November 15, 2026 and the deadline is ${REGISTRATION_CLOSES_LABEL}. The registration page always shows whether it is still open.`,
    ],
  },
  {
    id: "team-size",
    title: "How many people can be on a team?",
    paragraphs: [
      "One to four. You can enter alone, create a team and invite people, or join a team that already exists. All of this happens in the participants portal once you have registered.",
    ],
  },
  {
    id: "tracks",
    title: "What are the tracks and problem statements?",
    refs: WIKI_TRACKS.map(({ slug, title }) => ({ label: `${title} brief`, href: `/wiki/${slug}` })),
    paragraphs: [
      "There are four tracks: three Development Track themes that share one prize pool, and one Machine Learning challenge on Kaggle. In the Development Track, your team writes its own problem statement within a theme.",
    ],
    bullets: WIKI_TRACKS.map(({ title, summary }) => ({ lead: `${title}:`, text: summary })),
  },
  {
    id: "submission",
    title: "What does a team submit?",
    refs: terms("2.2", "2.3"),
    bullets: [
      {
        lead: "Development Track:",
        text: "a GitHub repository that is made public at the end of the hackathon, a public YouTube video showing a demo or a presentation, and documentation.",
      },
      { lead: "Machine Learning Track:", text: "predictions, submitted on Kaggle." },
    ],
  },
  {
    id: "judging",
    title: "How are projects judged?",
    refs: terms("2.2", "4.2"),
    bullets: [
      {
        lead: "Development Track:",
        text: "judges score technology, design, business, presentation and inspiration from 1 to 5 each, for a total out of 25.",
      },
      {
        lead: "Machine Learning Track:",
        text: "the final private leaderboard on Kaggle decides, once the organisers have checked that the code reproduces the result.",
      },
    ],
  },
  {
    id: "prizes",
    title: "What are the prizes?",
    refs: terms("5.1", "5.3", "5.4"),
    paragraphs: [
      "The first and second placed teams in both the Machine Learning Track and the Development Track win prizes, partner credits or both. The organisers announce the details on this website.",
    ],
  },
  {
    id: "ai-tools",
    title: "Can we use AI coding assistants and open-source code?",
    refs: terms("3.2"),
    paragraphs: [
      "Yes. Open-source libraries, public APIs, pre-trained models and AI coding assistants such as Kiro are allowed, as long as you declare them and follow their licences. The project itself must be your team’s own work, built during the hackathon.",
    ],
  },
  {
    id: "ownership",
    title: "Who owns what we build?",
    refs: terms("6.2"),
    paragraphs: [
      "You do. By submitting, you allow the organisers and sponsors to show your project title, repository link, demo video and team name in reports, on websites and on social media.",
    ],
  },
  {
    id: "contact",
    title: "How do I contact the organisers?",
    refs: [{ label: "IEEE CS Nirma on Instagram", href: INSTAGRAM_URL }],
    paragraphs: [`Email ${CONTACT_EMAIL}.`],
  },
];
