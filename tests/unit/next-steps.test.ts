import { describe, expect, it } from "vitest";
import { buildNextSteps, teamSizeWord } from "@/app/components/portal/next-steps";
import type { ActiveTeamDetails, PortalMePayload } from "@/app/components/portal/types";
import type { DiscordLinkState } from "@/app/components/portal/useDiscordLink";

function team(size: number, isOpen: boolean, over: Partial<ActiveTeamDetails> = {}) {
  return {
    id: "t",
    name: "Dune Riders",
    team_code: "TM-1",
    leader_name: "Isha",
    member_count: size,
    max_members: 4,
    is_recruiting: isOpen,
    myRole: "leader",
    members: [],
    incomingJoinRequests: [],
    track_preference: "SWE",
    dev_theme: "fintech",
    ...over,
  } as unknown as ActiveTeamDetails;
}

function steps(current: ActiveTeamDetails | null, { linked = true, known = true, closed = false } = {}) {
  const data = {
    participant: { id: 1 },
    team: current,
    timeline: { teamFormationLocked: closed },
  } as unknown as PortalMePayload;
  const state = known ? ({ linked } as DiscordLinkState) : null;
  return buildNextSteps(data, { isLinked: known && linked, loading: false, state });
}
const lockStep = (current: ActiveTeamDetails, options = {}) => steps(current, options).find((s) => s.key === "lock")!;
const reminders = (list: ReturnType<typeof steps>) => list.filter((s) => s.remind).map((s) => s.key);

describe("portal reminders", () => {
  it("tells people without a team that they need one", () => {
    const [step] = steps(null);
    expect(step).toMatchObject({ key: "team", status: "todo", remind: true });
    expect(step.detail).toContain("disqualified");
    expect(step.actions?.map((a) => a.href)).toEqual(["/portal/create", "/portal/join"]);
  });

  it.each([
    [1, "You are solo", "up to 3 more teammates"],
    [2, "You are a duo", "up to 2 more teammates"],
    [3, "You are a trio", "up to 1 more teammate?"],
  ])("asks the leader of an open team of %i to lock it", (size, title, seats) => {
    const step = lockStep(team(size, true));
    expect(step).toMatchObject({ status: "todo", remind: true, visibility: "lock" });
    expect(step.title).toContain(title);
    expect(step.detail).toContain(seats);
  });

  it("tells teammates to remind their leader, without a button", () => {
    const step = lockStep(team(2, true, { myRole: "member" }));
    expect(step).toMatchObject({ status: "waiting", remind: true });
    expect(step.visibility).toBeUndefined();
    expect(step.detail).toContain("Isha");
  });

  it("never tells participants about judges, which is internal", () => {
    const all = [null, ...[1, 2, 3, 4].flatMap((n) => [true, false].flatMap((open) =>
      (["leader", "member"] as const).map((myRole) => team(n, open, { myRole }))))];
    expect(JSON.stringify(all.map((t) => steps(t)))).not.toMatch(/judg/i);
  });

  it("mentions people who are waiting to join before locking", () => {
    const step = lockStep(team(2, true, { incomingJoinRequests: [{}, {}] as never }));
    expect(step.detail).toMatch(/^2 people are waiting/);
    expect(step.actions?.[0].href).toBe("/portal/leader");
  });

  it("is quiet once the team is private or full, and lets only the leader open it again", () => {
    expect(lockStep(team(2, false))).toMatchObject({ status: "done", remind: false, visibility: "open" });
    expect(lockStep(team(2, false, { myRole: "member" })).visibility).toBeUndefined();
    expect(lockStep(team(4, false))).toMatchObject({ status: "done", remind: false });
    expect(lockStep(team(4, false)).visibility).toBeUndefined();
    expect(reminders(steps(team(2, false)))).toEqual([]);
  });

  it("stops team reminders when organizers close changes, but not Discord", () => {
    const list = steps(team(1, true, { track_preference: null, dev_theme: null }), { closed: true, linked: false });
    expect(reminders(list)).toEqual(["discord"]);
    expect(list.every((s) => !s.visibility)).toBe(true);
  });

  it("reminds about Discord only when it is known to be missing", () => {
    expect(reminders(steps(team(2, false), { linked: false }))).toEqual(["discord"]);
    expect(reminders(steps(team(2, false), { known: false }))).toEqual([]);
  });

  it("reminds about a missing track or theme", () => {
    expect(reminders(steps(team(2, false, { track_preference: null, dev_theme: null })))).toEqual(["track"]);
    expect(reminders(steps(team(2, false, { dev_theme: null })))).toEqual(["track"]);
  });

  it("names team sizes", () => {
    expect([1, 2, 3, 4].map((n) => teamSizeWord(team(n, true)))).toEqual(["Solo", "Duo", "Trio", "Full team"]);
  });
});
