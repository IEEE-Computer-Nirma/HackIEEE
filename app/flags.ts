import {
  resolveSubmissionWindowState,
  type SubmissionWindowState,
} from "@/app/lib/timeline-config";

export type AuthNavMode = "registration_only" | "both" | "login_only" | "none";

export async function getAuthNavMode(): Promise<AuthNavMode> {
  return getFallbackAuthNavMode();
}

/**
 * Resolves local / environment fallback for AUTH_NAV_MODE.
 * Supports explicit AUTH_NAV_MODE values, with backward-compatibility for IS_REGISTRATION_ACTIVE.
 */
export function getFallbackAuthNavMode(): AuthNavMode {
  if (process.env.IS_REGISTRATION_ACTIVE === "false") {
    return "none";
  }
  const envMode = process.env.AUTH_NAV_MODE?.trim() as AuthNavMode | undefined;
  let resolvedMode: AuthNavMode = "registration_only";
  if (
    envMode === "registration_only" ||
    envMode === "both" ||
    envMode === "login_only" ||
    envMode === "none"
  ) {
    resolvedMode = envMode;
  } else if (process.env.IS_REGISTRATION_ACTIVE === "true") {
    resolvedMode = "registration_only";
  }

  return resolvedMode;
}

/**
 * Helper to check if registration is currently open.
 * Strictly controlled by AUTH_NAV_MODE (and IS_REGISTRATION_ACTIVE fallback).
 */
export async function isRegistrationOpen(): Promise<boolean> {
  if (process.env.IS_REGISTRATION_ACTIVE === "false") {
    return false;
  }
  const mode = await getAuthNavMode();
  return mode === "registration_only" || mode === "both";
}

/**
 * Helper to check if attendee login is currently open.
 */
export async function isLoginOpen(): Promise<boolean> {
  const mode = await getAuthNavMode();
  return mode === "login_only" || mode === "both";
}

// ── Consolidated Portal Lifecycle Flag (Env-Var Driven) ──

export type PortalStage = "team_formation" | "submissions" | "locked" | "none";

function parseEnvBool(value: string | undefined, defaultValue: boolean): boolean {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) return defaultValue;
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  return defaultValue;
}

export function getFallbackPortalStage(): PortalStage {
  const rawStage = process.env.PORTAL_STAGE?.trim() as PortalStage | undefined;
  if (
    rawStage === "team_formation" ||
    rawStage === "submissions" ||
    rawStage === "locked" ||
    rawStage === "none"
  ) {
    return rawStage;
  }

  // Backward-compatible derivation from legacy boolean env vars if PORTAL_STAGE is unset
  if (parseEnvBool(process.env.SUBMISSION_LOCK_ACTIVE, false)) return "locked";
  if (parseEnvBool(process.env.SUBMISSION_WINDOW_OPEN, false)) return "submissions";
  if (parseEnvBool(process.env.TEAM_LOCK_ACTIVE, false)) return "locked";
  if (
    process.env.TEAM_CREATION_OPEN === "false" &&
    process.env.TEAM_JOINING_OPEN === "false" &&
    process.env.TRACK_SELECTION_OPEN === "false"
  ) {
    return "none";
  }

  return "team_formation";
}

export async function getPortalStage(): Promise<PortalStage> {
  return getFallbackPortalStage();
}

export async function isTeamCreationOpen(): Promise<boolean> {
  const stage = await getPortalStage();
  return stage === "team_formation";
}

export async function isTeamJoiningOpen(): Promise<boolean> {
  const stage = await getPortalStage();
  return stage === "team_formation";
}

export async function isTeamLockActive(): Promise<boolean> {
  const stage = await getPortalStage();
  return stage === "submissions" || stage === "locked";
}

export async function isTrackSelectionOpen(): Promise<boolean> {
  const stage = await getPortalStage();
  return stage === "team_formation";
}

export async function getResolvedSubmissionWindow(): Promise<SubmissionWindowState> {
  const stage = await getPortalStage();
  const scheduleEnabled = parseEnvBool(process.env.SUBMISSION_SCHEDULE_ENABLED, false);

  return resolveSubmissionWindowState({
    manualOpen: stage === "submissions",
    manualLock: stage === "locked",
    scheduleEnabled,
  });
}

export async function isSubmissionWindowOpen(): Promise<boolean> {
  const state = await getResolvedSubmissionWindow();
  return state.open;
}

export interface PortalFeatureFlags {
  portalStage: PortalStage;
  teamCreationOpen: boolean;
  teamJoiningOpen: boolean;
  teamLocked: boolean;
  trackSelectionOpen: boolean;
  submissionWindowOpen: boolean;
  submissionLocked: boolean;
  submissionScheduleEnabled: boolean;
}

export async function getPortalFeatureFlags(): Promise<PortalFeatureFlags> {
  const stage = await getPortalStage();
  const scheduleEnabled = parseEnvBool(process.env.SUBMISSION_SCHEDULE_ENABLED, false);
  const submissionState = resolveSubmissionWindowState({
    manualOpen: stage === "submissions",
    manualLock: stage === "locked",
    scheduleEnabled,
  });

  return {
    portalStage: stage,
    teamCreationOpen: stage === "team_formation",
    teamJoiningOpen: stage === "team_formation",
    teamLocked: stage === "submissions" || stage === "locked",
    trackSelectionOpen: stage === "team_formation",
    submissionWindowOpen: submissionState.open,
    submissionLocked: submissionState.locked,
    submissionScheduleEnabled: submissionState.scheduleEnabled,
  };
}
