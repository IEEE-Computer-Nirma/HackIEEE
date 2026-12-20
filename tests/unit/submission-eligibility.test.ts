import { describe, expect, it } from "vitest";
import { resolveSubmissionEligibility, submissionBlockedReason } from "@/app/lib/submission-eligibility";

describe("submission eligibility", () => {
  it("sends ML teams to Kaggle", () => {
    expect(resolveSubmissionEligibility({ trackSlug: "ml" })).toEqual({ kind: "ml" });
    expect(resolveSubmissionEligibility({ requiresKaggle: true })).toEqual({ kind: "ml" });
    expect(resolveSubmissionEligibility({ trackPreference: "ML:someone" })).toEqual({ kind: "ml" });
    expect(submissionBlockedReason({ kind: "ml" })).toContain("Kaggle");
  });

  it("lets SWE teams with a theme submit", () => {
    expect(resolveSubmissionEligibility({ trackSlug: "swe", devTheme: "fintech" })).toEqual({ kind: "swe", theme: "fintech" });
    expect(resolveSubmissionEligibility({ trackPreference: "SWE/healthcare" })).toEqual({ kind: "swe", theme: "healthcare" });
    expect(submissionBlockedReason({ kind: "swe", theme: "fintech" })).toBeNull();
  });

  it("blocks SWE teams without a theme and teams without a track", () => {
    expect(resolveSubmissionEligibility({ trackSlug: "swe" })).toEqual({ kind: "swe-no-theme" });
    expect(resolveSubmissionEligibility({})).toEqual({ kind: "no-track" });
  });
});
