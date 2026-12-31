import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const state = vi.hoisted(() => ({
  loginOpen: true,
  authStatus: 200 as 200 | 401 | 403,
  registrationId: 101,
  resultsPublishedAt: null as string | null,
  teamId: "team-1" as string | null,
  trackId: "track-1" as string | null,
  trackSlug: "swe" as string | null,
  placement: null as "winner" | "runner_up" | null,
  reads: [] as Array<{ table: string; filters: Record<string, unknown> }>,
  signedUrlCalls: [] as Array<{ bucket: string; path: string; expiresIn: number; options: unknown }>,
  supabaseAvailable: true,
}));

vi.mock("@/app/flags", () => ({ isLoginOpen: async () => state.loginOpen }));
vi.mock("@/app/lib/portal-auth", () => ({
  requireVerifiedParticipant: async () =>
    state.authStatus === 200
      ? { ok: true, registration: { id: state.registrationId } }
      : {
          ok: false,
          status: state.authStatus,
          code: state.authStatus === 401 ? "UNAUTHENTICATED" : "NOT_REGISTERED",
          error: state.authStatus === 401 ? "Authentication required." : "No registration found.",
        },
}));

vi.mock("@/app/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => {
    if (!state.supabaseAvailable) return null;

    return {
      from(table: string) {
        const filters: Record<string, unknown> = {};
        const query = {
          select: () => query,
          eq: (column: string, value: unknown) => {
            filters[column] = value;
            return query;
          },
          maybeSingle: async () => {
            state.reads.push({ table, filters: { ...filters } });
            if (table === "portal_config") {
              return { data: { results_published_at: state.resultsPublishedAt }, error: null };
            }
            if (table === "team_members") {
              return {
                data: filters.registration_row_id === state.registrationId && state.teamId
                  ? { team_id: state.teamId }
                  : null,
                error: null,
              };
            }
            if (table === "teams") {
              return {
                data: filters.id === state.teamId ? { track_id: state.trackId } : null,
                error: null,
              };
            }
            if (table === "tracks") {
              return {
                data: filters.id === state.trackId ? { slug: state.trackSlug } : null,
                error: null,
              };
            }
            if (table === "team_awards") {
              return {
                data:
                  filters.team_id === state.teamId && filters.track_id === state.trackId && state.placement
                    ? { placement: state.placement }
                    : null,
                error: null,
              };
            }
            return { data: null, error: null };
          },
        };
        return query;
      },
      storage: {
        from(bucket: string) {
          return {
            createSignedUrl: async (path: string, expiresIn: number, options: unknown) => {
              state.signedUrlCalls.push({ bucket, path, expiresIn, options });
              return { data: { signedUrl: `https://storage.test/${path}?token=short-lived` }, error: null };
            },
          };
        },
      },
    };
  },
}));

import { GET } from "@/app/api/portal/badges/route";

function request(search = "") {
  return GET(new NextRequest(`http://localhost:3000/api/portal/badges${search}`));
}

beforeEach(() => {
  Object.assign(state, {
    loginOpen: true,
    authStatus: 200,
    registrationId: 101,
    resultsPublishedAt: null,
    teamId: "team-1",
    trackId: "track-1",
    trackSlug: "swe",
    placement: null,
    reads: [],
    signedUrlCalls: [],
    supabaseAvailable: true,
  });
});

