/** The event in facts, for the home page, the FAQ, search engines and llms.txt. */
export const EVENT = {
  startDate: "2027-01-02",
  endDate: "2027-01-04",
  dates: "January 2–4, 2027",
  organiser: "IEEE Computer Society Student Branch Chapter, Nirma University",
  coHost: "IEEE Computer Society Students and Young Professionals (IEEE CS SYP)",
  summary:
    "hackieee 2027 is a free 48-hour online hackathon on January 2–4, 2027, organised by the IEEE Computer Society Student Branch Chapter at Nirma University in Ahmedabad, India. Students from any country build a project in teams of one to four.",
} as const;

/** When teams, tracks and themes have to be final. */
export const TEAM_DEADLINE = "31 December, 11:59 PM IST";

/** The Kiro links stop working when 9 January ends in India, so claiming stops at the same moment. */
export const KIRO_CLOSES_AT = "2027-01-10T00:00:00+05:30";
export const KIRO_DEADLINE = "9 January, 11:59 PM IST";
export const KIRO_WINDOW = "from 2 to 9 January";
export const KIRO_VALID_UNTIL = "28 February 2027";
