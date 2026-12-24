/** Where each track's brief lives in the wiki. */
export const TRACK_BRIEFS = {
  healthcare: "/wiki/health",
  sustainability: "/wiki/sustainability",
  fintech: "/wiki/finance",
  ml: "/wiki/ml",
} as const;

/** What each Dev Track theme asks for. Shown on the home page cards and in the portal. */
export const DEV_THEME_SUMMARIES = {
  healthcare:
    "Technology should work for everyone. Design inclusive software and assistive tools that help people with disabilities communicate, navigate, learn and live more independently.",
  sustainability:
    "Help businesses turn good intentions into measurable action. Build analytics tools that audit their environmental impact, pinpoint where emissions come from, and recommend data-driven ways to cut them.",
  fintech:
    "Markets move fast, and the reasons aren't always obvious. Use AI to analyze market behavior, track what's driving volatility, and surface unusual patterns that are easy to miss.",
} as const;
