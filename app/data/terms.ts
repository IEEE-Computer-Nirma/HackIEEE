import { TRACK_BRIEFS } from "./dev-themes";
import { PARTICIPANT_CREDITS, PLACES } from "./prizes";
import type { WikiMetaItem, WikiSection } from "./wiki-types";

const [WINNER, RUNNER_UP] = PLACES;

export const TERMS_TITLE = "HackIEEE 2027 — Official Rules, Governance & Prize Terms";

export const TERMS_META: WikiMetaItem[] = [
  {
    label: "Event Website",
    value: "https://hack.ieeenirma.org/",
    href: "https://hack.ieeenirma.org/",
  },
  {
    label: "Primary Organizer",
    value:
      "IEEE Computer Society Student Branch Chapter at Nirma University (OU Unit: Nirma Institute of Technology, C16 SBC61321)",
  },
  {
    label: "Co-Host & Partner",
    value:
      "IEEE Computer Society Students and Young Professionals (IEEE CS SYP) — TechX Initiative",
  },
  {
    label: "Schedule",
    value: "Competition: January 2–3, 2027 · Judging & Ceremony: January 4, 2027",
  },
];

export const TERMS_SECTIONS: WikiSection[] = [
  {
    id: "section-1",
    number: "01",
    shortTitle: "Organizing Entities & Funding",
    title: "Organizing Entities, Funding & Institutional Independence",
    clauses: [
      {
        id: "1-1",
        number: "1.1",
        title: "Primary Organizer",
        paragraphs: [
          "HackIEEE 2027 is organized and administered by the IEEE Computer Society Student Branch Chapter at Nirma University (OU Unit: Nirma Institute of Technology, C16 SBC61321).",
        ],
      },
      {
        id: "1-2",
        number: "1.2",
        title: "Co-Host & Program Partner",
        paragraphs: [
          "Hosted in collaboration with IEEE Computer Society Students and Young Professionals (IEEE CS SYP) under the global TechX initiative.",
        ],
      },
      {
        id: "1-3",
        number: "1.3",
        title: "Grant Funding Source",
        paragraphs: [
          "HackIEEE 2027 is funded exclusively through grants from the IEEE Computer Society and its affiliated chapters and programs, alongside designated event sponsors.",
        ],
      },
      {
        id: "1-4",
        number: "1.4",
        title: "Nirma University Institutional Independence Disclaimer",
        callout: true,
        paragraphs: [
          "Nirma University is neither a financial sponsor nor a fiscal administrator of this event. While the organizing student chapter is affiliated with Nirma University, Nirma University holds no financial, operational, administrative, or legal responsibility or liability for HackIEEE 2027, its grant funds, sponsorship agreements, or prize disbursements. All financial administration and award fulfillment are managed independently by the organizing chapter in accordance with IEEE grant guidelines.",
        ],
      },
    ],
  },
  {
    id: "section-2",
    number: "02",
    shortTitle: "Competition & Track Rules",
    title: "Competition Structure & Track Rules",
    clauses: [
      {
        id: "2-1",
        number: "2.1",
        title: "Event Schedule",
        paragraphs: [
          "Pre-hackathon workshops run from December 25, 2026 to January 2, 2027. The core hackathon runs from January 2–3, 2027, followed by judging and the live-streamed Closing & Award Ceremony on January 4, 2027.",
        ],
      },
      {
        id: "2-2",
        number: "2.2",
        title: "Machine Learning (ML) Track (Hosted on Kaggle)",
        refs: [{ label: "HackIEEE ML Challenge brief", href: TRACK_BRIEFS.ml }],
        bullets: [
          {
            text: "Teams must register on the official Kaggle competition portal using valid participant credentials.",
          },
          {
            text: "Submissions are evaluated via the real-time Kaggle leaderboard, subject to final private leaderboard verification and code/notebook reproducibility checks by the Organizing Committee.",
          },
          {
            text: "Use of multiple Kaggle accounts, external private data sharing between competing teams, or leaderboard probing is strictly prohibited.",
          },
        ],
      },
      {
        id: "2-3",
        number: "2.3",
        title: "Software Engineering (Dev) Track (GitHub & Demo)",
        bullets: [
          {
            text: "The Dev Track features three semi-open themes sharing a single unified Dev Track prize pool: Healthcare & Accessibility (inclusive software and assistive technologies for differently abled citizens), Sustainability & CleanTech (analytics tools to audit environmental impact and suggest data-driven decarbonization strategies for businesses), and FinTech & Market Intelligence (leveraging AI to analyze market dynamics, track volatility drivers, and uncover anomaly insights).",
          },
          {
            text: "Teams define their own problem statements within these themes; solutions that address problems across multiple themes are encouraged.",
          },
          {
            text: "All code must be developed during the official hackathon window and hosted in a GitHub repository that is made public at the end of the hackathon.",
          },
          {
            text: "Teams must submit a public YouTube video (either a demo of their solution or a presentation of their idea) along with their repository and documentation by the hackathon submission deadline.",
          },
        ],
      },
      {
        id: "2-4",
        number: "2.4",
        title: "Platform & Compute Credits",
        refs: [{ label: "5.2 Prize Structure", href: "/terms#5-2" }],
        paragraphs: [
          `Each registered participant can claim one code worth ${PARTICIPANT_CREDITS} Kiro credits in the participants portal, first come, first served. Kiro credits are subject to availability and Kiro's standard terms of service.`,
        ],
        bullets: [
          {
            lead: "How to redeem:",
            text: "Open kiro.dev/redeem/ followed by your code, signed in with the same account you use in Kiro. Personal sign-ins such as Google or GitHub work.",
          },
          {
            lead: "Dates:",
            text: "Codes can be redeemed from January 2 to January 9, 2027. The credits are valid until February 28, 2027.",
          },
        ],
      },
    ],
  },
  {
    id: "section-3",
    number: "03",
    shortTitle: "Eligibility & Conduct",
    title: "Eligibility & Code of Conduct",
    clauses: [
      {
        id: "3-1",
        number: "3.1",
        title: "Global Participation",
        paragraphs: [
          "Open to students worldwide who are interested in development and innovation, across all proficiency levels.",
        ],
      },
      {
        id: "3-2",
        number: "3.2",
        title: "Originality & Third-Party Assets",
        paragraphs: [
          "All submitted work must be the original creation of the registered team built during the hackathon window. Open-source libraries, public APIs, pre-trained models, and AI coding assistants (such as Kiro) are permitted provided they are properly declared and do not violate third-party licenses.",
        ],
      },
      {
        id: "3-3",
        number: "3.3",
        title: "Professional Conduct",
        paragraphs: [
          "All participants must adhere to the IEEE Code of Ethics and maintain respectful, inclusive behavior across Discord, Kaggle, GitHub, and live event channels. Harassment, discrimination, or abusive conduct of any kind is strictly prohibited.",
        ],
      },
    ],
  },
  {
    id: "section-4",
    number: "04",
    shortTitle: "Disqualification & Authority",
    title: "Right to Disqualify & Final Authority",
    clauses: [
      {
        id: "4-1",
        number: "4.1",
        title: "Discretionary Disqualification Authority",
        paragraphs: [
          "The HackIEEE 2027 Organizing Committee reserves the sole, absolute, and discretionary right to disqualify any individual or team at any stage of the competition (including prior to, during, or after judging, and prior to prize disbursement) without prior notice or liability, if a participant or team is found or reasonably suspected to have:",
        ],
        bullets: [
          {
            lead: "(a) Committed Plagiarism or Fraud:",
            text: "Submitted pre-existing projects, copied code or models without attribution, falsified datasets or metrics, or manipulated Kaggle leaderboard rankings.",
          },
          {
            lead: "(b) Violated Platform or Track Rules:",
            text: "Used multiple accounts, shared private code or solutions across competing teams, or misused provided Kiro computational credits.",
          },
          {
            lead: "(c) Breached Eligibility or Conduct Standards:",
            text: "Provided false registration or identity details, engaged in harassment or unsportsmanlike behavior, or violated the IEEE Code of Ethics.",
          },
          {
            lead: "(d) Compromised Event Integrity:",
            text: "Attempted to interfere with judging, event infrastructure, or the fair participation of other competitors.",
          },
        ],
      },
      {
        id: "4-2",
        number: "4.2",
        title: "Finality of Decisions",
        callout: true,
        paragraphs: [
          "All decisions made by the Panel of Judges and the Organizing Committee regarding scoring, winner selection, rule interpretation, and disqualification are final and binding, and are not subject to appeal or review.",
        ],
      },
      {
        id: "4-3",
        number: "4.3",
        title: "Matters Not Covered by These Rules",
        callout: true,
        paragraphs: [
          "On any matter that these rules do not cover, or cover unclearly, including all matters of money, prizes, credits, eligibility, disqualification and the running of the event, the Organizing Committee decides at its sole discretion. Its decision is final, binding and cannot be challenged, appealed or reviewed, to the fullest extent permitted by law. The Organizing Committee is not obliged to give reasons or to respond, and accepts no liability for any such decision.",
        ],
      },
    ],
  },
  {
    id: "section-5",
    number: "05",
    shortTitle: "Prizes & Disbursement",
    title: "Prizes, Verification & Disbursement Timeline",
    clauses: [
      {
        id: "5-1",
        number: "5.1",
        title: "No Guarantee of Prize Money or Funds",
        callout: true,
        paragraphs: [
          "Every prize, cash amount and credit mentioned in these rules, on the website or in any announcement depends on the Organizing Committee actually receiving the grant and sponsor funds and being able to transfer them. The Organizing Committee gives no guarantee or warranty that any prize money will be paid, in full, in part or by any particular date, even where funds have been approved or announced.",
          "To the fullest extent permitted by law, the Organizing Committee may withhold, delay, reduce, replace or cancel any prize, and is not liable for any failure or delay caused by funding, grant approval, sponsors, banks, payment processors, account or payout problems, exchange rates, taxes, fees, compliance checks, legal restrictions or any other reason.",
          "The Organizing Committee may disqualify a participant or team, or withhold a prize, and is not obliged to give reasons or to respond to any query, request, complaint or dispute about it.",
        ],
      },
      {
        id: "5-2",
        number: "5.2",
        title: "Prize Structure",
        paragraphs: [
          "Subject to clause 5.1, prizes and/or partner credits are intended to be awarded to the top-performing teams (1st and 2nd Place) in both the ML Competition Track and the Software Engineering (Dev) Track, as announced on the official event website (https://hack.ieeenirma.org/).",
          "In each track, the top two teams also receive Kiro credits, on top of the credits every participant can claim. The codes are issued after the winners are announced on January 4, 2027.",
        ],
        bullets: [
          { lead: "1st Place:", text: `${WINNER.credits} Kiro credits per team member.` },
          { lead: "2nd Place:", text: `${RUNNER_UP.credits} Kiro credits per team member.` },
        ],
        refs: [{ label: "2.4 Platform & Compute Credits", href: "/terms#2-4" }],
      },
      {
        id: "5-3",
        number: "5.3",
        title: "Independent Grant Administration",
        paragraphs: [
          "All prizes are funded through grants from the IEEE Computer Society, its affiliated chapters, and event sponsors, and are administered and disbursed independently of Nirma University's institutional accounts.",
        ],
      },
      {
        id: "5-4",
        number: "5.4",
        title: "Winner Verification & Documentation",
        paragraphs: [
          "To claim an award, winning teams must complete identity verification and submit valid payout details (such as bank/wire details, tax declarations, or required compliance forms) within fourteen (14) calendar days of official notification. For team awards, funds are disbursed to the designated Team Leader, who bears sole responsibility for internal distribution among team members.",
        ],
      },
      {
        id: "5-5",
        number: "5.5",
        title: "90-Day Disbursement Window & Right to Extend",
        bullets: [
          {
            text: "The Organizing Committee aims to process prize disbursement within ninety (90) calendar days following the Closing & Award Ceremony (January 4, 2027) and receipt of complete, verified winner documentation.",
          },
          {
            lead: "Right to Extend:",
            text: "Because prize fulfillment involves international participants, cross-border banking compliance, and IEEE grant settlement cycles, the Organizing Committee reserves the right to extend the 90-day disbursement timeline if administrative, banking, compliance, or grant-clearance delays occur. It may notify affected winners at their registered email, but is not obliged to do so.",
          },
        ],
      },
      {
        id: "5-6",
        number: "5.6",
        title: "Taxes & Forfeiture",
        paragraphs: [
          "Winners are solely responsible for all applicable local, national, or international taxes, wire or currency conversion fees, and reporting obligations. Failure to submit accurate verification or payout details within the specified window results in forfeiture of the prize.",
        ],
      },
    ],
  },
  {
    id: "section-6",
    number: "06",
    shortTitle: "Audits, IP & Liability",
    title: "Post-Event Audits, Media Rights & Platform Liability",
    clauses: [
      {
        id: "6-1",
        number: "6.1",
        title: "Post-Event Code Audit & Clawback",
        paragraphs: [
          "Winner announcements made during the Closing & Award Ceremony on January 4, 2027, are provisional pending post-event verification. If a post-event audit reveals plagiarism, undisclosed pre-existing code, Kaggle rule violations, or false eligibility information, the Organizing Committee reserves the right to revoke the award, withhold or reclaim prize funds, and reassign rankings.",
        ],
      },
      {
        id: "6-2",
        number: "6.2",
        title: "Intellectual Property & Post-Event Showcase",
        paragraphs: [
          "Participants retain full ownership of the intellectual property created during HackIEEE 2027. By submitting a project, participants grant the IEEE Computer Society Student Branch Chapter at Nirma University, IEEE CS SYP, and event sponsors a non-exclusive, worldwide, royalty-free license to showcase, publish, and feature the project title, repository link, demo video, and team names in post-event reports, grant documentation, websites, and social media channels.",
        ],
      },
      {
        id: "6-3",
        number: "6.3",
        title: "Participant Feedback & Data Sharing",
        paragraphs: [
          "Registration and submission data may be used by the Organizing Committee for post-event impact reporting to the IEEE Computer Society and shared strictly as necessary with sponsors or payment processors for credit allocation and prize fulfillment.",
        ],
      },
      {
        id: "6-4",
        number: "6.4",
        title: "Third-Party Platform & Force Majeure Disclaimer",
        paragraphs: [
          "HackIEEE 2027 relies on third-party platforms including Kaggle, GitHub, Discord, and Kiro. The Organizing Committee is not liable for platform outages, network disruptions, API limits, or compute credit exhaustion, and reserves the right to adjust deadlines, tracks, or event schedules if unforeseen technical or operational circumstances arise.",
        ],
      },
      {
        id: "6-5",
        number: "6.5",
        title: "Rule Modifications & Contact",
        paragraphs: [
          "The Organizing Committee reserves the right to update, clarify, or amend these rules at any time by publishing updates on https://hack.ieeenirma.org/. For official inquiries regarding these rules, contact the Organizing Committee at deep@computer.org.",
        ],
      },
    ],
  },
];
