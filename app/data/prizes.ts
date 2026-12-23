/* Prize money in US dollars. Both tracks pay the same two places, and every
   total on the site is added up from here. */
export const PLACES = [
  { id: "winner", label: "Winner", amount: 200 },
  { id: "runner-up", label: "Runner-up", amount: 150 },
] as const;

export const PRIZE_TRACKS = [
  { id: "ml", name: "ML Track", detail: "The official Kaggle challenge" },
  { id: "dev", name: "Dev Track", detail: "One pool for all three themes" },
] as const;

export const TRACK_POOL = PLACES.reduce((sum, place) => sum + place.amount, 0);
export const TOTAL_POOL = TRACK_POOL * PRIZE_TRACKS.length;
