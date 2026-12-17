import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const DEFAULT_OPEN_TEAM = {
  id: "team-1",
  team_code: "TM-1234",
  name: "Sandwalkers",
  title: "AI Squad",
  avatar: "sand-crest",
  description: "Open team looking for ML devs",
  track_id: "11111111-1111-4111-8111-111111111111",
  track_preference: "ML",
  leader_name: "Leader User",
  leader_university: "Nirma University",
  member_count: 3,
  max_members: 4,
  is_recruiting: true,
  is_locked: false,
  created_at: "2026-12-13T00:00:00Z",
};

const mockState = vi.hoisted(() => ({
  lockAt: "2027-01-02T23:59:00+05:30",
  memberCount: 3,
  maxMembers: 4,
  actorRegId: 101,
  actorInTeam: false,
  teamCreationOpen: true,
  teamJoiningOpen: true,
  teamLocked: false,
  trackSelectionOpen: true,
  submissionWindowOpen: false,
  availableTeams: null as Array<Record<string, unknown>> | null,
  expiredTeamIds: [] as string[],
  teamBundle: null as {
    team: Record<string, unknown>;
    members: Array<Record<string, unknown>>;
  } | null,
  existingSubmission: null as Record<string, unknown> | null,
  upsertedSubmissions: [] as Array<Record<string, unknown>>,
  insertedSubmissionLogs: [] as Array<Record<string, unknown>>,
  rpcCalls: [] as Array<{ fn: string; args: Record<string, unknown> }>,
}));

vi.mock("@/app/flags", () => ({
  isLoginOpen: vi.fn(async () => true),
  isTeamCreationOpen: vi.fn(async () => mockState.teamCreationOpen),
  isTeamJoiningOpen: vi.fn(async () => mockState.teamJoiningOpen),
  isTeamLockActive: vi.fn(async () => mockState.teamLocked),
  isTrackSelectionOpen: vi.fn(async () => mockState.trackSelectionOpen),
  getResolvedSubmissionWindow: vi.fn(async () => ({
    open: mockState.submissionWindowOpen,
    locked: false,
    scheduleEnabled: false,
    manualOpen: mockState.submissionWindowOpen,
    mode: mockState.submissionWindowOpen ? "open" : "closed",
    startAt: "2027-01-02T00:00:00+05:30",
    endAt: "2027-01-03T23:59:59+05:30",
    reason: mockState.submissionWindowOpen ? "Open" : "Closed",
  })),
  getPortalFeatureFlags: vi.fn(async () => ({
    teamCreationOpen: mockState.teamCreationOpen,
    teamJoiningOpen: mockState.teamJoiningOpen,
    teamLocked: mockState.teamLocked,
    trackSelectionOpen: mockState.trackSelectionOpen,
    submissionWindowOpen: mockState.submissionWindowOpen,
    submissionLocked: false,
    submissionScheduleEnabled: false,
  })),
}));

