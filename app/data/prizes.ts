/* Prize money in US dollars, and Kiro credits for each member of the team.
   Both tracks pay the same two places, and every total on the site is added up
   from here. */
export const PLACES = [
  { id: "winner", label: "Winner", amount: 200, credits: "1,000" },
  { id: "runner-up", label: "Runner-up", amount: 150, credits: "500" },
] as const;

/** What every participant can claim, whether their team wins or not. */
export const PARTICIPANT_CREDITS = "1,000";

export const PRIZE_TRACKS = [
  { id: "ml", name: "ML Track", detail: "The official Kaggle challenge" },
  { id: "dev", name: "Dev Track", detail: "One pool for all three themes" },
] as const;

export const TRACK_POOL = PLACES.reduce((sum, place) => sum + place.amount, 0);
export const TOTAL_POOL = TRACK_POOL * PRIZE_TRACKS.length;
