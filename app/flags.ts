import { flag } from "flags/next";
import { vercelAdapter } from "@flags-sdk/vercel";
import { cookies } from "next/headers";
import {
  resolveSubmissionWindowState,
  type SubmissionWindowState,
} from "@/app/lib/timeline-config";

export type AuthNavMode = "registration_only" | "both" | "login_only" | "none";

// Cache Vercel Flag evaluations for 2 minutes per warm instance (bypassed when
// Vercel Toolbar overrides are active) to stay well within Vercel Free Plan quotas.
const FLAG_CACHE_TTL_MS = 120_000;
let cachedAuthNavMode: { value: AuthNavMode; expiresAt: number } | null = null;
let pendingAuthNavMode: Promise<AuthNavMode> | null = null;
let cachedPortalStage: { value: PortalStage; expiresAt: number } | null = null;
let pendingPortalStage: Promise<PortalStage> | null = null;

async function hasVercelFlagOverrideCookie(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    return Boolean(cookieStore.get("vercel-flag-overrides")?.value);
  } catch {
    return false;
  }
}

export async function getAuthNavMode(): Promise<AuthNavMode> {
  const hasOverride = await hasVercelFlagOverrideCookie();
  if (!hasOverride && cachedAuthNavMode && Date.now() < cachedAuthNavMode.expiresAt) {
    return cachedAuthNavMode.value;
  }

  if (!hasOverride && pendingAuthNavMode) {
    return pendingAuthNavMode;
  }

  const work = (async (): Promise<AuthNavMode> => {
    try {
      const value = await authNavMode();
      if (!hasOverride) {
        cachedAuthNavMode = { value, expiresAt: Date.now() + FLAG_CACHE_TTL_MS };
      }
      return value;
    } catch {
      const fallback = getFallbackAuthNavMode();
      if (!hasOverride) {
        cachedAuthNavMode = { value: fallback, expiresAt: Date.now() + FLAG_CACHE_TTL_MS };
      }
      return fallback;
    }
  })().finally(() => {
    if (!hasOverride) pendingAuthNavMode = null;
  });

  if (!hasOverride) pendingAuthNavMode = work;
  return work;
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

/**
 * Vercel Feature Flag: AUTH_NAV_MODE (Type: String)
 * Variants:
 *  - "both": Shows Login on left side, Register on the right corner
 *  - "registration_only": Shows Register button on the right corner
 *  - "login_only": Shows Login button on the right corner
 *  - "none": Shows Contact Us button (Registration & Login closed)
 */
export const authNavMode = flag<AuthNavMode>({
  key: "AUTH_NAV_MODE",
  adapter: vercelAdapter(),
  description: "Controls navbar buttons and access to /register, /login, and /portal routes.",
  defaultValue: getFallbackAuthNavMode(),
  options: [
    { value: "both", label: "Both Login & Register" },
    { value: "registration_only", label: "Registration Only" },
    { value: "login_only", label: "Login Only" },
    { value: "none", label: "None (Contact Us Only)" },
  ],
});

// ── Consolidated Portal Lifecycle Flag (Single 3-Stage + None String Flag) ──
// Replaces 7 separate boolean flags to stay well within Vercel Flags free-tier quota.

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

export const portalStageFlag = flag<PortalStage>({
  key: "PORTAL_STAGE",
  adapter: vercelAdapter(),
  description:
    "Controls the active portal lifecycle stage (team_formation, submissions, locked, or none).",
  defaultValue: getFallbackPortalStage(),
  options: [
    { value: "team_formation", label: "Stage 1: Team & Track Formation" },
    { value: "submissions", label: "Stage 2: Project Submissions Open (Teams Locked)" },
    { value: "locked", label: "Stage 3: All Locked (Read-Only Receipts)" },
    { value: "none", label: "None (Portal Actions Closed)" },
  ],
});

export async function getPortalStage(): Promise<PortalStage> {
  const hasOverride = await hasVercelFlagOverrideCookie();
  if (!hasOverride && cachedPortalStage && Date.now() < cachedPortalStage.expiresAt) {
    return cachedPortalStage.value;
  }

  if (!hasOverride && pendingPortalStage) {
    return pendingPortalStage;
  }

  const work = (async (): Promise<PortalStage> => {
    try {
      const value = await portalStageFlag();
      if (!hasOverride) {
        cachedPortalStage = { value, expiresAt: Date.now() + FLAG_CACHE_TTL_MS };
      }
      return value;
    } catch {
      const fallback = getFallbackPortalStage();
      if (!hasOverride) {
        cachedPortalStage = { value: fallback, expiresAt: Date.now() + FLAG_CACHE_TTL_MS };
      }
      return fallback;
    }
  })().finally(() => {
    if (!hasOverride) pendingPortalStage = null;
  });

  if (!hasOverride) pendingPortalStage = work;
  return work;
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
