import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { getCachedActiveTracks } from "@/app/lib/db-cache";
import { checkTrackSelectionGuard } from "@/app/lib/portal-api-helpers";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const trackGuard = await checkTrackSelectionGuard();
  if (trackGuard) return trackGuard;

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const tracks = await getCachedActiveTracks();
  return NextResponse.json(
    {
      success: true,
      tracks,
    },
    {
      headers: {
        "Cache-Control": "private, max-age=60, stale-while-revalidate=120",
      },
    }
  );
}
