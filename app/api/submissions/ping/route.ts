import { NextRequest, NextResponse } from "next/server";
import { isLoginOpen } from "@/app/flags";
import { getCachedParticipantMembership } from "@/app/lib/db-cache";
import { checkSubmissionWindowGuard } from "@/app/lib/portal-api-helpers";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { checkRateLimit } from "@/app/lib/redis";
import { getTeamSubmissionAccess } from "@/app/lib/submission-access";
import { submissionBlockedReason } from "@/app/lib/submission-eligibility";
import { pingSubmissionLinks } from "@/app/lib/submission-ping";
import { submissionPingSchema } from "@/app/lib/team-schema";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal is closed." }, { status: 404 });
  }

  const windowResp = await checkSubmissionWindowGuard();
  if (windowResp) return windowResp;

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const membership = await getCachedParticipantMembership(auth.registration.id);
  if (!membership?.team_id) {
    return NextResponse.json(
      { success: false, error: "Join or create a team before testing submission links." },
      { status: 409 }
    );
  }

  const access = await getTeamSubmissionAccess(membership.team_id);
  const blockedReason = access ? submissionBlockedReason(access.eligibility) : "Team record not found.";
  if (blockedReason) {
    return NextResponse.json(
      { success: false, error: blockedReason },
      { status: access?.eligibility.kind === "ml" ? 403 : 400 }
    );
  }

  const rl = await checkRateLimit({
    bucket: "submission-ping",
    identifier: membership.team_id,
    limit: 20,
    windowSeconds: 600,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many link ping checks. Wait a few minutes before retrying." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = submissionPingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid link URLs provided.",
      },
      { status: 400 }
    );
  }

  const pingResults = await pingSubmissionLinks({
    githubUrl: parsed.data.githubUrl,
    youtubeUrl: parsed.data.youtubeUrl,
    liveDemoUrl: parsed.data.liveDemoUrl,
  });

  return NextResponse.json({
    success: true,
    pingResults,
    checkedAt: new Date().toISOString(),
  });
}
