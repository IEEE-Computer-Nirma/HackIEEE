import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/app/lib/admin-auth";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { isMissingTable } from "@/src/dao/kaggle-dao";
import { kiroHasClosed, kiroIsOpen } from "@/src/dao/kiro-dao";

export const dynamic = "force-dynamic";

export interface KiroLinkSummary {
  id: number;
  /** Only the last characters: full links stay in Supabase, so nobody uses one that is still waiting. */
  ending: string;
  claimedAt: string | null;
  person: { id: number; name: string; registrationId: string } | null;
}

/** Every link, whether it is claimed, and by whom. Read-only. */
export async function GET(req: NextRequest) {
  const access = await requireAdmin(req);
  if (!access.ok) return access.response;

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }
  const [links, config] = await Promise.all([
    supabase
      .from("kiro_links")
      .select("id, link, claimed_at, person:registrations(id, full_name, registration_id)")
      .order("id"),
    supabase.from("portal_config").select("kiro_opens_at").eq("id", 1).maybeSingle(),
  ]);
  if (isMissingTable(links.error)) {
    return NextResponse.json({ success: true, open: false, opensAt: null, links: [] });
  }
  const error = links.error ?? config.error;
  if (error) {
    console.error("[Admin Kiro] Could not load links:", error.message);
    return NextResponse.json({ success: false, error: "Could not load the Kiro links." }, { status: 500 });
  }

  return NextResponse.json(
    {
      success: true,
      open: kiroIsOpen(config.data?.kiro_opens_at),
      opensAt: kiroHasClosed() ? null : (config.data?.kiro_opens_at ?? null),
      links: (links.data ?? []).map((row): KiroLinkSummary => {
        const person = row.person as unknown as
          | { id: number; full_name: string; registration_id: string }
          | null;
        return {
          id: row.id,
          ending: row.link.slice(-6),
          claimedAt: row.claimed_at,
          person: person && { id: person.id, name: person.full_name, registrationId: person.registration_id },
        };
      }),
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
