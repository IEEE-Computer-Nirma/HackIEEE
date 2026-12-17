import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canAcceptMoreMembers,
  canLeaderLeaveTeam,
  canSubmitJoinRequest,
  evaluateTeamChecklist,
  isPortalDeadlinePassed,
} from "@/src/services/portal-rules";
import {
  changePasswordSchema,
  createTeamSchema,
  joinRequestSchema,
  kaggleUsernameSchema,
  projectSubmissionSchema,
  submissionPingSchema,
  teamAvatarSchema,
  updateParticipantProfileSchema,
} from "@/app/lib/team-schema";
import { formatPostgrestIlikeValue } from "@/app/lib/db-cache";
import {
  pingDemoUrl,
  pingKiroUsageVideoUrl,
  pingSubmissionLinks,
} from "@/app/lib/submission-ping";
import { resolveSubmissionWindowState } from "@/app/lib/timeline-config";

const ML_TRACK = {
  id: "11111111-1111-1111-1111-111111111111",
  slug: "ml",
  name: "ML — Machine Learning",
  description: "ML Track",
  requires_kaggle: true,
  is_active: true,
  sort_order: 1,
};

const SWE_TRACK = {
  id: "22222222-2222-2222-2222-222222222222",
  slug: "swe",
  name: "SWE — Software Engineering",
  description: "SWE Track",
  requires_kaggle: false,
  is_active: true,
  sort_order: 2,
};

const BASE_SUBMISSION = {
  projectTitle: "Dune Router",
  tagline: "Edge telemetry mesh",
  techStack: "Next.js, PyTorch, Supabase",
  description: "Built a distributed mesh router for offline telemetry syncing during blackouts.",
  githubUrl: "https://github.com/ieee-nirma/hackieee/tree/main/app",
  demoUrl: "https://youtu.be/dQw4w9WgXcQ",
  liveDemoUrl: "https://demo.hackieee.org",
};

