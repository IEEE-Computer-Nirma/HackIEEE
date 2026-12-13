import { describe, expect, it } from "vitest";
import {
  canAcceptMoreMembers,
  canLeaderLeaveTeam,
  canSubmitJoinRequest,
  evaluateTeamChecklist,
  isPortalDeadlinePassed,
} from "@/src/services/portal-rules";
import {
  changePasswordSchema,
  joinRequestSchema,
  kaggleUsernameSchema,
  teamAvatarSchema,
  updateParticipantProfileSchema,
} from "@/app/lib/team-schema";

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

  it("flags team Incomplete and names every member missing a Kaggle username on requires_kaggle track", () => {
    const res = evaluateTeamChecklist({
      track: ML_TRACK,
      members: [
        { registrationRowId: 1, fullName: "Priyansh Patel", role: "leader", kaggleUsername: "priyansh_ai" },
        { registrationRowId: 2, fullName: "Ridham Shah", role: "member", kaggleUsername: null },
        { registrationRowId: 3, fullName: "Meet Patel", role: "member", kaggleUsername: "" },
      ],
    });
    expect(res.isComplete).toBe(false);
    expect(res.statusLabel).toBe("Incomplete");
    expect(res.missingKaggleMembers.map((m) => m.fullName)).toEqual([
      "Ridham Shah",
      "Meet Patel",
    ]);
    expect(res.missingItems[0]).toContain("Ridham Shah, Meet Patel");
  });

  it("marks team Complete once all members have Kaggle usernames on ML track", () => {
    const res = evaluateTeamChecklist({
      track: ML_TRACK,
      members: [
        { registrationRowId: 1, fullName: "Priyansh Patel", role: "leader", kaggleUsername: "priyansh_ai" },
        { registrationRowId: 2, fullName: "Ridham Shah", role: "member", kaggleUsername: "ridham-ml" },
      ],
    });
    expect(res.isComplete).toBe(true);
    expect(res.statusLabel).toBe("Complete");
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
});
