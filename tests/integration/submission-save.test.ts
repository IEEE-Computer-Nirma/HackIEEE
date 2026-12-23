import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockState = vi.hoisted(() => ({
  existing: null as ({ id: string; updated_at: string } & Record<string, unknown>) | null,
  revisions: [] as Array<Record<string, unknown>>,
  saved: null as Record<string, unknown> | null,
  updateMisses: false,
  inserts: 0,
  updates: 0,
  updateFilters: {} as Record<string, unknown>,
  team: {} as Record<string, unknown>,
}));

const SWE_TEAM = { id: "team-1", track_id: "track-swe", track_preference: "SWE/healthcare", dev_theme: "healthcare" };

vi.mock("@/app/flags", () => ({
  isLoginOpen: vi.fn(async () => true),
  getResolvedSubmissionWindow: vi.fn(async () => ({ open: true, locked: false })),
}));

vi.mock("@/app/lib/db-cache", () => ({
  getCachedParticipantMembership: vi.fn(async () => ({ team_id: "team-1", role: "leader" })),
  getCachedTeamBundle: vi.fn(async () => ({
    team: mockState.team,
    members: [
      {
        registration_row_id: 1,
        role: "leader",
        registrations: { full_name: "Team Leader" },
        kaggle_username: null,
      },
    ],
  })),
  getCachedActiveTracks: vi.fn(async () => [
    {
      id: "track-ml",
      slug: "ml",
      name: "Machine Learning",
      description: "ML",
      requires_kaggle: true,
      is_active: true,
      sort_order: 0,
    },
    {
      id: "track-swe",
      slug: "swe",
      name: "Software Engineering",
      description: "SWE",
      requires_kaggle: false,
      is_active: true,
      sort_order: 1,
    },
  ]),
  invalidateTeamBundleCache: vi.fn(async () => {}),
}));

vi.mock("@/app/lib/portal-api-helpers", () => ({
  checkSubmissionWindowGuard: vi.fn(async () => null),
}));

vi.mock("@/app/lib/portal-auth", () => ({
  requireVerifiedParticipant: vi.fn(async () => ({
    ok: true,
    registration: { id: 1, full_name: "Team Leader" },
  })),
}));

vi.mock("@/app/lib/redis", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true })),
}));

vi.mock("@/app/lib/submission-ping", () => ({
  pingSubmissionLinks: vi.fn(async () => ({
    github: { ok: true, status: 200, latencyMs: 12, message: "OK" },
    youtube: { ok: true, status: 200, latencyMs: 15, message: "OK" },
    liveDemo: null,
  })),
}));

vi.mock("@/app/lib/supabase/server", () => ({
  getSupabaseAdminClient: vi.fn(() => ({
    from: (table: string) => {
      if (table === "project_submission_revisions") {
        return {
          async insert(row: Record<string, unknown>) {
            mockState.revisions.push(row);
            return { error: null };
          },
        };
      }
      if (table !== "project_submissions") throw new Error(`Unexpected table: ${table}`);
      const query = {
        mode: "select",
        payload: null as Record<string, unknown> | null,
        filters: {} as Record<string, unknown>,
        select() {
          return this;
        },
        eq(column: string, value: unknown) {
          this.filters[column] = value;
          if (this.mode === "update") mockState.updateFilters[column] = value;
          return this;
        },
        update(payload: Record<string, unknown>) {
          this.mode = "update";
          this.payload = payload;
          mockState.updates += 1;
          return this;
        },
        insert(payload: Record<string, unknown>) {
          this.mode = "insert";
          this.payload = payload;
          mockState.inserts += 1;
          return this;
        },
        async maybeSingle() {
          if (this.mode === "update") {
            return {
              data: mockState.updateMisses ? null : { ...this.payload, id: mockState.existing?.id },
              error: null,
            };
          }
          return { data: mockState.existing, error: null };
        },
        async single() {
          return { data: { ...this.payload, id: "submission-new" }, error: null };
        },
      };
      return query;
    },
  })),
}));

import { PUT as saveSubmission } from "@/app/api/submissions/route";

