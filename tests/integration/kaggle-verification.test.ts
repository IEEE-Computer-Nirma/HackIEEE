import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

type Row = Record<string, unknown>;

const state = vi.hoisted(() => ({
  regId: 101,
  locked: false,
  links: new Map<number, Record<string, unknown>>(),
  savedHandle: null as string | null,
  bio: "",
  profile: "found" as "found" | "missing" | "unavailable",
  tableMissing: false,
  rpcCalls: [] as Row[],
}));

vi.mock("@/app/flags", () => ({
  isLoginOpen: async () => true,
  isTeamLockActive: async () => state.locked,
}));
vi.mock("@/app/lib/portal-auth", () => ({
  requireVerifiedParticipant: async () => ({ ok: true, registration: { id: state.regId } }),
}));
vi.mock("@/app/lib/redis", () => ({
  checkRateLimit: async () => ({ allowed: true, remaining: 1, retryAfterSeconds: 1 }),
}));
vi.mock("@/app/lib/db-cache", () => ({
  getCachedParticipantMembership: async () => ({ team_id: "team-1" }),
  invalidateTeamBundleCache: async () => {},
}));
vi.mock("@/app/lib/kaggle-standings", () => ({ invalidateMlRosterCache: async () => {} }));
vi.mock("@/app/lib/kaggle", () => ({
  fetchKaggleProfile: async () =>
    state.profile === "found" ? { status: "found", bio: state.bio } : { status: state.profile },
  kaggleAccountError: async (name: string) =>
    state.profile === "missing" ? `There is no Kaggle account called "${name}".` : null,
}));
vi.mock("@/src/dao/portal-dao", () => ({
  callPortalRpc: async (_fn: string, args: Row) => {
    state.rpcCalls.push(args);
    return { data: { success: true }, error: null };
  },
}));

/** Just enough of Supabase for kaggle_links, including its unique index. */
vi.mock("@/app/lib/supabase/server", () => {
  const missing = { data: null, error: { code: "PGRST205", message: "no table" } };
  const key = (row: Row) => (row.kaggle_username as string | null | undefined)?.toLowerCase() ?? null;
  const query = (table: string) => {
    const filters: [string, unknown][] = [];
    let patch: Row | null = null;
    const found = () =>
      [...state.links.values()].filter((row) =>
        filters.every(([column, value]) =>
          column === "kaggle_username_key" ? key(row) === value : row[column] === value
        )
      );
    const builder = {
      select: () => (patch ? Promise.resolve(run()) : builder),
      eq: (column: string, value: unknown) => {
        filters.push([column, value]);
        return builder;
      },
      update: (values: Row) => {
        patch = values;
        return builder;
      },
      upsert: async (row: Row) => {
        const id = row.registration_row_id as number;
        state.links.set(id, { kaggle_username: null, verified_at: null, ...state.links.get(id), ...row });
        return { error: null };
      },
      maybeSingle: async () => {
        if (table === "team_members") return { data: { kaggle_username: state.savedHandle }, error: null };
        if (state.tableMissing) return missing;
        return { data: found()[0] ?? null, error: null };
      },
    };
    const run = () => {
      const rows = found();
      for (const row of rows) {
        const next = { ...row, ...patch };
        const clash = [...state.links.values()].some((other) => other !== row && key(other) && key(other) === key(next));
        if (clash) return { data: null, error: { code: "23505", message: "duplicate" } };
        state.links.set(row.registration_row_id as number, next);
      }
      return { data: rows, error: null };
    };
    return builder;
  };
  return { getSupabaseAdminClient: () => ({ from: query }) };
});

import { GET, PATCH, POST } from "@/app/api/portal/kaggle/route";

const url = "http://localhost:3000/api/portal/kaggle";
const start = (kaggleUsername: string) =>
  POST(new NextRequest(url, { method: "POST", body: JSON.stringify({ kaggleUsername }) }));
const check = () => PATCH(new NextRequest(url, { method: "PATCH" }));

beforeEach(() => {
  Object.assign(state, {
    regId: 101, locked: false, links: new Map(), savedHandle: null, bio: "",
    profile: "found", tableMissing: false, rpcCalls: [],
  });
});

describe("Kaggle ID verification", () => {
  it("verifies only after the code shows up in the bio", async () => {
    const started = await (await start("Asha_K")).json();
    expect(started).toMatchObject({ verifiedUsername: null, pendingUsername: "Asha_K" });
    expect(started.code).toMatch(/^HACKIEEE-[A-Z2-9]{8}$/);

    expect((await check()).status).toBe(422);
    expect(state.links.get(101)?.verified_at).toBeNull();

    state.bio = `${started.code} I like trees`;
    const verified = await (await check()).json();
    expect(verified).toMatchObject({ verifiedUsername: "Asha_K", code: null });
    expect(state.rpcCalls).toEqual([
      { p_team_id: "team-1", p_actor_reg_id: 101, p_kaggle_username: "Asha_K" },
    ]);
  });

  it("rejects accounts that do not exist, and bad names", async () => {
    state.profile = "missing";
    expect((await start("nobody-here")).status).toBe(400);
    expect((await start("not a name!")).status).toBe(400);
    expect((await start("")).status).toBe(400);
    expect(state.links.size).toBe(0);
  });

  it("refuses an expired code and keeps the code when Kaggle is down", async () => {
    const { code } = await (await start("asha")).json();
    state.profile = "unavailable";
    expect((await check()).status).toBe(502);
    expect(state.links.get(101)?.verification_code).toBe(code);

    state.profile = "found";
    state.bio = code;
    state.links.set(101, { ...state.links.get(101), code_expires_at: "2020-01-01T00:00:00Z" });
    expect((await check()).status).toBe(400);
    expect(state.links.get(101)?.verified_at).toBeNull();
  });

  it("lets only one participant hold a Kaggle account, ignoring case and races", async () => {
    const mine = await (await start("asha")).json();
    state.regId = 202;
    const theirs = await (await start("ASHA")).json();
    state.bio = `${mine.code} ${theirs.code}`;
    state.regId = 101;
    expect((await check()).status).toBe(200);
    state.regId = 202;
    expect((await check()).status).toBe(409);
    expect((await start("Asha")).status).toBe(409);
  });

  it("keeps the verified ID while a different one is still being proven", async () => {
    const first = await (await start("asha")).json();
    state.bio = first.code;
    await check();
    state.bio = "";
    expect(await (await start("asha-new")).json()).toMatchObject({
      verifiedUsername: "asha",
      pendingUsername: "asha-new",
    });
    expect((await check()).status).toBe(422);
    expect(state.links.get(101)?.kaggle_username).toBe("asha");
  });

  it("allows only the saved ID once rosters are locked", async () => {
    state.locked = true;
    state.savedHandle = "asha";
    expect((await start("someone-else")).status).toBe(403);
    expect((await start("Asha")).status).toBe(200);
  });

  it("stays usable before the database script has been run", async () => {
    state.tableMissing = true;
    expect(await (await GET(new NextRequest(url))).json()).toMatchObject({ success: true, available: false });
    expect((await start("asha")).status).toBe(503);
  });
});
