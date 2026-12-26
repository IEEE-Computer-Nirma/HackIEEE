import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { callPortalRpc, checkRateLimit } = vi.hoisted(() => ({
  callPortalRpc: vi.fn(),
  checkRateLimit: vi.fn(),
}));
vi.mock("@/app/flags", () => ({ isLoginOpen: async () => true }));
vi.mock("@/app/lib/portal-auth", () => ({
  requireVerifiedParticipant: async () => ({ ok: true, registration: { id: 7 } }),
}));
vi.mock("@/app/lib/redis", () => ({ checkRateLimit }));
vi.mock("@/src/dao/portal-dao", () => ({ callPortalRpc }));

import { POST } from "@/app/api/portal/kiro/route";
import { kiroIsOpen } from "@/src/dao/kiro-dao";

const OPENS_AT = "2027-01-01T18:30:00+00:00"; // how Supabase returns 2027-01-02 00:00 IST
const LAST_SECOND = "2027-01-09T23:59:59+05:30";
const CLOSED = "2027-01-10T00:00:00+05:30";

function openAt(time: string, opensAt: string | null = OPENS_AT) {
  vi.setSystemTime(new Date(time));
  return kiroIsOpen(opensAt);
}

const claim = () => POST(new NextRequest("http://localhost/api/portal/kiro", { method: "POST" }));

beforeEach(() => {
  vi.useFakeTimers();
  callPortalRpc.mockReset().mockResolvedValue({
    data: { success: true, link: "https://example.test/1", claimed_at: LAST_SECOND },
    error: null,
  });
  checkRateLimit.mockReset().mockResolvedValue({ allowed: true });
});
afterEach(() => vi.useRealTimers());

describe("Kiro claiming time", () => {
  it("opens when 2 January starts in India and closes when 9 January ends", () => {
    expect(openAt("2027-01-01T23:59:59+05:30")).toBe(false);
    expect(openAt("2027-01-02T00:00:00+05:30")).toBe(true);
    expect(openAt(LAST_SECOND)).toBe(true);
    expect(openAt(CLOSED)).toBe(false);
  });

  it("stays closed without an opening time", () => {
    expect(openAt(LAST_SECOND, null)).toBe(false);
  });
});

describe("claiming a Kiro link", () => {
  it("works until the last second, for the signed-in person only", async () => {
    vi.setSystemTime(new Date(LAST_SECOND));
    expect((await claim()).status).toBe(200);
    expect(callPortalRpc).toHaveBeenCalledWith("claim_kiro_link", { p_reg_id: 7 });
  });

  it("is refused after 9 January without reaching the database", async () => {
    vi.setSystemTime(new Date(CLOSED));
    expect((await claim()).status).toBe(409);
    expect(callPortalRpc).not.toHaveBeenCalled();
  });

  it("is refused when someone clicks too often", async () => {
    vi.setSystemTime(new Date(LAST_SECOND));
    checkRateLimit.mockResolvedValue({ allowed: false });
    expect((await claim()).status).toBe(429);
    expect(callPortalRpc).not.toHaveBeenCalled();
  });
});
