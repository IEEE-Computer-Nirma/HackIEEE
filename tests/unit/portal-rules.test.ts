import { describe, expect, it } from "vitest";
import {
  canAcceptMoreMembers,
  canLeaderLeaveTeam,
  canSubmitJoinRequest,
  evaluateTeamChecklist,
} from "@/src/services/portal-rules";
import {
  changePasswordSchema,
  createTeamSchema,
  joinRequestSchema,
  kaggleUsernameSchema,
  projectSubmissionSchema,
  teamAvatarSchema,
  updateParticipantProfileSchema,
} from "@/app/lib/team-schema";
import { resolveSubmissionWindowState } from "@/app/lib/timeline-config";
import { getSubmissionSaveVersion } from "@/app/lib/submission-version";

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

describe("Portal Business Rules", () => {
  it("rejects stale submission versions and produces a monotonic update timestamp", () => {
    const current = "2026-12-17T10:00:00.000Z";
    expect(getSubmissionSaveVersion(current, "2026-12-17T09:59:00.000Z", 1000).conflict).toBe(true);

    const matched = getSubmissionSaveVersion(current, current, Date.parse(current));
    expect(matched.conflict).toBe(false);
    expect(matched.updatedAt).toBe("2026-12-17T10:00:00.001Z");

    const firstSave = getSubmissionSaveVersion(null, null, Date.parse(current));
    expect(firstSave.conflict).toBe(false);
    expect(firstSave.updatedAt).toBe(current);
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

  it("asks the leader to verify a saved Kaggle ID, but only when verification is available", () => {
    const evaluate = (kaggleVerified: boolean | null) =>
      evaluateTeamChecklist({
        track: ML_TRACK,
        members: [
          { registrationRowId: 1, fullName: "Priyansh Patel", role: "leader", kaggleUsername: "priyansh_ai", kaggleVerified },
        ],
      });
    expect(evaluate(false)).toMatchObject({ leaderKaggleUnverified: true, isComplete: false });
    expect(evaluate(true)).toMatchObject({ leaderKaggleUnverified: false, isComplete: true });
    expect(evaluate(null)).toMatchObject({ leaderKaggleUnverified: false, isComplete: true });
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
        countryCode: "+1",
        phoneNumber: "415 555 0100",
        city: "Ahmedabad",
        state: "Gujarat",
        country: "India",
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
        countryCode: "+91",
        phoneNumber: "98765 43210",
        country: "India",
        githubUrl: "javascript:alert(1)",
      }).success
    ).toBe(false);
  });

  it("rejects profile updates with an unknown country or calling code", () => {
    const base = {
      fullName: "Priyansh Patel",
      university: "Nirma University",
      degree: "B.Tech",
      branch: "CSE",
      yearOfStudy: "3rd Year",
      countryCode: "+91",
      phoneNumber: "98765 43210",
      country: "India",
    };
    expect(updateParticipantProfileSchema.safeParse({ ...base, country: "Gujarat" }).success).toBe(
      false
    );
    expect(updateParticipantProfileSchema.safeParse({ ...base, countryCode: "+999" }).success).toBe(
      false
    );
    expect(updateParticipantProfileSchema.safeParse({ ...base, phoneNumber: "" }).success).toBe(
      false
    );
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

  it("validates project submissions for public GitHub repo/folder and YouTube URLs", () => {
    expect(
      projectSubmissionSchema.safeParse({
        projectTitle: "Dune Router",
        tagline: "Edge telemetry mesh",
        techStack: "Next.js, PyTorch, Supabase",
        description: "Built a distributed mesh router for offline telemetry syncing during blackouts.",
        githubUrl: "https://github.com/ieee-nirma/hackieee/tree/main/app",
        youtubeUrl: "https://youtu.be/dQw4w9WgXcQ",
        liveDemoUrl: "https://demo.hackieee.org",
      }).success
    ).toBe(true);

    expect(
      projectSubmissionSchema.safeParse({
        projectTitle: "Bad URL Test",
        techStack: "Next.js",
        description: "Testing invalid private deployment URL blocking for SSRF safety.",
        githubUrl: "https://github.com/ieee-nirma/hackieee",
        youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        liveDemoUrl: "http://127.0.0.1:3000",
      }).success
    ).toBe(false);

    expect(
      projectSubmissionSchema.safeParse({
        projectTitle: "Bad Video Test",
        techStack: "Next.js",
        description: "Testing invalid video host rejection outside YouTube links.",
        githubUrl: "https://github.com/ieee-nirma/hackieee",
        youtubeUrl: "https://vimeo.com/123456",
      }).success
    ).toBe(false);
  });
});
