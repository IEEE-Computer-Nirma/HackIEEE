import type { DevTrackTheme } from "./team-schema";

/**
 * Only Software Engineering teams submit on the portal, and only once they
 * have picked one of the three SWE themes. ML teams compete on Kaggle.
 */
export type SubmissionEligibility =
  | { kind: "no-track" }
  | { kind: "ml" }
  | { kind: "swe-no-theme" }
  | { kind: "swe"; theme: DevTrackTheme };

export const KAGGLE_COMPETITION_SLUG = "hack-ieee-ml-challenge";

export const KAGGLE_COMPETITION_URL = `https://www.kaggle.com/competitions/${KAGGLE_COMPETITION_SLUG}/overview`;

const THEMES: readonly DevTrackTheme[] = ["healthcare", "sustainability", "fintech"];

export const SUBMISSION_THEME_LABELS: Record<DevTrackTheme, string> = {
  healthcare: "Healthcare & Accessibility",
  sustainability: "Sustainability & CleanTech",
  fintech: "FinTech & Market Intelligence",
};

function themeFrom(devTheme: string | null | undefined, preference: string): DevTrackTheme | null {
  if (devTheme && (THEMES as readonly string[]).includes(devTheme)) return devTheme as DevTrackTheme;
  if (preference.includes("health")) return "healthcare";
  if (preference.includes("sustain")) return "sustainability";
  if (preference.includes("fintech")) return "fintech";
  return null;
}

export function resolveSubmissionEligibility(input: {
  trackSlug?: string | null;
  requiresKaggle?: boolean | null;
  trackPreference?: string | null;
  devTheme?: string | null;
}): SubmissionEligibility {
  const preference = (input.trackPreference || "").trim().toLowerCase();
  const slug = (input.trackSlug || preference.split(/[:/]/)[0] || "").trim().toLowerCase();

  if (input.requiresKaggle || slug === "ml") return { kind: "ml" };
  if (slug !== "swe") return { kind: "no-track" };
  const theme = themeFrom(input.devTheme, preference);
  return theme ? { kind: "swe", theme } : { kind: "swe-no-theme" };
}

/** The reason a team cannot submit on the portal, or null when it can. */
export function submissionBlockedReason(eligibility: SubmissionEligibility): string | null {
  switch (eligibility.kind) {
    case "ml":
      return "ML challenge projects are submitted on Kaggle, not on the portal.";
    case "no-track":
      return "Pick the Software Engineering track on the Tracks page before submitting.";
    case "swe-no-theme":
      return "Pick your SWE theme (Healthcare, Sustainability or FinTech) on the Tracks page before submitting.";
    case "swe":
      return null;
  }
}
