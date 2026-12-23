import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { RosterTeam } from "@/app/lib/kaggle-leaderboard";

const state = vi.hoisted(() => ({
  signedIn: true,
  teamId: null as string | null,
  roster: [] as unknown[],
  kaggleReads: 0,
}));

vi.mock("@/app/flags", () => ({ isLoginOpen: async () => true }));
vi.mock("@/app/lib/portal-auth", () => ({
  requireVerifiedParticipant: async () =>
    state.signedIn
      ? { ok: true, registration: { id: 101 } }
      : { ok: false, error: "Authentication required.", status: 401 },
}));
vi.mock("@/app/lib/db-cache", () => ({
  getCachedParticipantMembership: async () => (state.teamId ? { team_id: state.teamId } : null),
}));
vi.mock("@/app/lib/kaggle-standings", () => ({
  getCachedMlRoster: async () => state.roster,
  getCachedKaggleSnapshot: async () => {
    state.kaggleReads += 1;
    return {
      syncedAt: "2026-12-22T10:00:00Z",
      rows: [
        { rank: 1, score: 0.95, entries: 3, lastEntryAt: null, usernames: ["outsider"] },
        { rank: 2, score: 0.9, entries: 2, lastEntryAt: null, usernames: ["asha"] },
      ],
    };
  },
}));

import { GET } from "@/app/api/portal/leaderboard/route";

const read = () => GET(new NextRequest("http://localhost:3000/api/portal/leaderboard"));
const mlTeam: RosterTeam = {
  id: "ml-team",
  name: "Dune Riders",
  university: "Nirma University",
  members: [{ isLeader: true, country: "India", state: "gujrat", city: "ahemdabad", verifiedKaggle: "asha" }],
};

beforeEach(() => Object.assign(state, { signedIn: true, teamId: null, roster: [mlTeam], kaggleReads: 0 }));

describe("Leaderboard access", () => {
  it("is closed to people without a team and to teams that are not on the ML track", async () => {
    for (const teamId of [null, "swe-team"]) {
      state.teamId = teamId;
      const res = await read();
      expect(res.status).toBe(403);
      expect(await res.json()).not.toHaveProperty("entries");
    }
    expect(state.kaggleReads).toBe(0);
  });

  it("closes again when the team leaves the ML track", async () => {
    state.teamId = "ml-team";
    expect((await read()).status).toBe(200);
    state.roster = [];
    expect((await read()).status).toBe(403);
  });

  it("shows ML teams the standings without outsiders, with a tidy city", async () => {
    state.teamId = "ml-team";
    const body = await (await read()).json();
    expect(body.viewer).toEqual({ kind: "ranked", rank: 1, teamId: "ml-team" });
    expect(body.entries).toHaveLength(1);
    expect(body.entries[0]).toMatchObject({ rank: 1, city: "Ahmedabad", state: "Gujarat", country: "India", continent: "Asia" });
  });

  it("needs a signed-in participant", async () => {
    state.signedIn = false;
    expect((await read()).status).toBe(401);
  });
});
