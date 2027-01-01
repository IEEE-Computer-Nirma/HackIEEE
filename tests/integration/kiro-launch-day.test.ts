import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Launch day against a fake database and a fake Redis, through the real route, the real
 * status code and the real cache helper. No real Kiro link is ever touched here.
 */
const fake = vi.hoisted(() => ({
  links: [] as Array<{ link: string; claimed_by: number | null; claimed_at: string | null }>,
  opensAt: "2027-01-01T18:30:00+00:00" as string | null,
  redis: new Map<string, { value: string; until: number }>(),
  counts: { own: 0, shared: 0, claims: 0 },
  failCounts: false,
  redisDown: false,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/app/flags", () => ({ isLoginOpen: async () => true }));
vi.mock("@/app/lib/portal-auth", () => ({
  requireVerifiedParticipant: async (req: NextRequest) => ({
    ok: true,
    registration: { id: Number(req.headers.get("x-person")) },
  }),
}));
vi.mock("@/app/lib/redis", () => ({ checkRateLimit: async () => ({ allowed: true }) }));
vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(key: string) {
      if (fake.redisDown) throw new Error("redis down");
      const hit = fake.redis.get(key);
      return hit && hit.until > Date.now() ? JSON.parse(hit.value) : null;
    }
    async set(key: string, value: unknown, options: { ex: number }) {
      if (fake.redisDown) throw new Error("redis down");
      fake.redis.set(key, { value: JSON.stringify(value), until: Date.now() + options.ex * 1000 });
    }
  },
}));
// Outside Next.js there is no data cache, so its fallback just runs the query.
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn, revalidateTag: () => {} }));

/** What claim_kiro_link() promises: one link per person, no link twice, the same answer when repeated. */
vi.mock("@/src/dao/portal-dao", () => ({
  callPortalRpc: async (_name: string, args: { p_reg_id: number }) => {
    fake.counts.claims += 1;
    const answer = (row: (typeof fake.links)[number]) => ({
      data: { success: true, link: row.link, claimed_at: row.claimed_at },
      error: null,
    });
    const own = fake.links.find((l) => l.claimed_by === args.p_reg_id);
    if (own) return answer(own);
    if (!fake.opensAt || Date.parse(fake.opensAt) > Date.now()) {
      return { data: { success: false, error: "Claiming is not open right now." }, error: null };
    }
    const free = fake.links.find((l) => !l.claimed_at);
    if (!free) return { data: { success: false, error: "All links have been claimed." }, error: null };
    free.claimed_by = args.p_reg_id;
    free.claimed_at = new Date().toISOString();
    return answer(free);
  },
}));

vi.mock("@/app/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => ({
    from: (table: string) => ({
      select: (columns: string) => {
        if (table === "portal_config") {
          return { eq: () => ({ maybeSingle: async () => ({ data: { kiro_opens_at: fake.opensAt }, error: null }) }) };
        }
        if (columns.includes("link")) {
          return {
            eq: (_column: string, id: number) => ({
              maybeSingle: async () => {
                fake.counts.own += 1;
                return { data: fake.links.find((l) => l.claimed_by === id) ?? null, error: null };
              },
            }),
          };
        }
        const count = async (rows: () => number) => {
          fake.counts.shared += 1;
          return fake.failCounts ? { count: null, error: null } : { count: rows(), error: null };
        };
        // Like the real client, a query runs only when it is awaited.
        return {
          eq: () => count(() => fake.links.filter((l) => !l.claimed_at).length),
          then: (resolve: (value: unknown) => void) => count(() => fake.links.length).then(resolve),
        };
      },
    }),
  }),
}));

type Route = typeof import("@/app/api/portal/kiro/route");
let route: Route;
const request = (person: number, method: string) =>
  new NextRequest("http://localhost/api/portal/kiro", { method, headers: { "x-person": String(person) } });