describe("Portal Business Rules", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("flags team Incomplete until track is chosen", () => {
    const res = evaluateTeamChecklist({
      track: null,
      trackPreference: null,
      members: [{ registrationRowId: 1, fullName: "Priyansh", role: "leader" }],
    });
    expect(res.isComplete).toBe(false);
    expect(res.statusLabel).toBe("Incomplete");
    expect(res.missingItems).toContain("Choose a hackathon track for your team.");
  });

  it("flags team Incomplete when Team Leader lacks a Kaggle username on requires_kaggle track", () => {
    const res = evaluateTeamChecklist({
      track: ML_TRACK,
      members: [
        { registrationRowId: 1, fullName: "Priyansh Patel", role: "leader", kaggleUsername: "" },
        { registrationRowId: 2, fullName: "Ridham Shah", role: "member", kaggleUsername: "ridham_ml" },
      ],
    });
    expect(res.isComplete).toBe(false);
    expect(res.statusLabel).toBe("Incomplete");
    expect(res.leaderMissingKaggle).toBe(true);
    expect(res.missingItems[0]).toContain("Priyansh Patel");
  });

  it("marks team Complete once Team Leader has a Kaggle ID on ML track even if teammates leave theirs optional", () => {
    const res = evaluateTeamChecklist({
      track: ML_TRACK,
      members: [
        { registrationRowId: 1, fullName: "Priyansh Patel", role: "leader", kaggleUsername: "priyansh_ai" },
        { registrationRowId: 2, fullName: "Ridham Shah", role: "member", kaggleUsername: null },
        { registrationRowId: 3, fullName: "Meet Patel", role: "member", kaggleUsername: "" },
      ],
    });
    expect(res.isComplete).toBe(true);
    expect(res.statusLabel).toBe("Complete");
    expect(res.leaderMissingKaggle).toBe(false);
    expect(res.optionalMissingTeammates.map((m) => m.fullName)).toEqual([
      "Ridham Shah",
      "Meet Patel",
    ]);
    expect(res.missingItems).toHaveLength(0);
  });

  it("marks team Complete without Kaggle usernames on non-Kaggle tracks", () => {
    const res = evaluateTeamChecklist({
      track: SWE_TRACK,
      members: [
        { registrationRowId: 1, fullName: "Priyansh Patel", role: "leader", kaggleUsername: null },
      ],
    });
    expect(res.isComplete).toBe(true);
    expect(res.statusLabel).toBe("Complete");
  });

  it("requires leader to transfer leadership before leaving multi-member team", () => {
    expect(canLeaderLeaveTeam({ isLeader: true, memberCount: 2 }).allowed).toBe(false);
    expect(canLeaderLeaveTeam({ isLeader: true, memberCount: 1 }).allowed).toBe(true);
    expect(canLeaderLeaveTeam({ isLeader: false, memberCount: 3 }).allowed).toBe(true);
  });

  it("enforces max 4 members and max 3 pending join requests", () => {
    expect(canAcceptMoreMembers(3, 4)).toBe(true);
    expect(canAcceptMoreMembers(4, 4)).toBe(false);

    expect(
      canSubmitJoinRequest({
        hasTeam: false,
        pendingRequestCount: 3,
        maxPendingRequests: 3,
        teamMemberCount: 2,
        isTeamRecruiting: true,
        isLocked: false,
      }).allowed
    ).toBe(false);

    expect(
      canSubmitJoinRequest({
        hasTeam: false,
        pendingRequestCount: 1,
        maxPendingRequests: 3,
        teamMemberCount: 4,
        isTeamRecruiting: true,
        isLocked: false,
      }).allowed
    ).toBe(false);
  });

  it("enforces the 2 Jan 2027 23:59 IST lock deadline", () => {
    const lockAt = "2027-01-02T23:59:00+05:30";
    const before = new Date("2027-01-02T23:58:59+05:30").getTime();
    const atDeadline = new Date("2027-01-02T23:59:00+05:30").getTime();
    expect(isPortalDeadlinePassed(lockAt, before)).toBe(false);
    expect(isPortalDeadlinePassed(lockAt, atDeadline)).toBe(true);
  });

  it("validates join request length (5..300), Kaggle usernames, and safe team avatars", () => {
    expect(joinRequestSchema.safeParse({ message: "hi" }).success).toBe(false);
    expect(joinRequestSchema.safeParse({ message: "a".repeat(301) }).success).toBe(false);
    expect(joinRequestSchema.safeParse({ message: "I build ML models and APIs." }).success).toBe(true);

    expect(kaggleUsernameSchema.safeParse({ kaggleUsername: "valid_user-1" }).success).toBe(true);
    expect(kaggleUsernameSchema.safeParse({ kaggleUsername: "bad user!" }).success).toBe(false);

    expect(teamAvatarSchema.safeParse("sand-crest").success).toBe(true);
    expect(teamAvatarSchema.safeParse("data:image/svg+xml;base64,PHN2Zz4=").success).toBe(false);
    expect(teamAvatarSchema.safeParse("data:image/webp;base64,UklGRh4=").success).toBe(true);
  });

  it("validates participant profile updates cleanly and blocks unsafe URL schemes", () => {
    expect(
      updateParticipantProfileSchema.safeParse({
        fullName: "Priyansh Patel",
        university: "Nirma University",
        degree: "B.Tech",
        branch: "CSE",
        yearOfStudy: "3rd Year",
        city: "Ahmedabad",
        state: "Gujarat",
        githubUrl: "https://github.com/priyansh",
        linkedinUrl: "",
      }).success
    ).toBe(true);

    expect(
      updateParticipantProfileSchema.safeParse({
        fullName: "Priyansh Patel",
        university: "Nirma University",
        degree: "B.Tech",
        branch: "CSE",
        yearOfStudy: "3rd Year",
        githubUrl: "javascript:alert(1)",
      }).success
    ).toBe(false);
  });

  it("validates in-portal password change confirmation and length", () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "old-secret-password",
        newPassword: "new-secret-password",
        confirmPassword: "new-secret-password",
      }).success
    ).toBe(true);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "old-secret-password",
        newPassword: "short",
        confirmPassword: "short",
      }).success
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "old-secret-password",
        newPassword: "new-secret-password",
        confirmPassword: "different-password",
      }).success
    ).toBe(false);
  });

  it("accepts UUID or fallback trackId in createTeamSchema while rejecting malformed trackIds", () => {
    expect(
      createTeamSchema.safeParse({
        name: "Arrakis Builders",
        description: "Building an end-to-end ML pipeline for HackIEEE.",
        trackId: "fallback-ml",
      }).success
    ).toBe(true);

    expect(
      createTeamSchema.safeParse({
        name: "Arrakis Builders",
        description: "Building an end-to-end ML pipeline for HackIEEE.",
        trackId: "11111111-1111-4111-8111-111111111111",
      }).success
    ).toBe(true);

    expect(
      createTeamSchema.safeParse({
        name: "Arrakis Builders",
        description: "Building an end-to-end ML pipeline for HackIEEE.",
        trackId: "not-a-valid-track",
      }).success
    ).toBe(false);
  });

  it("does not mark undecided teams Incomplete when trackSelectionOpen is false", () => {
    const res = evaluateTeamChecklist({
      track: null,
      trackPreference: null,
      trackSelectionOpen: false,
      members: [{ registrationRowId: 1, fullName: "Priyansh", role: "leader" }],
    });
    expect(res.hasTrack).toBe(false);
    expect(res.requiresKaggle).toBe(false);
    expect(res.isComplete).toBe(true);
    expect(res.missingItems).toHaveLength(0);
  });

  it("resolves submission window flags manually and across the Jan 2-3 schedule", () => {
    expect(
      resolveSubmissionWindowState({
        manualOpen: false,
        manualLock: false,
        scheduleEnabled: false,
      }).open
    ).toBe(false);

    expect(
      resolveSubmissionWindowState({
        manualOpen: true,
        manualLock: false,
        scheduleEnabled: false,
      }).open
    ).toBe(true);

    const beforeJan2 = new Date("2027-01-01T23:59:00+05:30").getTime();
    const duringJan2 = new Date("2027-01-02T14:00:00+05:30").getTime();
    const duringJan3 = new Date("2027-01-03T20:00:00+05:30").getTime();
    const afterJan3 = new Date("2027-01-04T00:01:00+05:30").getTime();

    expect(
      resolveSubmissionWindowState({
        manualOpen: false,
        manualLock: false,
        scheduleEnabled: true,
        nowMs: beforeJan2,
      }).mode
    ).toBe("scheduled_upcoming");

    expect(
      resolveSubmissionWindowState({
        manualOpen: false,
        manualLock: false,
        scheduleEnabled: true,
        nowMs: duringJan2,
      }).open
    ).toBe(true);

    expect(
      resolveSubmissionWindowState({
        manualOpen: false,
        manualLock: false,
        scheduleEnabled: true,
        nowMs: duringJan3,
      }).open
    ).toBe(true);

    const postJan3 = resolveSubmissionWindowState({
      manualOpen: true,
      manualLock: false,
      scheduleEnabled: true,
      nowMs: afterJan3,
    });
    expect(postJan3.open).toBe(false);
    expect(postJan3.locked).toBe(true);

    const frozen = resolveSubmissionWindowState({
      manualOpen: true,
      manualLock: true,
      scheduleEnabled: false,
    });
    expect(frozen.open).toBe(false);
    expect(frozen.locked).toBe(true);
  });

  describe("projectSubmissionSchema & submissionPingSchema", () => {
    it.each([
      ["YouTube short link", "https://youtu.be/dQw4w9WgXcQ"],
      ["YouTube watch link", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"],
      ["Google Slides link", "https://docs.google.com/presentation/d/abc123/edit"],
      ["Hosted PPTX file", "https://cdn.hackieee.org/decks/dune-router.pptx"],
      ["Canva presentation", "https://www.canva.com/design/DAGxyz/view"],
      ["Loom / Vimeo public video", "https://vimeo.com/123456"],
    ])("accepts public demoUrl for %s", (_label, demoUrl) => {
      const parsed = projectSubmissionSchema.safeParse({
        ...BASE_SUBMISSION,
        demoUrl,
      });
      expect(parsed.success).toBe(true);
    });

    it.each([
      ["empty string", ""],
      ["localhost", "http://localhost:3000/deck.pptx"],
      ["127.0.0.1 loopback", "http://127.0.0.1:8080/slides"],
      ["10.x private IP", "http://10.0.0.5/demo"],
      ["192.168.x private IP", "http://192.168.1.25/demo"],
      ["169.254.x link-local metadata IP", "http://169.254.169.254/latest/meta-data"],
      [".local host", "https://intranet.local/slides"],
      ["0.0.0.0", "http://0.0.0.0:3000"],
      ["ftp scheme", "ftp://files.example.org/deck.pptx"],
      ["javascript scheme", "javascript:alert(1)"],
    ])("rejects unsafe or invalid demoUrl (%s)", (_label, demoUrl) => {
      const parsed = projectSubmissionSchema.safeParse({
        ...BASE_SUBMISSION,
        demoUrl,
      });
      expect(parsed.success).toBe(false);
    });

    it("rejects private liveDemoUrl in projectSubmissionSchema", () => {
      expect(
        projectSubmissionSchema.safeParse({
          ...BASE_SUBMISSION,
          liveDemoUrl: "http://127.0.0.1:3000",
        }).success
      ).toBe(false);
    });

    it("enforces conditional Kiro fields when usedKiro is true and allows omitting them when false", () => {
      expect(
        projectSubmissionSchema.safeParse({
          ...BASE_SUBMISSION,
          usedKiro: false,
          kiroUsageVideoUrl: "",
          kiroUsageWhere: "",
        }).success
      ).toBe(true);

      const cases: Array<{
        name: string;
        kiroUsageVideoUrl?: string;
        kiroUsageWhere?: string;
        expected: boolean;
      }> = [
        {
          name: "valid YouTube video and >= 10 char description",
          kiroUsageVideoUrl: "https://youtu.be/kiroDemo123",
          kiroUsageWhere: "Used Kiro spec mode to scaffold API routes and tests.",
          expected: true,
        },
        {
          name: "valid Loom video and exact 10-char description",
          kiroUsageVideoUrl: "https://www.loom.com/share/abcdef123456",
          kiroUsageWhere: "1234567890",
          expected: true,
        },
        {
          name: "missing kiroUsageVideoUrl",
          kiroUsageVideoUrl: "",
          kiroUsageWhere: "Used Kiro for backend API generation.",
          expected: false,
        },
        {
          name: "localhost kiroUsageVideoUrl",
          kiroUsageVideoUrl: "http://localhost:4000/kiro.mp4",
          kiroUsageWhere: "Used Kiro for backend API generation.",
          expected: false,
        },
        {
          name: "kiroUsageWhere shorter than 10 characters",
          kiroUsageVideoUrl: "https://youtu.be/kiroDemo123",
          kiroUsageWhere: "too short",
          expected: false,
        },
        {
          name: "whitespace-padded kiroUsageWhere under 10 trimmed characters",
          kiroUsageVideoUrl: "https://youtu.be/kiroDemo123",
          kiroUsageWhere: "   short   ",
          expected: false,
        },
      ];

      for (const tc of cases) {
        const res = projectSubmissionSchema.safeParse({
          ...BASE_SUBMISSION,
          usedKiro: true,
          kiroUsageVideoUrl: tc.kiroUsageVideoUrl,
          kiroUsageWhere: tc.kiroUsageWhere,
        });
        expect(res.success, tc.name).toBe(tc.expected);
      }
    });

    it("validates submissionPingSchema for demoUrl, liveDemoUrl, and kiroUsageVideoUrl", () => {
      expect(
        submissionPingSchema.safeParse({
          githubUrl: "https://github.com/ieee-nirma/hackieee",
          demoUrl: "https://docs.google.com/presentation/d/xyz/edit",
          liveDemoUrl: "https://app.hackieee.org",
          usedKiro: true,
          kiroUsageVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
        }).success
      ).toBe(true);

      expect(
        submissionPingSchema.safeParse({
          githubUrl: "https://github.com/ieee-nirma/hackieee",
          demoUrl: "http://127.0.0.1:8000/slides",
        }).success
      ).toBe(false);

      expect(
        submissionPingSchema.safeParse({
          githubUrl: "https://github.com/ieee-nirma/hackieee",
          demoUrl: "https://docs.google.com/presentation/d/xyz/edit",
          kiroUsageVideoUrl: "http://192.168.0.1/video.mp4",
        }).success
      ).toBe(false);
    });
  });

  describe("formatPostgrestIlikeValue", () => {
    it.each([
      ["normalizes case and trims whitespace", "  Alice.Bob+Hack@NirmaUni.AC.IN ", '"alice.bob+hack@nirmauni.ac.in"'],
      ["escapes LIKE wildcards % and _", "user_100%@Example.com", '"user\\_100\\%@example.com"'],
      ["escapes backslashes and double quotes", 'a\\b"c@example.com', '"a\\\\b\\"c@example.com"'],
      ["preserves plus addressing safely inside quotes", "team+lead+2027@example.org", '"team+lead+2027@example.org"'],
    ])("%s", (_label, input, expected) => {
      expect(formatPostgrestIlikeValue(input)).toBe(expected);
    });
  });

  describe("submission-ping SSRF, YouTube oEmbed, and HEAD/GET fallback", () => {
    it("blocks localhost and private IPs before issuing any fetch request", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      const demoLocal = await pingDemoUrl("http://localhost:3000/deck");
      const demoPrivate = await pingDemoUrl("http://192.168.1.50/slides.pdf");
      const kiroLocal = await pingKiroUsageVideoUrl("http://10.0.0.12/kiro.mp4");

      expect(demoLocal.ok).toBe(false);
      expect(demoLocal.status).toBeNull();
      expect(demoPrivate.ok).toBe(false);
      expect(demoPrivate.status).toBeNull();
      expect(kiroLocal.ok).toBe(false);
      expect(kiroLocal.status).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("uses YouTube oEmbed GET when demoUrl or kiroUsageVideoUrl is a YouTube link", async () => {
      const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const target = String(url);
        expect(target).toContain("https://www.youtube.com/oembed?");
        expect(init?.method).toBe("GET");
        return new Response(JSON.stringify({ title: "HackIEEE Demo" }), { status: 200 });
      });
      vi.stubGlobal("fetch", fetchMock);

      const demoRes = await pingDemoUrl("https://youtu.be/dQw4w9WgXcQ");
      const kiroRes = await pingKiroUsageVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ");

      expect(demoRes.ok).toBe(true);
      expect(demoRes.status).toBe(200);
      expect(demoRes.message).toContain("HackIEEE Demo");
      expect(kiroRes.ok).toBe(true);
      expect(kiroRes.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("uses HEAD for generic demo URLs and falls back to GET on HTTP 405", async () => {
      const calls: Array<{ url: string; method?: string }> = [];
      const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        calls.push({ url: String(url), method: init?.method });
        if (init?.method === "HEAD") {
          return new Response(null, { status: 405 });
        }
        return new Response("ok", { status: 200 });
      });
      vi.stubGlobal("fetch", fetchMock);

      const res = await pingDemoUrl("https://docs.google.com/presentation/d/abc123/edit");
      expect(res.ok).toBe(true);
      expect(res.status).toBe(200);
      expect(calls).toEqual([
        { url: "https://docs.google.com/presentation/d/abc123/edit", method: "HEAD" },
        { url: "https://docs.google.com/presentation/d/abc123/edit", method: "GET" },
      ]);
    });

    it("returns failure on 404 HEAD without falling back to GET", async () => {
      const fetchMock = vi.fn(async () => new Response(null, { status: 404 }));
      vi.stubGlobal("fetch", fetchMock);

      const res = await pingKiroUsageVideoUrl("https://cdn.example.org/missing-video.mp4");
      expect(res.ok).toBe(false);
      expect(res.status).toBe(404);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("aggregates github, demo, liveDemo, and kiroVideo in pingSubmissionLinks", async () => {
      const fetchMock = vi.fn(async (url: string | URL | Request) => {
        const target = String(url);
        if (target.startsWith("https://api.github.com/repos/")) {
          return new Response(JSON.stringify({ private: false, full_name: "ieee/hackieee" }), {
            status: 200,
          });
        }
        if (target.startsWith("https://www.youtube.com/oembed?")) {
          return new Response(JSON.stringify({ title: "Kiro Workflow" }), { status: 200 });
        }
        return new Response(null, { status: 200 });
      });
      vi.stubGlobal("fetch", fetchMock);

      const withoutOptionals = await pingSubmissionLinks({
        githubUrl: "https://github.com/ieee/hackieee",
        demoUrl: "https://docs.google.com/presentation/d/abc/edit",
      });
      expect(withoutOptionals.github?.ok).toBe(true);
      expect(withoutOptionals.demo?.ok).toBe(true);
      expect(withoutOptionals.liveDemo).toBeUndefined();
      expect(withoutOptionals.kiroVideo).toBeUndefined();

      const withAll = await pingSubmissionLinks({
        githubUrl: "https://github.com/ieee/hackieee",
        demoUrl: "https://docs.google.com/presentation/d/abc/edit",
        liveDemoUrl: "https://hackieee.vercel.app",
        kiroUsageVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
      });
      expect(withAll.github?.ok).toBe(true);
      expect(withAll.demo?.ok).toBe(true);
      expect(withAll.liveDemo?.ok).toBe(true);
      expect(withAll.kiroVideo?.ok).toBe(true);
      expect(withAll.kiroVideo?.status).toBe(200);
    });
  });

  describe("supabase/teams-schema.sql structural invariants", () => {
    const schemaSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/teams-schema.sql"),
      "utf8"
    );

    it("extends project_submissions with demo_url, Kiro columns, constraint, and nullable youtube_url", () => {
      expect(schemaSql).toMatch(/ALTER TABLE public\.project_submissions ALTER COLUMN youtube_url DROP NOT NULL;/i);
      expect(schemaSql).toMatch(/demo_url TEXT/i);
      expect(schemaSql).toMatch(/used_kiro BOOLEAN NOT NULL DEFAULT false/i);
      expect(schemaSql).toMatch(/kiro_usage_video_url TEXT/i);
      expect(schemaSql).toMatch(/kiro_usage_where TEXT/i);
      expect(schemaSql).toContain("chk_project_submissions_kiro_where_len");
      expect(schemaSql).toMatch(/SET demo_url = youtube_url/i);
    });

    it("defines project_submission_logs table, indexes, and RLS policies", () => {
      expect(schemaSql).toContain("CREATE TABLE IF NOT EXISTS public.project_submission_logs");
      expect(schemaSql).toContain("idx_project_submission_logs_team_created");
      expect(schemaSql).toContain("idx_project_submission_logs_submission");
      expect(schemaSql).toContain("ALTER TABLE public.project_submission_logs ENABLE ROW LEVEL SECURITY;");
      expect(schemaSql).toContain("Service role full access on project_submission_logs");
      expect(schemaSql).toContain("Users read own team project submission logs");
    });

    it("updates respond_team_invite to capture and return expired_team_ids", () => {
      expect(schemaSql).toContain("v_expired_team_ids");
      expect(schemaSql).toMatch(/RETURNING ti\.team_id/i);
      expect(schemaSql).toContain("'expired_team_ids'");
    });
  });
});
