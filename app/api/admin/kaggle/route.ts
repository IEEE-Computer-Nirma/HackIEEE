import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/app/lib/admin-auth";
import { fetchKaggleProfile } from "@/app/lib/kaggle";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { isMissingTable } from "@/src/dao/kaggle-dao";

export const dynamic = "force-dynamic";

export interface AdminKaggleEntry {
  teamId: string;
  teamCode: string;
  teamName: string;
  memberCount: number;
  leaderRegId: number;
  fullName: string;
  registrationId: string;
  rosterUsername: string | null;
  verifiedUsername: string | null;
  verifiedAt: string | null;
  pendingUsername: string | null;
  codeExpiresAt: string | null;
}

/** Read-only list of every ML-track team, its leader, and Kaggle ID status. */
export async function GET(req: NextRequest) {
  const access = await requireAdmin(req);
  if (!access.ok) return access.response;

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const [teamsRes, tracksRes, leadersRes, linksRes] = await Promise.all([
    supabase
      .from("teams")
      .select(
        "id, team_code, name, member_count, track_id, track_preference, leader_registration_row_id, leader_name"
      )
      .order("team_code", { ascending: true }),
    supabase.from("tracks").select("id, slug"),
    supabase
      .from("team_members")
      .select(
        "team_id, registration_row_id, kaggle_username, registrations:registration_row_id(full_name, registration_id)"
      )
      .eq("role", "leader"),
    supabase
      .from("kaggle_links")
      .select("registration_row_id, kaggle_username, verified_at, pending_username, code_expires_at"),
  ]);

  const coreErr = teamsRes.error ?? tracksRes.error ?? leadersRes.error;
  if (coreErr) {
    console.error("[Admin Kaggle] Load failed:", coreErr.message);
    return NextResponse.json({ success: false, error: "Could not load ML team Kaggle IDs." }, { status: 500 });
  }

  const linksTableReady = !isMissingTable(linksRes.error);
  if (linksRes.error && linksTableReady) {
    console.error("[Admin Kaggle] Links load failed:", linksRes.error.message);
    return NextResponse.json({ success: false, error: "Could not load Kaggle verification links." }, { status: 500 });
  }

  const mlTrackIds = new Set(
    (tracksRes.data ?? [])
      .filter((t) => t.slug?.toLowerCase() === "ml")
      .map((t) => t.id)
  );

  const leaderByTeam = new Map<
    string,
    {
      regId: number;
      kaggle: string | null;
      fullName: string | null;
      registrationId: string | null;
    }
  >();
  for (const row of leadersRes.data ?? []) {
    const reg = (Array.isArray(row.registrations) ? row.registrations[0] : row.registrations) as
      | { full_name?: string; registration_id?: string }
      | null;
    leaderByTeam.set(row.team_id, {
      regId: Number(row.registration_row_id),
      kaggle: row.kaggle_username?.trim() || null,
      fullName: reg?.full_name ?? null,
      registrationId: reg?.registration_id ?? null,
    });
  }

  const linkByReg = new Map<
    number,
    {
      kaggle_username: string | null;
      verified_at: string | null;
      pending_username: string | null;
      code_expires_at: string | null;
    }
  >();
  if (linksTableReady) {
    for (const row of linksRes.data ?? []) {
      linkByReg.set(Number(row.registration_row_id), {
        kaggle_username: row.kaggle_username ?? null,
        verified_at: row.verified_at ?? null,
        pending_username: row.pending_username ?? null,
        code_expires_at: row.code_expires_at ?? null,
      });
    }
  }

  const entries: AdminKaggleEntry[] = [];
  for (const team of teamsRes.data ?? []) {
    const isMl =
      (team.track_id && mlTrackIds.has(team.track_id)) ||
      (team.track_preference || "").toLowerCase().startsWith("ml");
    if (!isMl) continue;

    const leader = leaderByTeam.get(team.id);
    const leaderRegId = leader?.regId ?? Number(team.leader_registration_row_id);
    const link = linkByReg.get(leaderRegId);

    entries.push({
      teamId: team.id,
      teamCode: team.team_code,
      teamName: team.name,
      memberCount: Number(team.member_count || 1),
      leaderRegId,
      fullName: leader?.fullName || team.leader_name || "Leader",
      registrationId: leader?.registrationId || String(leaderRegId),
      rosterUsername: leader?.kaggle ?? null,
      verifiedUsername: link?.kaggle_username ?? null,
      verifiedAt: link?.verified_at ?? null,
      pendingUsername: link?.pending_username ?? null,
      codeExpiresAt: link?.code_expires_at ?? null,
    });
  }

  return NextResponse.json(
    { success: true, linksTableReady, entries },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

/** Live-checks a single Kaggle username against kaggle.com/<username>. */
export async function POST(req: NextRequest) {
  const access = await requireAdmin(req);
  if (!access.ok) return access.response;

  const body = (await req.json().catch(() => ({}))) as { username?: string };
  const username = typeof body.username === "string" ? body.username.trim() : "";
  if (!username) {
    return NextResponse.json({ success: false, error: "Username required." }, { status: 400 });
  }

  const profile = await fetchKaggleProfile(username);
  return NextResponse.json(
    { success: true, username, status: profile.status },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
