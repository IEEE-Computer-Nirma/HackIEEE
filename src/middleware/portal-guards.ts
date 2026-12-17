import { NextResponse } from "next/server";
import {
  getResolvedSubmissionWindow,
  isTeamCreationOpen,
  isTeamJoiningOpen,
  isTeamLockActive,
  isTrackSelectionOpen,
} from "@/app/flags";
import { getCachedPortalConfig } from "@/app/lib/db-cache";
import { isPortalDeadlinePassed } from "@/src/services/portal-rules";

export function resolveEffectiveTeamLockDate(dbLockAt: string): string {
  const envLock = process.env.NEXT_PUBLIC_TEAM_LOCK_DATE?.trim();
  if (envLock) {
    const parsed = new Date(envLock);
    if (!Number.isNaN(parsed.getTime())) {
      return envLock;
    }
  }
  return dbLockAt;
}

export async function checkPortalDeadlineGuard() {
  const [flagLocked, config] = await Promise.all([
    isTeamLockActive(),
    getCachedPortalConfig(),
  ]);

  const effectiveLockAt = resolveEffectiveTeamLockDate(config.lock_at);
  if (flagLocked || isPortalDeadlinePassed(effectiveLockAt)) {
    return NextResponse.json(
      {
        success: false,
        error: "Team and track changes are locked because the lock flag or deadline is active.",
      },
      { status: 403 }
    );
  }
  return null;
}

export async function checkTeamCreationGuard() {
  if (!(await isTeamCreationOpen())) {
    return NextResponse.json(
      { success: false, error: "Team creation is currently closed by organizers." },
      { status: 403 }
    );
  }
  return null;
}

export async function checkTeamJoiningGuard() {
  if (!(await isTeamJoiningOpen())) {
    return NextResponse.json(
      { success: false, error: "Team invites and join requests are currently closed by organizers." },
      { status: 403 }
    );
  }
  return null;
}

export async function checkTrackSelectionGuard() {
  if (!(await isTrackSelectionOpen())) {
    return NextResponse.json(
      { success: false, error: "Track selection is currently closed by organizers." },
      { status: 403 }
    );
  }
  return null;
}

export async function checkSubmissionWindowGuard() {
  const state = await getResolvedSubmissionWindow();
  if (state.locked || !state.open) {
    return NextResponse.json(
      {
        success: false,
        error: state.reason,
        submissionWindow: state,
      },
      { status: 403 }
    );
  }
  return null;
}
