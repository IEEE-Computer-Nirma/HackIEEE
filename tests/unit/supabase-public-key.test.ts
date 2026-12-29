import { afterEach, expect, it, vi } from "vitest";
import { supabasePublicKey } from "@/app/lib/supabase/public-key";

afterEach(() => vi.unstubAllEnvs());

it.each([
  ["sb_publishable_new", "old-anon", "sb_publishable_new"],
  ["", "old-anon", "old-anon"],
  [" sb_publishable_new\n", "", "sb_publishable_new"],
  ["", "", "placeholder-key"],
])("with new %j and old %j uses %j", (publishable, anon, expected) => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", publishable);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", anon);
  expect(supabasePublicKey()).toBe(expected);
});
