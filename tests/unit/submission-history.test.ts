import { describe, expect, it } from "vitest";
import {
  computeChangedSubmissionFields,
  describeSubmissionRevision,
} from "@/app/lib/submission-history";

describe("submission change history", () => {
  const base = {
    project_title: "Arrakis Telemetry Router",
    tagline: null,
    tech_stack: "Next.js, Supabase",
    description: "x".repeat(40),
    github_url: "https://github.com/org/repo",
    youtube_url: "https://youtu.be/abc",
    live_demo_url: null,
  };

  it("lists filled fields on the first save", () => {
    expect(computeChangedSubmissionFields(null, base)).toEqual([
      "project_title",
      "tech_stack",
      "description",
      "github_url",
      "youtube_url",
    ]);
  });

  it("detects only real changes, ignoring whitespace and null vs empty", () => {
    const next = { ...base, tagline: "  ", tech_stack: "Next.js, Supabase, Redis " , github_url: "https://github.com/org/repo2" };
    expect(computeChangedSubmissionFields(base, next)).toEqual(["tech_stack", "github_url"]);
    expect(computeChangedSubmissionFields(base, { ...base })).toEqual([]);
  });

  it("describes revisions in plain language", () => {
    expect(describeSubmissionRevision({ is_initial: true, changed_fields: [] })).toBe("first submission");
    expect(describeSubmissionRevision({ is_initial: false, changed_fields: [] })).toBe("saved again with no changes");
    expect(describeSubmissionRevision({ is_initial: false, changed_fields: ["github_url"] })).toBe("updated GitHub link");
    expect(
      describeSubmissionRevision({ is_initial: false, changed_fields: ["project_title", "tech_stack", "youtube_url"] })
    ).toBe("updated project title, tech stack and YouTube link");
  });
});
