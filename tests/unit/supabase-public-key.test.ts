import { afterEach, expect, it, vi } from "vitest";
import { supabasePublicKey } from "@/app/lib/supabase/public-key";

afterEach(() => vi.unstubAllEnvs());

it.each([
  [" sb_publishable_new\n", "sb_publishable_new"],
  ["", "placeholder-key"],
])("with %j uses %j", (publishable, expected) => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", publishable);
  expect(supabasePublicKey()).toBe(expected);
});
