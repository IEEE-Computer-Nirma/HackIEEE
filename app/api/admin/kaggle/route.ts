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
  holderRole: "leader" | "member";
  fullName: string;
  registrationId: string;
  rosterUsername: string | null;
  verifiedUsername: string | null;
  verifiedAt: string | null;
  pendingUsername: string | null;
  codeExpiresAt: string | null;
}

/**
 * Read-only list of every ML-track team and its active Kaggle ID.
 * Priority: verified leader -> verified member -> unverified/pending leader -> unverified/pending member.
 */
export async function GET(req: NextRequest) {
  const access = await requireAdmin(req);
  if (!access.ok) return access.response;

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const [teamsRes, tracksRes, membersRes, linksRes] = await Promise.all([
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
        "team_id, registration_row_id, role, joined_at, kaggle_username, registrations:registration_row_id(full_name, registration_id)"
      )
      .order("joined_at", { ascending: true }),
    supabase
      .from("kaggle_links")
      .select("registration_row_id, kaggle_username, verified_at, pending_username, code_expires_at"),
  ]);

  const coreErr = teamsRes.error ?? tracksRes.error ?? membersRes.error;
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

  interface MemberCandidate {
    regId: number;
    role: "leader" | "member";
    kaggle: string | null;
    fullName: string | null;
    registrationId: string | null;
  }

  const membersByTeam = new Map<string, MemberCandidate[]>();
  for (const row of membersRes.data ?? []) {
    const reg = (Array.isArray(row.registrations) ? row.registrations[0] : row.registrations) as
      | { full_name?: string; registration_id?: string }
      | null;
    const list = membersByTeam.get(row.team_id) ?? [];
    list.push({
      regId: Number(row.registration_row_id),
      role: row.role === "leader" ? "leader" : "member",
      kaggle: row.kaggle_username?.trim() || null,
      fullName: reg?.full_name ?? null,
      registrationId: reg?.registration_id ?? null,
    });
    membersByTeam.set(row.team_id, list);
  }

  const entries: AdminKaggleEntry[] = [];
  for (const team of teamsRes.data ?? []) {
    const isMl =
      (team.track_id && mlTrackIds.has(team.track_id)) ||
      (team.track_preference || "").toLowerCase().startsWith("ml");
    if (!isMl) continue;

    const candidates = membersByTeam.get(team.id) ?? [];
    const leader = candidates.find((m) => m.role === "leader");
    const withLink = candidates.map((m) => ({ m, link: linkByReg.get(m.regId) }));

    // 1) Verified leader -> 2) Verified member -> 3) Leader with saved/pending ID -> 4) Member with saved/pending ID -> 5) Leader
    const chosen =
      withLink.find((x) => x.m.role === "leader" && Boolean(x.link?.kaggle_username)) ??
      withLink.find((x) => Boolean(x.link?.kaggle_username)) ??
      withLink.find((x) => x.m.role === "leader" && Boolean(x.m.kaggle || x.link?.pending_username)) ??
      withLink.find((x) => Boolean(x.m.kaggle || x.link?.pending_username)) ??
      (leader ? { m: leader, link: linkByReg.get(leader.regId) } : undefined);

    const chosenMember = chosen?.m;
    const chosenLink = chosen?.link;
    const holderRegId = chosenMember?.regId ?? Number(team.leader_registration_row_id);

    entries.push({
      teamId: team.id,
      teamCode: team.team_code,
      teamName: team.name,
      memberCount: Number(team.member_count || 1),
      leaderRegId: holderRegId,
      holderRole: chosenMember?.role ?? "leader",
      fullName: chosenMember?.fullName || team.leader_name || "Leader",
      registrationId: chosenMember?.registrationId || String(holderRegId),
      rosterUsername: chosenMember?.kaggle ?? null,
      verifiedUsername: chosenLink?.kaggle_username ?? null,
      verifiedAt: chosenLink?.verified_at ?? null,
      pendingUsername: chosenLink?.pending_username ?? null,
      codeExpiresAt: chosenLink?.code_expires_at ?? null,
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
