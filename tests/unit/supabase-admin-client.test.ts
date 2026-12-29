import { afterEach, describe, expect, it, vi } from "vitest";

const { createClientMock } = vi.hoisted(() => ({
  createClientMock: vi.fn((url: string, key: string) => ({ url, key })),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: createClientMock,
}));

import { getSupabaseAdminClient } from "@/app/lib/supabase/server";

describe("server Supabase admin client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    createClientMock.mockClear();
  });

  it("does not fall back to the public key", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    expect(getSupabaseAdminClient()).toBeNull();
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("uses the configured service-role key for privileged operations", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_server_key");

    expect(getSupabaseAdminClient()).toEqual({
      url: "https://project.supabase.co",
      key: "sb_secret_server_key",
    });
  });

  it("rejects a raw JWT signing secret as an API key", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "not-an-api-key==");

    expect(getSupabaseAdminClient()).toBeNull();
  });
});
