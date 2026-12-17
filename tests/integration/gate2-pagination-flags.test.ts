import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockState = vi.hoisted(() => ({
  trackSelectionOpen: true,
  submissionWindowOpen: false,
  submissionLocked: false,
  availableTeams: [] as Array<Record<string, unknown>>,
  teamBundle: null as {
    team: Record<string, unknown>;
    members: Array<Record<string, unknown>>;
  } | null,
}));

vi.mock("@/app/flags", () => ({
  isLoginOpen: vi.fn(async () => true),
  isTeamCreationOpen: vi.fn(async () => true),
  isTeamJoiningOpen: vi.fn(async () => true),
  isTeamLockActive: vi.fn(async () => false),
  isTrackSelectionOpen: vi.fn(async () => mockState.trackSelectionOpen),
  getResolvedSubmissionWindow: vi.fn(async () => ({
    open: mockState.submissionWindowOpen && !mockState.submissionLocked,
    locked: mockState.submissionLocked,
    scheduleEnabled: false,
    manualOpen: mockState.submissionWindowOpen,
    mode: mockState.submissionLocked
      ? "locked"
      : mockState.submissionWindowOpen
        ? "open"
        : "closed",
    startAt: "2027-01-02T00:00:00+05:30",
    endAt: "2027-01-03T23:59:59+05:30",
    reason: mockState.submissionLocked
      ? "Locked"
      : mockState.submissionWindowOpen
        ? "Open"
        : "Closed",
  })),
}));

vi.mock("@/app/lib/portal-auth", () => ({
  requireVerifiedParticipant: vi.fn(async () => ({
    ok: true,
    user: { id: "auth-1", email: "leader@nirmauni.ac.in" },
    registration: {
      id: 101,
      registration_id: "HI27-PP03-ABCD",
      email: "leader@nirmauni.ac.in",
      college_email: "leader@nirmauni.ac.in",
      full_name: "Leader User",
      university: "Nirma University",
      degree: "B.Tech",
      branch: "CSE",
      year_of_study: "3rd Year",
      is_ieee_member: true,
      is_ieee_cs_member: true,
    },
  })),
}));

vi.mock("@/app/lib/redis", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true, remaining: 10, retryAfterSeconds: 60 })),
}));

vi.mock("@/app/lib/db-cache", () => ({
  getCachedPortalConfig: vi.fn(async () => ({
    lock_at: "2027-01-02T23:59:00+05:30",
    max_team_size: 4,
    max_pending_requests: 3,
  })),
  getCachedActiveTracks: vi.fn(async () => [
    {
      id: "11111111-1111-4111-8111-111111111111",
      slug: "ml",
      name: "ML — Machine Learning",
      description: "ML",
      requires_kaggle: true,
      is_active: true,
      sort_order: 1,
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      slug: "swe",
      name: "SWE — Software Engineering",
      description: "SWE",
      requires_kaggle: false,
      is_active: true,
      sort_order: 2,
    },
  ]),
  getCachedAvailableTeams: vi.fn(async () => ({
    cacheSource: "redis" as const,
    teams: mockState.availableTeams,
  })),
  getCachedParticipantMembership: vi.fn(async () => ({
    team_id: "team-1",
    role: "leader" as const,
    joined_at: "2026-12-13T00:00:00Z",
  })),
  getCachedTeamBundle: vi.fn(async () => mockState.teamBundle),
  invalidateTeamsDirectoryCache: vi.fn(async () => {}),
  invalidateTeamBundleCache: vi.fn(async () => {}),
  invalidateParticipantMembershipCache: vi.fn(async () => {}),
  invalidateParticipantInvitesCache: vi.fn(async () => {}),
}));

vi.mock("@/app/lib/supabase/server", () => ({
  getSupabaseAdminClient: vi.fn(() => ({
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
          order: () => ({
            limit: async () => ({ data: [], error: null }),
          }),
        }),
      }),
      upsert: (payload: Record<string, unknown>) => ({
        select: () => ({
          single: async () => ({ data: { id: "sub-1", ...payload }, error: null }),
        }),
      }),
      insert: async () => ({ error: null }),
    }),
  })),
}));

import { GET as getTeams } from "@/app/api/teams/route";
import { GET as getSubmission, PUT as saveSubmission } from "@/app/api/submissions/route";
import { POST as pingSubmission } from "@/app/api/submissions/ping/route";