vi.mock("@/app/lib/portal-auth", () => ({
  requireVerifiedParticipant: vi.fn(async () => ({
    ok: true,
    user: { id: "auth-1", email: "leader@nirmauni.ac.in" },
    registration: {
      id: mockState.actorRegId,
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
    lock_at: mockState.lockAt,
    max_team_size: mockState.maxMembers,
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
    teams: mockState.availableTeams ?? [
      {
        ...DEFAULT_OPEN_TEAM,
        member_count: mockState.memberCount,
        max_members: mockState.maxMembers,
      },
    ],
  })),
  getCachedParticipantMembership: vi.fn(async () =>
    mockState.actorInTeam
      ? { team_id: "team-1", role: "member" as const, joined_at: "2026-12-13T00:00:00Z" }
      : null
  ),
  getCachedTeamBundle: vi.fn(async () =>
    mockState.teamBundle ?? {
      team: {
        id: "team-1",
        track_id: "11111111-1111-4111-8111-111111111111",
        track_preference: "ML",
        is_locked: false,
      },
      members: [
        {
          registration_row_id: mockState.actorRegId,
          role: "leader",
          kaggle_username: "leader_ml",
          registrations: { full_name: "Leader User" },
        },
      ],
    }
  ),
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
          maybeSingle: async () => {
            if (table === "teams") {
              return {
                data: {
                  id: "team-1",
                  name: "Sandwalkers",
                  team_code: "TM-1234",
                  member_count: mockState.memberCount,
                  max_members: mockState.maxMembers,
                  is_locked: false,
                },
              };
            }
            if (table === "project_submissions") {
              return { data: mockState.existingSubmission, error: null };
            }
            return { data: null, error: null };
          },
        }),
      }),
      upsert: (payload: Record<string, unknown>) => ({
        select: () => ({
          single: async () => {
            mockState.upsertedSubmissions.push(payload);
            const saved = { id: "sub-1", ...payload };
            return { data: saved, error: null };
          },
        }),
      }),
      insert: async (row: Record<string, unknown>) => {
        if (table === "project_submission_logs") {
          mockState.insertedSubmissionLogs.push(row);
        }
        return { error: null };
      },
    }),
  })),
}));

vi.mock("@/src/dao/portal-dao", () => ({
  callPortalRpc: vi.fn(async (fnName: string, args: Record<string, unknown>) => {
    mockState.rpcCalls.push({ fn: fnName, args });

    if (fnName === "respond_team_invite" && args.p_action === "accept") {
      if (mockState.actorInTeam) {
        return {
          data: { success: false, error: "Participant already belongs to an active team." },
          error: null,
        };
      }
      if (mockState.memberCount >= mockState.maxMembers) {
        return {
          data: {
            success: false,
            error: "This team has already reached the maximum of 4 members.",
          },
          error: null,
        };
      }
      mockState.memberCount += 1;
      return {
        data: {
          success: true,
          team_id: "team-1",
          member_count: mockState.memberCount,
          target_reg_id: mockState.actorRegId,
          expired_team_ids: mockState.expiredTeamIds,
        },
        error: null,
      };
    }

    if (fnName === "send_team_invite") {
      // Simulates non-enumerating success regardless of registration status
      return {
        data: {
          success: true,
          delivered: args.p_invitee_email === "registered@nirmauni.ac.in",
          target_reg_id: args.p_invitee_email === "registered@nirmauni.ac.in" ? 202 : null,
        },
        error: null,
      };
    }

    return { data: { success: true }, error: null };
  }),
}));

vi.mock("@/services/email", () => ({
  sendTeamInviteEmail: vi.fn(async () => ({ success: true })),
}));

import { invalidateTeamBundleCache } from "@/app/lib/db-cache";
import { GET as getTeams, POST as createTeam } from "@/app/api/teams/route";
import { POST as respondInvite } from "@/app/api/invites/[id]/respond/route";
import { POST as sendInvite } from "@/app/api/invites/route";
import { PATCH as updateKaggle } from "@/app/api/portal/kaggle/route";
import { PATCH as updateTeam } from "@/app/api/teams/[id]/route";
import { GET as getTracks } from "@/app/api/tracks/route";
import { PUT as saveSubmission } from "@/app/api/submissions/route";

