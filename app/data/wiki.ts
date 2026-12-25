import { KAGGLE_COMPETITION_URL } from "@/app/lib/submission-eligibility";
import { DEV_THEME_SUMMARIES } from "./dev-themes";
import { TERMS_SECTIONS } from "./terms";
import type { WikiMetaItem, WikiRef, WikiSection } from "./wiki-types";

export interface WikiTrack {
  /** The page is /wiki/<slug>. */
  slug: string;
  title: string;
  track: string;
  summary: string;
  /** The page's title and description in search results and link previews. */
  seo: { title: string; description: string };
  meta: WikiMetaItem[];
  sections: WikiSection[];
}

const DEV_TRACK = "Development Track";
const ML_TRACK = "Machine Learning Track";
const SCHEDULE: WikiMetaItem = { label: "Hackathon", value: "January 2–3, 2027" };

/** Links to clauses of the terms, named after them so the two never disagree. */
export const terms = (...numbers: string[]): WikiRef[] =>
  numbers.map((number) => {
    const clause = TERMS_SECTIONS.flatMap(({ clauses = [] }) => clauses).find((item) => item.number === number);
    if (!clause) throw new Error(`The terms have no section ${number}.`);
    return { label: `Terms ${number}: ${clause.title}`, href: `/terms#${clause.id}` };
  });

const DEV_META: WikiMetaItem[] = [
  { label: "Track", value: DEV_TRACK },
  SCHEDULE,
  { label: "Submission rules", value: "Terms & Conditions, section 2.3", href: "/terms#2-3" },
];

