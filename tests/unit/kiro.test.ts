import { afterEach, describe, expect, it, vi } from "vitest";
import { kiroHasOpened } from "@/src/dao/kiro-dao";

describe("Kiro claiming time", () => {
  afterEach(() => vi.useRealTimers());

  it("opens at midnight in India on 2 January 2027, and stays closed without a time", () => {
    const opensAt = "2027-01-01T18:30:00+00:00"; // how Supabase returns 2027-01-02 00:00 IST
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T23:59:59+05:30"));
    expect(kiroHasOpened(opensAt)).toBe(false);
    vi.setSystemTime(new Date("2027-01-02T00:00:00+05:30"));
    expect(kiroHasOpened(opensAt)).toBe(true);
    expect(kiroHasOpened(null)).toBe(false);
  });
});
