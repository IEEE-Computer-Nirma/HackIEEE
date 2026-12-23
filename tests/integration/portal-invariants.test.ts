import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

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
    teams: [
      {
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
        member_count: mockState.memberCount,
        max_members: mockState.maxMembers,
        is_recruiting: true,
        is_locked: false,
        created_at: "2026-12-13T00:00:00Z",
      },
    ],
  })),
  getCachedParticipantMembership: vi.fn(async () =>
    mockState.actorInTeam
      ? { team_id: "team-1", role: "member" as const, joined_at: "2026-12-13T00:00:00Z" }
      : null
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
          maybeSingle: async () =>
            table === "teams"
              ? {
                  data: {
                    id: "team-1",
                    name: "Sandwalkers",
                    team_code: "TM-1234",
                    member_count: mockState.memberCount,
                    max_members: mockState.maxMembers,
                    is_locked: false,
                  },
                }
              : { data: null },
        }),
      }),
    }),
  })),
}));

vi.mock("@/app/lib/kaggle", () => ({
  kaggleAccountError: vi.fn(async () => "There is no such Kaggle account."),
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

import { GET as getTeams, POST as createTeam } from "@/app/api/teams/route";
import { POST as respondInvite } from "@/app/api/invites/[id]/respond/route";
import { POST as sendInvite } from "@/app/api/invites/route";
import { POST as startKaggle } from "@/app/api/portal/kaggle/route";
import { PATCH as updateTeam } from "@/app/api/teams/[id]/route";
import { PUT as saveSubmission } from "@/app/api/submissions/route";
import { sendTeamInviteEmail } from "@/services/email";

describe("Portal Integration & Security Invariants", () => {
  beforeEach(() => {
    vi.mocked(sendTeamInviteEmail).mockClear();
    mockState.lockAt = "2027-01-02T23:59:00+05:30";
    mockState.memberCount = 3;
    mockState.maxMembers = 4;
    mockState.actorInTeam = false;
    mockState.teamCreationOpen = true;
    mockState.teamJoiningOpen = true;
    mockState.teamLocked = false;
    mockState.trackSelectionOpen = true;
    mockState.submissionWindowOpen = false;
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

  it("routes invitation rejection through the atomic response RPC", async () => {
    const req = new NextRequest("http://localhost:3000/api/invites/inv-reject/respond", {
      method: "POST",
      body: JSON.stringify({ action: "decline" }),
    });
    const res = await respondInvite(req, {
      params: Promise.resolve({ id: "inv-reject" }),
    });

    expect(res.status).toBe(200);
    expect(mockState.rpcCalls).toContainEqual({
      fn: "respond_team_invite",
      args: expect.objectContaining({
        p_invite_id: "inv-reject",
        p_action: "decline",
        p_actor_reg_id: mockState.actorRegId,
      }),
    });
  });

  it("does not lock anything just because the planned lock date has passed", async () => {
    mockState.lockAt = "2020-01-01T00:00:00Z";

    const kaggleReq = new NextRequest("http://localhost:3000/api/portal/kaggle", {
      method: "POST",
      body: JSON.stringify({ kaggleUsername: "late_user" }),
    });
    expect((await startKaggle(kaggleReq)).status).not.toBe(403);
  });

  it("blocks team updates, track changes, Kaggle updates, and accepts once PORTAL_STAGE locks rosters", async () => {
    mockState.teamLocked = true;

    const kaggleReq = new NextRequest("http://localhost:3000/api/portal/kaggle", {
      method: "POST",
      body: JSON.stringify({ kaggleUsername: "late_user" }),
    });
    expect((await startKaggle(kaggleReq)).status).toBe(403);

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

  it("keeps the track selection control authoritative when the flag is closed", async () => {
    mockState.trackSelectionOpen = false;
    const req = new NextRequest("http://localhost:3000/api/teams/team-1", {
      method: "PATCH",
      body: JSON.stringify({ trackId: "11111111-1111-4111-8111-111111111111" }),
    });

    const res = await updateTeam(req, { params: Promise.resolve({ id: "team-1" }) });
    expect(res.status).toBe(403);
    expect(mockState.rpcCalls).toHaveLength(0);
  });

  it("rejects a SWE track selection without a theme", async () => {
    const res = await updateTeam(
      new NextRequest("http://localhost:3000/api/teams/team-1", {
        method: "PATCH",
        body: JSON.stringify({ trackId: "22222222-2222-4222-8222-222222222222" }),
      }),
      { params: Promise.resolve({ id: "team-1" }) }
    );
    expect(res.status).toBe(400);
  });

  it("persists an open track selection through the team update RPC", async () => {
    const req = new NextRequest("http://localhost:3000/api/teams/team-1", {
      method: "PATCH",
      body: JSON.stringify({ trackId: "22222222-2222-4222-8222-222222222222", devTheme: "fintech" }),
    });

    const res = await updateTeam(req, { params: Promise.resolve({ id: "team-1" }) });
    expect(res.status).toBe(200);
    expect(mockState.rpcCalls).toContainEqual({
      fn: "update_team_details_and_track",
      args: expect.objectContaining({
        p_team_id: "team-1",
        p_track_id: "22222222-2222-4222-8222-222222222222",
        p_clear_track: false,
      }),
    });
  });

  it("keeps invitations in-app and returns the same response for registered and unknown addresses", async () => {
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
    expect(sendTeamInviteEmail).not.toHaveBeenCalled();
  });

  it("does not dispatch an invitation when the team has reached capacity", async () => {
    mockState.memberCount = mockState.maxMembers;
    const req = new NextRequest("http://localhost:3000/api/invites", {
      method: "POST",
      body: JSON.stringify({ inviteeEmail: "registered@nirmauni.ac.in" }),
    });

    const res = await sendInvite(req);

    expect(res.status).toBe(409);
    expect(mockState.rpcCalls).toHaveLength(0);
    expect(sendTeamInviteEmail).not.toHaveBeenCalled();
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
          youtubeUrl: "https://youtu.be/dQw4w9WgXcQ",
        }),
      })
    );
    expect(subRes.status).toBe(403);
  });
});