/** Every track, in the order the wiki lists them. The three Dev briefs are word for word the organisers' documents. */
export const WIKI_TRACKS: WikiTrack[] = [
  {
    slug: "finance",
    title: "FinTech & Market Intelligence",
    track: DEV_TRACK,
    summary: DEV_THEME_SUMMARIES.fintech,
    seo: {
      title: "FinTech & Market Intelligence Track",
      description:
        "The FinTech brief for hackieee 2027: use AI to read markets, explain volatility and spot unusual patterns. Ideas, goals and judging criteria.",
    },
    meta: DEV_META,
    sections: [
      {
        id: "challenge",
        title: "The challenge",
        paragraphs: [
          "Markets move fast, and the reasons aren’t always obvious. Use AI to analyze market behavior, track what’s driving volatility and surface unusual patterns in financial markets.",
          "The aim is insight people can understand and check. Predicting prices perfectly is not the goal.",
        ],
      },
      {
        id: "ideas",
        title: "Ideas to get you thinking",
        paragraphs: ["These are only starting points. You’re welcome to bring your own."],
        bullets: [
          { text: "An anomaly detector that flags odd price or volume moves and explains them" },
          { text: "A volatility dashboard that links swings to news and economic events" },
          { text: "A sentiment tracker for news and public posts about a sector or company" },
          { text: "A portfolio risk view that shows hidden concentration and correlations" },
          { text: "A plain-language assistant that summarizes what moved the market today" },
        ],
      },
      {
        id: "goals",
        title: "Goals",
        bullets: [
          { lead: "Detect.", text: "Find meaningful patterns, drivers or anomalies in market data." },
          { lead: "Explain.", text: "Show why something was flagged and how confident you are." },
          { lead: "Show it working.", text: "Demo the tool on real historical or public data." },
        ],
      },
      {
        id: "keep-in-mind",
        title: "Keep in mind",
        bullets: [
          { text: "Use data you’re allowed to use, and name your sources." },
          { text: "Test on data your model hasn’t seen, and say where it fails." },
          { text: "Present results as analysis, not financial advice." },
        ],
      },
      {
        id: "what-to-bring",
        title: "What to bring",
        refs: terms("2.3", "3.2"),
        paragraphs: [
          "A working prototype, your code and a short presentation covering the problem, your target user, the solution and what you’d build next.",
        ],
      },
      {
        id: "judging",
        title: "How you’ll be judged",
        refs: terms("4.2", "5.1"),
        paragraphs: ["Judges score each category from 1 to 5, for a total out of 25."],
        tables: [
          {
            head: ["Category", "What judges look for"],
            rows: [
              ["Technology", "Engineering skill and code quality"],
              ["Design", "Aesthetics, interaction and user interface"],
              ["Business", "Meets a real customer need and could become a business"],
              ["Presentation", "Clear written and spoken explanation"],
              ["Inspiration", "How much the judges love the idea and are excited by it"],
            ],
          },
          {
            head: ["Score", "Meaning"],
            rows: [
              ["5", "Exceeds one or more goals in an innovative way"],
              ["4", "Moderately exceeds one or more goals"],
              ["3", "Meets one or more goals"],
              ["2", "Nearly meets at least one goal"],
              ["1", "Meets no goal, but earns a point for taking part"],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "health",
    title: "Healthcare & Accessibility",
    track: DEV_TRACK,
    summary: DEV_THEME_SUMMARIES.healthcare,
    seo: {
      title: "Healthcare & Accessibility Track",
      description:
        "The Healthcare brief for hackieee 2027: build inclusive software and assistive tools for people with disabilities. Ideas, goals and judging criteria.",
    },
    meta: DEV_META,
    sections: [
      {
        id: "challenge",
        title: "The challenge",
        paragraphs: [
          "Technology should work for everyone. Build inclusive software or an assistive tool that helps people with disabilities communicate, move around, learn or live more independently.",
          "Pick one real barrier faced by a specific group of people and solve it well. A focused tool that works is worth more than a platform that only half does ten things.",
        ],
      },
      {
        id: "ideas",
        title: "Ideas to get you thinking",
        paragraphs: ["These are only starting points. You’re welcome to bring your own."],
        bullets: [
          { text: "Live captions and speaker cues for people who are deaf or hard of hearing" },
          { text: "A tool that reads menus, signs or documents aloud for people with low vision" },
          { text: "Voice, gesture or eye-based controls for people with limited mobility" },
          { text: "A reading and focus aid for people with dyslexia or ADHD" },
          { text: "A route planner that flags stairs, broken ramps and missing lifts" },
        ],
      },
      {
        id: "goals",
        title: "Goals",
        bullets: [
          { lead: "Solve a clear need.", text: "Say who your user is and what gets easier for them." },
          {
            lead: "Be accessible yourself.",
            text: "Think about screen readers, keyboard use, contrast, text size and plain language.",
          },
          { lead: "Show it working.", text: "Demo at least one complete task from start to finish." },
        ],
      },
      {
        id: "keep-in-mind",
        title: "Keep in mind",
        bullets: [
          { text: "If you can, get feedback from someone who has the problem you’re solving." },
          { text: "Handle personal and health data with care, and use sample data in your demo." },
          { text: "Don’t present your tool as a medical diagnosis or a replacement for professional care." },
        ],
      },
      {
        id: "what-to-bring",
        title: "What to bring",
        refs: terms("2.3", "3.2"),
        paragraphs: [
          "A working prototype, your code and a short presentation covering the problem, your user, the solution and what you’d build next.",
        ],
      },
      {
        id: "judging",
        title: "How you’ll be judged",
        refs: terms("4.2", "5.1"),
        paragraphs: ["Judges score each category from 1 to 5, for a total out of 25."],
        tables: [
          {
            head: ["Category", "What judges look for"],
            rows: [
              ["Technology", "Engineering skill and code quality"],
              ["Design", "Aesthetics, interaction and user interface, including how accessible it is"],
              ["Business", "Meets a real user need and could become a business"],
              ["Presentation", "Clear written and spoken explanation"],
              ["Inspiration", "How much the judges love the idea and are excited by it"],
            ],
          },
          {
            head: ["Score", "Meaning"],
            rows: [
              ["5", "Exceeds one or more goals in an innovative way"],
              ["4", "Moderately exceeds one or more goals"],
              ["3", "Meets one or more goals"],
              ["2", "Nearly meets at least one goal"],
              ["1", "Meets no goal, but earns a point for taking part"],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "sustainability",
    title: "Sustainability & CleanTech",
    track: DEV_TRACK,
    summary: DEV_THEME_SUMMARIES.sustainability,
    seo: {
      title: "Sustainability & CleanTech Track",
      description:
        "The Sustainability brief for hackieee 2027: build tools that audit a business's impact and help cut its emissions. Ideas, goals and judging criteria.",
    },
    meta: DEV_META,
    sections: [
      {
        id: "challenge",
        title: "The challenge",
        paragraphs: [
          "Many businesses want to cut their environmental impact but don’t know where to start. Build an analytics tool that audits that impact and suggests data-driven ways to reduce carbon emissions.",
          "A good solution goes further than showing a number. It explains where the impact comes from and what to do first.",
        ],
      },
      {
        id: "ideas",
        title: "Ideas to get you thinking",
        paragraphs: ["These are only starting points. You’re welcome to bring your own."],
        bullets: [
          { text: "A carbon footprint estimator that works from electricity, fuel and travel bills" },
          { text: "A dashboard that spots energy waste in offices, factories or campuses" },
          { text: "A supply chain tool that compares vendors or transport routes by emissions" },
          { text: "A planner that ranks decarbonization actions by cost and likely savings" },
          { text: "A waste or water tracker that sets targets and follows progress" },
        ],
      },
      {
        id: "goals",
        title: "Goals",
        bullets: [
          { lead: "Measure.", text: "Turn a business’s data into a clear picture of its environmental impact." },
          { lead: "Recommend.", text: "Suggest practical actions, ranked by what matters most." },
          { lead: "Show it working.", text: "Demo the path from input data to recommendation." },
        ],
      },
      {
        id: "keep-in-mind",
        title: "Keep in mind",
        bullets: [
          { text: "State your assumptions and where your emission factors come from." },
          { text: "Sample or public data is fine. Just label it." },
          { text: "Design for a business owner or manager who isn’t a climate expert." },
        ],
      },
      {
        id: "what-to-bring",
        title: "What to bring",
        refs: terms("2.3", "3.2"),
        paragraphs: [
          "A working prototype, your code and a short presentation covering the problem, your target business, the solution and what you’d build next.",
        ],
      },
      {
        id: "judging",
        title: "How you’ll be judged",
        refs: terms("4.2", "5.1"),
        paragraphs: ["Judges score each category from 1 to 5, for a total out of 25."],
        tables: [
          {
            head: ["Category", "What judges look for"],
            rows: [
              ["Technology", "Engineering skill and code quality"],
              ["Design", "Aesthetics, interaction and user interface"],
              ["Business", "Meets a real customer need and could become a business"],
              ["Presentation", "Clear written and spoken explanation"],
              ["Inspiration", "How much the judges love the idea and are excited by it"],
            ],
          },
          {
            head: ["Score", "Meaning"],
            rows: [
              ["5", "Exceeds one or more goals in an innovative way"],
              ["4", "Moderately exceeds one or more goals"],
              ["3", "Meets one or more goals"],
              ["2", "Nearly meets at least one goal"],
              ["1", "Meets no goal, but earns a point for taking part"],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "ml",
    title: "HackIEEE ML Challenge",
    track: ML_TRACK,
    summary:
      "Single unified Machine Learning competition hosted on Kaggle. Train models, submit predictions, and compete on the official leaderboard.",
    seo: {
      title: "Machine Learning Challenge on Kaggle",
      description:
        "The hackieee 2027 machine learning challenge on Kaggle: how to enter, the rules to keep in mind, and how the leaderboard decides the winners.",
    },
    meta: [
      { label: "Track", value: ML_TRACK },
      SCHEDULE,
      { label: "Competition page", value: "HackIEEE ML Challenge on Kaggle", href: KAGGLE_COMPETITION_URL },
      { label: "Competition rules", value: "Terms & Conditions, section 2.2", href: "/terms#2-2" },
    ],
    sections: [
      {
        id: "challenge",
        title: "The challenge",
        paragraphs: [
          "One Machine Learning competition for every ML team, hosted on Kaggle. Train your models, submit your predictions there and compete on the official leaderboard.",
          "Full details are on the competition page on Kaggle.",
        ],
      },
      {
        id: "how-to-enter",
        title: "How to enter",
        refs: terms("2.2"),
        bullets: [
          { text: "Choose the ML track for your team in the participants portal." },
          { text: "The team leader verifies a Kaggle ID in the portal. So does every teammate in the Kaggle entry." },
          { text: "Join the competition on Kaggle and submit your predictions there." },
        ],
      },
      {
        id: "keep-in-mind",
        title: "Keep in mind",
        refs: terms("2.2", "4.1"),
        bullets: [
          { text: "Use one Kaggle account per person." },
          { text: "Don’t share private data with other competing teams." },
          { text: "Leaderboard probing is strictly prohibited." },
        ],
      },
      {
        id: "judging",
        title: "How you’ll be judged",
        refs: terms("2.2", "4.2", "6.1"),
        paragraphs: [
          "Submissions are scored on the Kaggle leaderboard. Final results follow the private leaderboard, once the Organizing Committee has verified it and checked that your code or notebook reproduces your result.",
        ],
      },
    ],
  },
];