const currentVersion = "2026-12-17T10:00:00.000Z";
const submissionFields = {
  projectTitle: "Team Portal Stabilization",
  tagline: "Reliable collaboration",
  description: "A project description long enough to satisfy the required validation rules.",
  techStack: "Next.js, Supabase",
  githubUrl: "https://github.com/ieee-nirma/hackieee",
  youtubeUrl: "https://youtu.be/dQw4w9WgXcQ",
  liveDemoUrl: "",
};

function makeRequest(expectedUpdatedAt: string | null) {
  return new NextRequest("http://localhost:3000/api/submissions", {
    method: "PUT",
    body: JSON.stringify({ ...submissionFields, expectedUpdatedAt }),
  });
}

describe("project submission save route", () => {
  beforeEach(() => {
    mockState.existing = null;
    mockState.revisions = [];
    mockState.saved = null;
    mockState.updateMisses = false;
    mockState.inserts = 0;
    mockState.updates = 0;
    mockState.updateFilters = {};
    mockState.team = { ...SWE_TEAM };
  });

  it("refuses ML teams, who submit on Kaggle", async () => {
    mockState.team = { id: "team-1", track_id: "track-ml", track_preference: "ML", dev_theme: null };

    const response = await saveSubmission(makeRequest(null));
    const json = await response.json();

    expect(response.status).toBe(403);
    expect(json.error).toContain("Kaggle");
    expect(mockState.inserts).toBe(0);
  });

  it("asks SWE teams to pick a theme before submitting", async () => {
    mockState.team = { id: "team-1", track_id: "track-swe", track_preference: "SWE", dev_theme: null };

    const response = await saveSubmission(makeRequest(null));
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toContain("SWE theme");
    expect(mockState.inserts).toBe(0);
  });

  it("inserts the first submission when no saved row exists", async () => {
    const response = await saveSubmission(makeRequest(null));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockState.inserts).toBe(1);
    expect(mockState.updates).toBe(0);
    expect(mockState.revisions).toHaveLength(1);
    expect(mockState.revisions[0]).toMatchObject({
      team_id: "team-1",
      saved_by_reg_id: 1,
      saved_by_name: "Team Leader",
      is_initial: true,
    });
  });

  it("updates the existing submission with its expected version", async () => {
    mockState.existing = {
      id: "submission-1",
      updated_at: currentVersion,
      project_title: submissionFields.projectTitle,
      tagline: submissionFields.tagline,
      tech_stack: "Next.js",
      description: submissionFields.description,
      github_url: submissionFields.githubUrl,
      youtube_url: submissionFields.youtubeUrl,
      live_demo_url: null,
    };

    const response = await saveSubmission(makeRequest(currentVersion));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockState.updates).toBe(1);
    expect(mockState.inserts).toBe(0);
    expect(mockState.updateFilters).toEqual({ id: "submission-1", updated_at: currentVersion });
    expect(mockState.revisions).toHaveLength(1);
    expect(mockState.revisions[0]).toMatchObject({ is_initial: false, changed_fields: ["tech_stack"] });
  });

  it("rejects an outdated submission version without writing", async () => {
    mockState.existing = { id: "submission-1", updated_at: currentVersion };

    const response = await saveSubmission(makeRequest("2026-12-17T09:59:00.000Z"));
    const json = await response.json();

    expect(response.status).toBe(409);
    expect(json.error).toContain("changed in another session");
    expect(mockState.updates).toBe(0);
    expect(mockState.inserts).toBe(0);
    expect(mockState.revisions).toHaveLength(0);
  });

  it("reports a compare-and-swap miss instead of silently losing the edit", async () => {
    mockState.existing = { id: "submission-1", updated_at: currentVersion };
    mockState.updateMisses = true;

    const response = await saveSubmission(makeRequest(currentVersion));
    const json = await response.json();

    expect(response.status).toBe(409);
    expect(json.error).toContain("changed in another session");
    expect(mockState.updates).toBe(1);
    expect(mockState.inserts).toBe(0);
  });
});
