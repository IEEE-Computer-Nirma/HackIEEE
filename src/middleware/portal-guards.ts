import { NextResponse } from "next/server";
import {
  isTeamCreationOpen,
  isTeamLockActive,
  isTrackSelectionOpen,
} from "@/app/flags";
import { getCachedPortalConfig } from "@/app/lib/db-cache";
import { isPortalDeadlinePassed } from "@/src/services/portal-rules";

export async function checkPortalDeadlineGuard() {
  const [flagLocked, config] = await Promise.all([
    isTeamLockActive(),
    getCachedPortalConfig(),
  ]);

  if (flagLocked || isPortalDeadlinePassed(config.lock_at)) {
    return NextResponse.json(
      {
        success: false,
        error: "Team and track changes are locked because the deadline has passed.",
      },
      { status: 403 }
    );
  }
  return null;
}

export async function checkTeamCreationGuard() {
  if (!(await isTeamCreationOpen())) {
    return NextResponse.json(
      { success: false, error: "Team creation is currently closed." },
      { status: 403 }
    );
  }
  return null;
}

export async function checkTrackSelectionGuard() {
  if (!(await isTrackSelectionOpen())) {
    return NextResponse.json(
      { success: false, error: "Track selection is currently closed." },
      { status: 403 }
    );
  }
  return null;
}