describe("Gate 2 Pagination & Flag Matrix Integration", () => {
  beforeEach(() => {
    mockState.trackSelectionOpen = true;
    mockState.submissionWindowOpen = false;
    mockState.submissionLocked = false;
    mockState.availableTeams = Array.from({ length: 60 }, (_, idx) => ({
      id: `team-${idx + 1}`,
      team_code: `TM-${String(idx + 1).padStart(4, "0")}`,
      name: `Squad ${idx + 1}`,
      title: `Title ${idx + 1}`,
      avatar: "sand-crest",
      description: "Looking for builders",
      track_id: "22222222-2222-4222-8222-222222222222",
      track_preference: "SWE",
      leader_name: `Leader ${idx + 1}`,
      leader_university: "Nirma University",
      member_count: 1,
      max_members: 4,
      is_recruiting: true,
      is_locked: false,
      created_at: "2026-12-13T00:00:00Z",
    }));
    mockState.teamBundle = {
      team: {
        id: "team-1",
        track_id: "11111111-1111-4111-8111-111111111111",
        track_preference: "ML",
        is_locked: false,
      },
      members: [
        {
          registration_row_id: 101,
          role: "leader",
          kaggle_username: null,
          registrations: { full_name: "Leader User" },
        },
      ],
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("clamps /api/teams pagination boundary inputs (page<=0, huge page, limit=0, limit=999, pageSize)", async () => {
    const p0 = await (await getTeams(new NextRequest("http://localhost:3000/api/teams?page=0"))).json();
    expect(p0).toMatchObject({ page: 1, limit: 12, totalOpenTeams: 60, totalPages: 5 });
    expect(p0.teams).toHaveLength(12);

    const pNeg = await (await getTeams(new NextRequest("http://localhost:3000/api/teams?page=-5"))).json();
    expect(pNeg).toMatchObject({ page: 1, hasPrevPage: false, hasNextPage: true });

    const pHuge = await (
      await getTeams(new NextRequest("http://localhost:3000/api/teams?page=999999&limit=12"))
    ).json();
    expect(pHuge).toMatchObject({ page: 5, totalPages: 5, hasNextPage: false, hasPrevPage: true });
    expect(pHuge.teams).toHaveLength(12);

    const l0 = await (await getTeams(new NextRequest("http://localhost:3000/api/teams?limit=0"))).json();
    expect(l0).toMatchObject({ limit: 1, totalPages: 60 });
    expect(l0.teams).toHaveLength(1);

    const l999 = await (await getTeams(new NextRequest("http://localhost:3000/api/teams?limit=999"))).json();
    expect(l999).toMatchObject({ limit: 50, totalPages: 2 });
    expect(l999.teams).toHaveLength(50);

    const ps5 = await (await getTeams(new NextRequest("http://localhost:3000/api/teams?pageSize=5"))).json();
    expect(ps5).toMatchObject({ limit: 5, totalPages: 12 });
    expect(ps5.teams).toHaveLength(5);

    const empty = await (
      await getTeams(new NextRequest("http://localhost:3000/api/teams?q=nonexistent-team-xyz"))
    ).json();
    expect(empty).toMatchObject({
      totalOpenTeams: 0,
      page: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
      teams: [],
    });
  });

  it("blocks PUT /api/submissions and POST /api/submissions/ping when locked while keeping GET readable", async () => {
    mockState.submissionWindowOpen = false;
    mockState.submissionLocked = true;

    const getRes = await getSubmission(new NextRequest("http://localhost:3000/api/submissions"));
    expect(getRes.status).toBe(200);
    expect((await getRes.json()).submissionWindow).toMatchObject({ open: false, locked: true });

    const putRes = await saveSubmission(
      new NextRequest("http://localhost:3000/api/submissions", {
        method: "PUT",
        body: JSON.stringify({
          projectTitle: "Locked App",
          techStack: "Next.js",
          description: "Testing locked submission window cannot be mutated via PUT.",
          githubUrl: "https://github.com/ieee-nirma/hackieee",
          demoUrl: "https://docs.google.com/presentation/d/abc/edit",
        }),
      })
    );
    expect(putRes.status).toBe(403);

    const pingRes = await pingSubmission(
      new NextRequest("http://localhost:3000/api/submissions/ping", {
        method: "POST",
        body: JSON.stringify({
          githubUrl: "https://github.com/ieee-nirma/hackieee",
          demoUrl: "https://docs.google.com/presentation/d/abc/edit",
        }),
      })
    );
    expect(pingRes.status).toBe(403);
  });

  it("does not block ML team missing leader Kaggle ID when TRACK_SELECTION_OPEN=false", async () => {
    mockState.submissionWindowOpen = true;
    mockState.submissionLocked = false;
    mockState.trackSelectionOpen = false;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        if (String(url).startsWith("https://api.github.com/repos/")) {
          return new Response(JSON.stringify({ private: false, full_name: "ieee/hackieee" }), {
            status: 200,
          });
        }
        return new Response(null, { status: 200 });
      })
    );

    const res = await saveSubmission(
      new NextRequest("http://localhost:3000/api/submissions", {
        method: "PUT",
        body: JSON.stringify({
          projectTitle: "ML Squad Without Kaggle",
          techStack: "PyTorch, Next.js",
          description: "Submitting when track selection is closed and leader cannot edit Kaggle ID.",
          githubUrl: "https://github.com/ieee-nirma/hackieee",
          demoUrl: "https://docs.google.com/presentation/d/abc/edit",
          usedKiro: false,
        }),
      })
    );
    expect(res.status).toBe(200);
  });
});
