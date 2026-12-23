import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { getCachedParticipantMembership } from "@/app/lib/db-cache";
import { buildLeaderboard } from "@/app/lib/kaggle-leaderboard";
import { getCachedKaggleSnapshot, getCachedMlRoster } from "@/app/lib/kaggle-standings";
import type { LeaderboardPayload } from "@/app/lib/leaderboard-view";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";

export const dynamic = "force-dynamic";

/**
 * Live ML standings: Kaggle's leaderboard cut down to HackIEEE teams on the ML track.
 * Only members of a team that is on the ML track right now can read them.
 */
export async function GET(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const [roster, membership] = await Promise.all([
      getCachedMlRoster(),
      getCachedParticipantMembership(auth.registration.id),
    ]);
    const teamId = membership?.team_id;
    if (!teamId || !roster.some((team) => team.id === teamId)) {
      return NextResponse.json(
        { success: false, error: "The leaderboard is open to teams on the Machine Learning track." },
        { status: 403 }
      );
    }

    const snapshot = await getCachedKaggleSnapshot();
    const { entries, standings } = buildLeaderboard(snapshot?.rows ?? [], roster);

    const payload: LeaderboardPayload = {
      success: true,
      available: snapshot !== null,
      syncedAt: snapshot?.syncedAt ?? null,
      entries,
      viewer: { ...(standings.get(teamId) ?? { kind: "unverified" }), teamId },
    };
    return NextResponse.json(payload, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("[Leaderboard API] Failed:", err);
    return NextResponse.json(
      { success: false, error: "Could not load the leaderboard right now." },
      { status: 500 }
    );
  }
}