describe("Portal Integration & Security Invariants", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockState.lockAt = "2027-01-02T23:59:00+05:30";
    mockState.memberCount = 3;
    mockState.maxMembers = 4;
    mockState.actorInTeam = false;
    mockState.teamCreationOpen = true;
    mockState.teamJoiningOpen = true;
    mockState.teamLocked = false;
    mockState.trackSelectionOpen = true;
    mockState.submissionWindowOpen = false;
    mockState.availableTeams = null;
    mockState.expiredTeamIds = [];
    mockState.teamBundle = null;
    mockState.existingSubmission = null;
    mockState.upsertedSubmissions = [];
    mockState.insertedSubmissionLogs = [];
    mockState.rpcCalls = [];
  });

  it("never allows a 5th member when two concurrent accepts race for the 4th slot", async () => {
    const makeReq = () =>
      new NextRequest("http://localhost:3000/api/invites/inv-1/respond", {
        method: "POST",
        body: JSON.stringify({ action: "accept" }),
      });

    const [res1, res2] = await Promise.all([
      respondInvite(makeReq(), { params: Promise.resolve({ id: "inv-1" }) }),
      respondInvite(makeReq(), { params: Promise.resolve({ id: "inv-2" }) }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 409]);
    expect(mockState.memberCount).toBe(4);
  });

  it("prevents joining a second team once already in a team", async () => {
    mockState.actorInTeam = true;
    const req = new NextRequest("http://localhost:3000/api/invites/inv-3/respond", {
      method: "POST",
      body: JSON.stringify({ action: "accept" }),
    });
    const res = await respondInvite(req, { params: Promise.resolve({ id: "inv-3" }) });
    expect(res.status).toBe(409);
  });

  it("blocks team updates, track changes, Kaggle updates, and accepts after deadline", async () => {
    mockState.lockAt = "2020-01-01T00:00:00Z";

    const kaggleReq = new NextRequest("http://localhost:3000/api/portal/kaggle", {
      method: "PATCH",
      body: JSON.stringify({ kaggleUsername: "late_user" }),
    });
    expect((await updateKaggle(kaggleReq)).status).toBe(403);

    const teamReq = new NextRequest("http://localhost:3000/api/teams/team-1", {
      method: "PATCH",
      body: JSON.stringify({ trackId: "11111111-1111-4111-8111-111111111111" }),
    });
    expect((await updateTeam(teamReq, { params: Promise.resolve({ id: "team-1" }) })).status).toBe(403);

    const acceptReq = new NextRequest("http://localhost:3000/api/invites/inv-4/respond", {
      method: "POST",
      body: JSON.stringify({ action: "accept" }),
    });
    expect((await respondInvite(acceptReq, { params: Promise.resolve({ id: "inv-4" }) })).status).toBe(403);
  });

  it("returns identical invite response whether or not target email is registered", async () => {
    const reqRegistered = new NextRequest("http://localhost:3000/api/invites", {
      method: "POST",
      body: JSON.stringify({ inviteeEmail: "registered@nirmauni.ac.in", sendEmail: false }),
    });
    const reqUnregistered = new NextRequest("http://localhost:3000/api/invites", {
      method: "POST",
      body: JSON.stringify({ inviteeEmail: "nobody@example.com", sendEmail: false }),
    });

    const [r1, r2] = await Promise.all([sendInvite(reqRegistered), sendInvite(reqUnregistered)]);
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(await r1.json()).toEqual(await r2.json());
  });

  it("does not expose member emails or Kaggle usernames in the public teams directory", async () => {
    const req = new NextRequest("http://localhost:3000/api/teams");
    const res = await getTeams(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    const serialized = JSON.stringify(json);
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("kaggle_username");
  });

  it("enforces TEAM_CREATION_OPEN, TEAM_JOINING_OPEN, TRACK_SELECTION_OPEN, and SUBMISSION_WINDOW_OPEN", async () => {
    mockState.teamCreationOpen = false;
    const createRes = await createTeam(
      new NextRequest("http://localhost:3000/api/teams", {
        method: "POST",
        body: JSON.stringify({
          name: "Locked Builders",
          description: "Testing closed creation flag enforcement.",
        }),
      })
    );
    expect(createRes.status).toBe(403);

    mockState.teamJoiningOpen = false;
    const inviteRes = await sendInvite(
      new NextRequest("http://localhost:3000/api/invites", {
        method: "POST",
        body: JSON.stringify({ inviteeEmail: "peer@nirmauni.ac.in", sendEmail: false }),
      })
    );
    expect(inviteRes.status).toBe(403);

    mockState.trackSelectionOpen = false;
    const trackRes = await updateTeam(
      new NextRequest("http://localhost:3000/api/teams/team-1", {
        method: "PATCH",
        body: JSON.stringify({ trackId: "11111111-1111-4111-8111-111111111111" }),
      }),
      { params: Promise.resolve({ id: "team-1" }) }
    );
    expect(trackRes.status).toBe(403);

    mockState.submissionWindowOpen = false;
    const subRes = await saveSubmission(
      new NextRequest("http://localhost:3000/api/submissions", {
        method: "PUT",
        body: JSON.stringify({
          projectTitle: "Test Project",
          techStack: "Next.js",
          description: "Testing that project submissions stay blocked when SUBMISSION_WINDOW_OPEN=false.",
          githubUrl: "https://github.com/ieee-nirma/hackieee",
          demoUrl: "https://youtu.be/dQw4w9WgXcQ",
        }),
      })
    );
    expect(subRes.status).toBe(403);
  });

  it("blocks GET /api/tracks and PATCH /api/portal/kaggle with 403 when TRACK_SELECTION_OPEN=false", async () => {
    mockState.trackSelectionOpen = false;

    const tracksRes = await getTracks(new NextRequest("http://localhost:3000/api/tracks"));
    expect(tracksRes.status).toBe(403);
    expect(await tracksRes.json()).toMatchObject({
      success: false,
      error: expect.any(String),
    });

    const kaggleRes = await updateKaggle(
      new NextRequest("http://localhost:3000/api/portal/kaggle", {
        method: "PATCH",
        body: JSON.stringify({ kaggleUsername: "valid_kaggle_id" }),
      })
    );
    expect(kaggleRes.status).toBe(403);
    expect(await kaggleRes.json()).toMatchObject({
      success: false,
      error: expect.any(String),
    });
  });

  it("returns 400 structured errors on malformed JSON in invite endpoints", async () => {
    const inviteRes = await sendInvite(
      new NextRequest("http://localhost:3000/api/invites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{bad-json",
      })
    );
    expect(inviteRes.status).toBe(400);
    expect(await inviteRes.json()).toEqual({
      success: false,
      error: expect.any(String),
    });

    const respondRes = await respondInvite(
      new NextRequest("http://localhost:3000/api/invites/inv-bad/respond", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{bad-json",
      }),
      { params: Promise.resolve({ id: "inv-bad" }) }
    );
    expect(respondRes.status).toBe(400);
    expect(await respondRes.json()).toEqual({
      success: false,
      error: expect.any(String),
    });
  });

  it("invalidates team bundle caches for every expired competing team on invite acceptance", async () => {
    mockState.expiredTeamIds = ["team-2", "team-3", "team-1", "team-2"];

    const res = await respondInvite(
      new NextRequest("http://localhost:3000/api/invites/inv-accept/respond", {
        method: "POST",
        body: JSON.stringify({ action: "accept" }),
      }),
      { params: Promise.resolve({ id: "inv-accept" }) }
    );

    expect(res.status).toBe(200);
    const invalidatedIds = vi
      .mocked(invalidateTeamBundleCache)
      .mock.calls.map(([teamId]) => teamId);
    expect(invalidatedIds.sort()).toEqual(["team-2", "team-3"]);
    expect(invalidatedIds).not.toContain("team-1");
  });

  it("paginates GET /api/teams across multiple open teams and filters", async () => {
    mockState.availableTeams = [
      {
        ...DEFAULT_OPEN_TEAM,
        id: "team-a",
        team_code: "TM-0001",
        name: "Alpha Mesh",
        track_id: "11111111-1111-4111-8111-111111111111",
        track_preference: "ML",
        member_count: 2,
      },
      {
        ...DEFAULT_OPEN_TEAM,
        id: "team-b",
        team_code: "TM-0002",
        name: "Beta Cloud",
        track_id: "22222222-2222-4222-8222-222222222222",
        track_preference: "SWE",
        member_count: 2,
      },
      {
        ...DEFAULT_OPEN_TEAM,
        id: "team-c",
        team_code: "TM-0003",
        name: "Gamma Vision",
        track_id: "11111111-1111-4111-8111-111111111111",
        track_preference: "ML",
        member_count: 3,
      },
      {
        ...DEFAULT_OPEN_TEAM,
        id: "team-d",
        team_code: "TM-0004",
        name: "Delta Mesh",
        track_id: "22222222-2222-4222-8222-222222222222",
        track_preference: "SWE",
        member_count: 1,
      },
      {
        ...DEFAULT_OPEN_TEAM,
        id: "team-e",
        team_code: "TM-0005",
        name: "Epsilon Agents",
        track_id: "11111111-1111-4111-8111-111111111111",
        track_preference: "ML",
        member_count: 2,
      },
      {
        ...DEFAULT_OPEN_TEAM,
        id: "team-full",
        team_code: "TM-9999",
        name: "Full Squad",
        track_id: "11111111-1111-4111-8111-111111111111",
        track_preference: "ML",
        member_count: 4,
      },
    ];

    const page1Res = await getTeams(new NextRequest("http://localhost:3000/api/teams?page=1&limit=2"));
    expect(page1Res.status).toBe(200);
    const page1 = await page1Res.json();
    expect(page1).toMatchObject({
      success: true,
      totalOpenTeams: 5,
      page: 1,
      limit: 2,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: false,
    });
    expect(page1.teams.map((t: { id: string }) => t.id)).toEqual(["team-a", "team-b"]);

    const page3Res = await getTeams(new NextRequest("http://localhost:3000/api/teams?page=99&limit=2"));
    const page3 = await page3Res.json();
    expect(page3).toMatchObject({
      page: 3,
      totalPages: 3,
      hasNextPage: false,
      hasPrevPage: true,
    });
    expect(page3.teams.map((t: { id: string }) => t.id)).toEqual(["team-e"]);

    const filteredRes = await getTeams(
      new NextRequest("http://localhost:3000/api/teams?q=mesh&track=swe&page=1&limit=10")
    );
    const filtered = await filteredRes.json();
    expect(filtered).toMatchObject({
      totalOpenTeams: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    });
    expect(filtered.teams.map((t: { id: string }) => t.id)).toEqual(["team-d"]);
  });

  it("validates demoUrl & Kiro fields, runs pings, upserts submission, and inserts audit logs", async () => {
    mockState.submissionWindowOpen = true;
    mockState.actorInTeam = true;

    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.startsWith("https://api.github.com/repos/")) {
        return new Response(JSON.stringify({ private: false, full_name: "ieee-nirma/hackieee" }), {
          status: 200,
        });
      }
      if (target.startsWith("https://www.youtube.com/oembed?")) {
        return new Response(JSON.stringify({ title: "Kiro Build Walkthrough" }), { status: 200 });
      }
      return new Response(null, { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const invalidKiroRes = await saveSubmission(
      new NextRequest("http://localhost:3000/api/submissions", {
        method: "PUT",
        body: JSON.stringify({
          projectTitle: "Arrakis Mesh",
          techStack: "Next.js, Supabase",
          description: "Offline telemetry mesh router with edge caching and automatic sync.",
          githubUrl: "https://github.com/ieee-nirma/hackieee",
          demoUrl: "https://docs.google.com/presentation/d/abc123/edit",
          usedKiro: true,
          kiroUsageVideoUrl: "",
          kiroUsageWhere: "short",
        }),
      })
    );
    expect(invalidKiroRes.status).toBe(400);

    const createRes = await saveSubmission(
      new NextRequest("http://localhost:3000/api/submissions", {
        method: "PUT",
        body: JSON.stringify({
          projectTitle: "Arrakis Mesh",
          tagline: "Offline telemetry router",
          techStack: "Next.js, Supabase",
          description: "Offline telemetry mesh router with edge caching and automatic sync.",
          githubUrl: "https://github.com/ieee-nirma/hackieee",
          demoUrl: "https://docs.google.com/presentation/d/abc123/edit",
          usedKiro: true,
          kiroUsageVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
          kiroUsageWhere: "Used Kiro spec workflow for API validation, route guards, and tests.",
        }),
      })
    );

    expect(createRes.status).toBe(200);
    const createJson = await createRes.json();
    expect(createJson.success).toBe(true);
    expect(createJson.pingResults).toMatchObject({
      github: { ok: true, status: 200 },
      demo: { ok: true, status: 200 },
      kiroVideo: { ok: true, status: 200 },
    });
    expect(mockState.upsertedSubmissions).toHaveLength(1);
    expect(mockState.upsertedSubmissions[0]).toMatchObject({
      demo_url: "https://docs.google.com/presentation/d/abc123/edit",
      youtube_url: null,
      used_kiro: true,
      kiro_usage_video_url: "https://youtu.be/dQw4w9WgXcQ",
    });
    expect(mockState.insertedSubmissionLogs).toHaveLength(1);
    expect(mockState.insertedSubmissionLogs[0]).toMatchObject({
      submission_id: "sub-1",
      team_id: "team-1",
      action: "created",
      actor_reg_id: 101,
      previous_values: null,
    });

    mockState.existingSubmission = {
      id: "sub-1",
      ...mockState.upsertedSubmissions[0],
    };

    const updateRes = await saveSubmission(
      new NextRequest("http://localhost:3000/api/submissions", {
        method: "PUT",
        body: JSON.stringify({
          projectTitle: "Arrakis Mesh v2",
          techStack: "Next.js, Supabase, Redis",
          description: "Updated offline telemetry mesh router with edge caching and sync.",
          githubUrl: "https://github.com/ieee-nirma/hackieee",
          demoUrl: "https://docs.google.com/presentation/d/abc123/edit",
          usedKiro: false,
        }),
      })
    );
    expect(updateRes.status).toBe(200);
    expect(mockState.insertedSubmissionLogs).toHaveLength(2);
    expect(mockState.insertedSubmissionLogs[1]).toMatchObject({
      action: "updated",
      previous_values: expect.objectContaining({
        project_title: "Arrakis Mesh",
        used_kiro: true,
      }),
      new_values: expect.objectContaining({
        project_title: "Arrakis Mesh v2",
        used_kiro: false,
      }),
    });
  });

  it("allows undecided teams to submit when TRACK_SELECTION_OPEN=false but blocks them when true", async () => {
    mockState.submissionWindowOpen = true;
    mockState.actorInTeam = true;
    mockState.teamBundle = {
      team: {
        id: "team-1",
        track_id: null,
        track_preference: null,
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

    const payload = {
      projectTitle: "Undecided Track Squad",
      techStack: "TypeScript, Next.js",
      description: "Submitting while track selection is intentionally disabled by organizers.",
      githubUrl: "https://github.com/ieee-nirma/hackieee",
      demoUrl: "https://docs.google.com/presentation/d/undecided/edit",
      usedKiro: false,
    };

    mockState.trackSelectionOpen = true;
    const blockedRes = await saveSubmission(
      new NextRequest("http://localhost:3000/api/submissions", {
        method: "PUT",
        body: JSON.stringify(payload),
      })
    );
    expect(blockedRes.status).toBe(400);

    mockState.trackSelectionOpen = false;
    const allowedRes = await saveSubmission(
      new NextRequest("http://localhost:3000/api/submissions", {
        method: "PUT",
        body: JSON.stringify(payload),
      })
    );
    expect(allowedRes.status).toBe(200);
    expect(mockState.upsertedSubmissions).toHaveLength(1);
    expect(mockState.insertedSubmissionLogs).toHaveLength(1);
  });
});
