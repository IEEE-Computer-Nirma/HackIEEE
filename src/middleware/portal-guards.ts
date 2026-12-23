import { NextResponse } from "next/server";
import {
  getResolvedSubmissionWindow,
  isTeamCreationOpen,
  isTeamJoiningOpen,
  isTeamLockActive,
  isTrackSelectionOpen,
} from "@/app/flags";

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

/**
 * Team and track changes lock only when the PORTAL_STAGE flag says so
 * (submissions or locked). The published lock date is display-only.
 */
export async function checkPortalDeadlineGuard() {
  if (await isTeamLockActive()) {
    return NextResponse.json(
      {
        success: false,
        error: "Team and track changes are locked by organizers.",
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
