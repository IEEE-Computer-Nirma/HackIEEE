import { NextRequest, NextResponse } from "next/server";
import { getPortalFeatureFlags, isLoginOpen } from "@/app/flags";
import { resolveSubmissionWindowState } from "@/app/lib/timeline-config";
import {
  getCachedActiveTracks,
  getCachedParticipantInvites,
  getCachedParticipantMembership,
  getCachedPortalConfig,
  getCachedTeamBundle,
} from "@/app/lib/db-cache";
import { requireVerifiedParticipant } from "@/app/lib/portal-auth";
import { getSupabaseAdminClient } from "@/app/lib/supabase/server";
import { resolveEffectiveTeamLockDate } from "@/src/middleware/portal-guards";
import { evaluateTeamChecklist } from "@/src/services/portal-rules";
import type { DatabaseTrack } from "@/app/lib/team-schema";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isLoginOpen())) {
    return NextResponse.json({ success: false, error: "Portal login is closed." }, { status: 404 });
  }

  const auth = await requireVerifiedParticipant(req);
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, code: auth.code, error: auth.error, userEmail: auth.userEmail },
      { status: auth.status }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 500 });
  }

  const reg = auth.registration;
  const emailCandidates = [reg.email, reg.college_email]
    .filter(Boolean)
    .map((e) => e!.toLowerCase().trim());

  const [myMembership, invitesData, portalFlags, portalConfig, tracks] = await Promise.all([
    getCachedParticipantMembership(reg.id),
    getCachedParticipantInvites(reg.id, emailCandidates),
    getPortalFeatureFlags(),
    getCachedPortalConfig(),
    getCachedActiveTracks(),
  ]);

  let currentTeam: Record<string, unknown> | null = null;
  let teamMembers: Record<string, unknown>[] = [];
  let outgoingInvites: Record<string, unknown>[] = [];
  let incomingJoinRequests: Record<string, unknown>[] = [];
  let teamSubmission: Record<string, unknown> | null = null;

  if (myMembership?.team_id) {
    const bundle = await getCachedTeamBundle(myMembership.team_id);
    if (bundle?.team) {
      currentTeam = bundle.team;
      teamMembers = bundle.members;
      outgoingInvites = bundle.outgoingInvites;
      incomingJoinRequests = bundle.incomingJoinRequests;
      teamSubmission = bundle.submission ?? null;
    }
  }

  const effectiveLockDate = resolveEffectiveTeamLockDate(portalConfig.lock_at);

  const deadlinePassed = isPortalDeadlinePassed(effectiveLockDate);
  const teamFormationLocked =
    portalFlags.teamLocked || deadlinePassed || Boolean(currentTeam?.is_locked);
  const submissionWindow = resolveSubmissionWindowState({
    manualOpen: portalFlags.portalStage === "submissions",
    manualLock: portalFlags.portalStage === "locked",
    scheduleEnabled: portalFlags.submissionScheduleEnabled,
  });

  let resolvedTrack: DatabaseTrack | null = null;
  let checklist = null;

  if (currentTeam) {
    const teamTrackId = currentTeam.track_id as string | null | undefined;
    const teamTrackPref = currentTeam.track_preference as string | null | undefined;

    if (teamTrackId) {
      resolvedTrack = tracks.find((t) => t.id === teamTrackId) ?? null;
    }
    if (!resolvedTrack && teamTrackPref) {
      const slugMatch = teamTrackPref.split(":")[0]?.toLowerCase().trim();
      resolvedTrack = tracks.find((t) => t.slug.toLowerCase() === slugMatch) ?? null;
    }

    checklist = evaluateTeamChecklist({
      track: resolvedTrack,
      trackPreference: teamTrackPref,
      trackSelectionOpen: portalFlags.trackSelectionOpen,
      members: teamMembers.map((m) => {
        const regRow = m.registrations as Record<string, unknown> | null;
        return {
          registrationRowId: Number(m.registration_row_id),
          fullName: String(regRow?.full_name || "Participant"),
          role: m.role === "leader" ? "leader" : "member",
          kaggleUsername: (m.kaggle_username as string | null | undefined) ?? null,
          kaggleVerified: (m.kaggle_verified as boolean | null | undefined) ?? null,
        };
      }),
    });
  }

  const providers = Array.isArray(auth.user.app_metadata?.providers)
    ? (auth.user.app_metadata.providers as string[])
    : [];
  const identities = Array.isArray(auth.user.identities) ? auth.user.identities : [];
  const hasPassword =
    providers.includes("email") || identities.some((id) => id.provider === "email");

  return NextResponse.json(
    {
      success: true,
      participant: reg,
      authSecurity: {
        hasPassword,
        providers,
      },
      tracks,
      portalConfig: {
        lockAt: portalConfig.lock_at,
        maxTeamSize: portalConfig.max_team_size,
        maxPendingRequests: portalConfig.max_pending_requests,
      },
      team: currentTeam
        ? {
            ...currentTeam,
            myRole: myMembership?.role || "member",
            track: resolvedTrack,
            checklist,
            members: teamMembers,
            outgoingInvites,
            incomingJoinRequests,
            submission: teamSubmission,
          }
        : null,
      incomingInvites: invitesData.incomingInvites,
      myJoinRequests: invitesData.myJoinRequests,
      inviteStatusError: invitesData.error
        ? "Unable to load invitation status right now. Please refresh the portal."
        : null,
      timeline: {
        teamFormationLocked,
        teamLockDate: effectiveLockDate,
        teamBounds: { min: 1, max: portalConfig.max_team_size },
      },
      flags: portalFlags,
      submissionWindow,
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}