describe("portal badge downloads", () => {
  it("requires portal login and verified participant authentication", async () => {
    state.loginOpen = false;
    expect((await request()).status).toBe(404);

    state.loginOpen = true;
    state.authStatus = 401;
    expect((await request()).status).toBe(401);

    state.authStatus = 403;
    expect((await request()).status).toBe(403);
  });

  it("uses the participant's current membership and track for both participation badge mappings", async () => {
    for (const [slug, file] of [
      ["swe", "participant_dev.png"],
      ["ml", "participant_ml.png"],
    ] as const) {
      state.trackSlug = slug;
      const response = await request("?download=participant");
      expect(response.status).toBe(200);
      expect(state.signedUrlCalls.at(-1)).toEqual({
        bucket: "participant-badges",
        path: file,
        expiresIn: 60,
        options: { download: file },
      });
    }

    expect(state.reads.some((read) => read.table === "team_members" && read.filters.registration_row_id === 101)).toBe(true);
  });

  it("maps winner and runner-up badges to the exact track files after publication", async () => {
    state.resultsPublishedAt = "2027-01-04T10:00:00Z";

    for (const [slug, kind, file] of [
      ["swe", "winner", "winner_dev.png"],
      ["swe", "runner_up", "runnerup_dev.png"],
      ["ml", "winner", "winner_ml.png"],
      ["ml", "runner_up", "runnerup_ml.png"],
    ] as const) {
      state.trackSlug = slug;
      state.placement = kind;
      const response = await request(`?download=${kind}`);
      expect(response.status).toBe(200);
      expect(state.signedUrlCalls.at(-1)?.path).toBe(file);
      expect(state.signedUrlCalls.at(-1)?.expiresIn).toBe(60);
      expect(state.signedUrlCalls.at(-1)?.options).toEqual({ download: file });
    }
  });

  it("allows another verified member of the awarded team to get the same team badge", async () => {
    state.registrationId = 202;
    state.resultsPublishedAt = "2027-01-04T10:00:00Z";
    state.placement = "winner";

    const response = await request("?download=winner");
    expect(response.status).toBe(200);
    expect(state.reads.some((read) => read.table === "team_members" && read.filters.registration_row_id === 202)).toBe(true);
    expect(state.signedUrlCalls.at(-1)?.path).toBe("winner_dev.png");
  });

  it("does not sign award badges before results publication", async () => {
    state.placement = "winner";
    expect((await request("?download=winner")).status).toBe(404);
    expect(state.signedUrlCalls).toHaveLength(0);
  });

  it("denies wrong awards, missing teams, unsupported tracks, and spoofed identifiers", async () => {
    state.resultsPublishedAt = "2027-01-04T10:00:00Z";
    state.placement = "runner_up";
    expect((await request("?download=winner&team_id=team-1&track=ml&placement=winner")).status).toBe(404);

    state.placement = null;
    expect((await request("?download=runner_up")).status).toBe(404);

    state.teamId = null;
    expect((await request("?download=participant")).status).toBe(404);

    state.teamId = "team-1";
    state.trackSlug = "unknown";
    expect((await request("?download=participant")).status).toBe(404);

    state.trackSlug = "swe";
    expect((await request("?download=organizer")).status).toBe(404);

    expect(state.signedUrlCalls).toHaveLength(0);
  });

  it("reads the publication timestamp directly for each request and returns only authorized manifest entries", async () => {
    state.resultsPublishedAt = null;
    state.placement = "winner";
    const beforePublish = await (await request()).json();
    expect(beforePublish).toMatchObject({ resultsPublished: false, badges: [{ kind: "participant" }] });
    expect(beforePublish.badges[0]).not.toHaveProperty("previewUrl");
    expect(state.signedUrlCalls).toHaveLength(0);
    expect(state.reads.filter((read) => read.table === "portal_config")).toHaveLength(1);

    state.resultsPublishedAt = "2027-01-04T10:00:00Z";
    const afterPublish = await (await request()).json();
    expect(afterPublish).toMatchObject({
      resultsPublished: true,
      badges: [{ kind: "participant" }, { kind: "winner" }],
    });
    expect(state.signedUrlCalls).toHaveLength(0);
    expect(state.reads.filter((read) => read.table === "portal_config")).toHaveLength(2);
  });

  it("fails closed when the server Supabase client is unavailable", async () => {
    state.supabaseAvailable = false;
    expect((await request()).status).toBe(500);
    expect(state.signedUrlCalls).toHaveLength(0);
  });
});