const status = async (person: number) => (await route.GET(request(person, "GET"))).json();
async function claim(person: number) {
  const res = await route.POST(request(person, "POST"));
  return { status: res.status, ...(await res.json()) };
}
const people = (from: number, amount: number) => Array.from({ length: amount }, (_, i) => from + i);
const later = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

beforeEach(async () => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-02T00:00:00+05:30"));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.links = people(1, 300).map((n) => ({ link: `https://example.test/${n}`, claimed_by: null, claimed_at: null }));
  Object.assign(fake, { opensAt: "2027-01-01T18:30:00+00:00", failCounts: false, redisDown: false });
  fake.redis.clear();
  fake.counts = { own: 0, shared: 0, claims: 0 };
  vi.resetModules(); // a fresh server with an empty memory cache
  route = await import("@/app/api/portal/kiro/route");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Kiro launch day", () => {
  it("counts the links once however many people open the portal together", async () => {
    const answers = await Promise.all(people(1, 300).map(status));
    expect(answers.every((a) => a.open && a.remaining === 300 && a.link === null)).toBe(true);
    expect(fake.counts).toEqual({ own: 300, shared: 2, claims: 0 });
  });

  it("gives 300 of 350 people one different link each, and tells the rest they are gone", async () => {
    const results = await Promise.all(people(1, 350).map(claim));
    const links = results.filter((r) => r.status === 200).map((r) => r.link);
    expect(new Set(links).size).toBe(300);
    expect(links).toHaveLength(300);
    expect(results.filter((r) => r.status === 409 && r.error === "All links have been claimed.")).toHaveLength(50);
  });

  it("gives the same link for a double click and for a later retry", async () => {
    const [first, second] = await Promise.all([claim(1), claim(1)]);
    later(60);
    expect([second.link, (await claim(1)).link]).toEqual([first.link, first.link]);
    expect(fake.links.filter((l) => l.claimed_by === 1)).toHaveLength(1);
  });

  it("refuses without the claim queue once sold out, but people who claimed still get their link", async () => {
    await Promise.all(people(1, 300).map(claim));
    later(31); // past the memory copy and the Redis copy
    fake.counts.claims = 0;
    expect(await claim(999)).toMatchObject({ status: 409, error: "All links have been claimed." });
    expect(fake.counts.claims).toBe(0);
    expect((await claim(5)).link).toBe(fake.links.find((l) => l.claimed_by === 5)!.link);
    expect((await status(5)).link).toBeTruthy();
    expect(await status(999)).toMatchObject({ remaining: 0, link: null });
  });

  it("shows a new claim at once, even while the counts are still cached", async () => {
    await status(1);
    const { link } = await claim(1);
    expect((await status(1)).link).toBe(link);
  });

  it("opens on the second, even when the status was cached just before", async () => {
    vi.setSystemTime(new Date("2027-01-01T23:59:59+05:30"));
    expect((await status(1)).open).toBe(false);
    expect((await claim(1)).status).toBe(409);
    later(1);
    expect((await status(1)).open).toBe(true);
    expect((await claim(1)).status).toBe(200);
  });

  it("sees links that are added after selling out", async () => {
    await Promise.all(people(1, 300).map(claim));
    later(31);
    expect((await claim(999)).status).toBe(409);
    fake.links.push({ link: "https://example.test/extra", claimed_by: null, claimed_at: null });
    later(31);
    expect((await claim(999)).link).toBe("https://example.test/extra");
  });

  it("never puts a link in Redis", async () => {
    await claim(1);
    await status(1);
    const saved = JSON.stringify([...fake.redis.entries()]);
    expect(saved).toContain("remaining");
    expect(saved).not.toContain("example.test");
  });

  it("still works when Redis is down, and never mistakes a failed count for sold out", async () => {
    fake.redisDown = true;
    expect((await status(1)).remaining).toBe(300);
    expect((await claim(1)).status).toBe(200);

    fake.failCounts = true;
    later(31);
    expect((await claim(2)).status).toBe(200);
    expect(fake.links.filter((l) => l.claimed_by)).toHaveLength(2);
  });
});
