import { flag } from "flags/next";
import { vercelAdapter } from "@flags-sdk/vercel";
import {
  isRegistrationExpiredByDeadline,
  resolveSubmissionWindowState,
  type SubmissionWindowState,
} from "@/app/lib/timeline-config";

export type AuthNavMode = "registration_only" | "both" | "login_only" | "none";

/**
 * Resolves local / environment fallback for AUTH_NAV_MODE.
 * Supports explicit AUTH_NAV_MODE values, with backward-compatibility for IS_REGISTRATION_ACTIVE
 * and automatic 24-hour post-problem-statement registration cutoff.
 */
export function getFallbackAuthNavMode(): AuthNavMode {
  // If explicitly disabled via master toggle IS_REGISTRATION_ACTIVE="false", force "none"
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

  // Automatic cutoff: exactly 24 hours after problem statement release, registrations end
  if (isRegistrationExpiredByDeadline()) {
    if (resolvedMode === "registration_only") return "none";
    if (resolvedMode === "both") return "login_only";
  }

  return resolvedMode;
}

/**
 * Helper to check if registration is currently open.
 * Registration stays open leading up to problem statement release and for exactly 24 hours after.
 * It is CLOSED when:
 *  - 24 hours have passed since problem statement release
 *  - mode is "none" or "login_only"
 *  - IS_REGISTRATION_ACTIVE="false"
 */
export async function isRegistrationOpen(): Promise<boolean> {
  if (process.env.IS_REGISTRATION_ACTIVE === "false") {
    return false;
  }
  // Check 24-hour post-problem-statement window
  if (isRegistrationExpiredByDeadline()) {
    return false;
  }
  try {
    const mode = await authNavMode();
    return mode === "registration_only" || mode === "both";
  } catch {
    const fallback = getFallbackAuthNavMode();
    return fallback === "registration_only" || fallback === "both";
  }
}

/**
 * Helper to check if attendee login is currently open.
 * Login is ONLY open when mode is "login_only" or "both".
 * It is CLOSED when mode is "none" or "registration_only".
 */
export async function isLoginOpen(): Promise<boolean> {
  try {
    const mode = await authNavMode();
    return mode === "login_only" || mode === "both";
  } catch {
    const fallback = getFallbackAuthNavMode();
    return fallback === "login_only" || fallback === "both";
  }
}

/**
 * Vercel Feature Flag: AUTH_NAV_MODE (Type: String)
 * Variants:
 *  - "both": Shows Login on left side, Register on the right corner (Default live mode)
 *  - "registration_only": Shows Register button on the right corner
 *  - "login_only": Shows Login button on the right corner
 *  - "none": Shows Contact Us button (Registration closed)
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

/**
 * Resolves local / environment fallback for SHOW_KIRO_COLLABORATION (Master Toggle).
 * Defaults to true for active event collaboration, unless explicitly disabled with "false".
 */
export function getFallbackShowKiroCollaboration(): boolean {
  if (process.env.SHOW_KIRO_COLLABORATION === "false") {
    return false;
  }
  return true;
}

export const showKiroCollaboration = flag<boolean>({
  key: "showKiroCollaboration",
  adapter: vercelAdapter(),
  description: "Master toggle for all Hero, About, and Navbar collaboration branding.",
  defaultValue: getFallbackShowKiroCollaboration(),
});

/**
 * Variant 1: Hero Section 2-line TechX collaboration badge above HACKIEEE title
 */
export function getFallbackShowKiroInHero(): boolean {
  if (process.env.SHOW_KIRO_COLLABORATION === "false") return false;
  if (process.env.SHOW_KIRO_IN_HERO === "false") return false;
  if (process.env.SHOW_KIRO_IN_HERO === "true") return true;
  return true; // Default ON (TechX collaboration badge)
}

export const showKiroInHero = flag<boolean>({
  key: "SHOW_KIRO_IN_HERO",
  adapter: vercelAdapter(),
  description: "Displays the IEEE CS SYP TechX collaboration badge above the HACKIEEE Hero title.",
  defaultValue: getFallbackShowKiroInHero(),
});

/**
 * Variant 2: About Section "Supported by" block above "Organised by"
 */
export function getFallbackShowKiroInAbout(): boolean {
  if (process.env.SHOW_KIRO_COLLABORATION === "false") return false;
  if (process.env.SHOW_KIRO_IN_ABOUT === "true") return true;
  return false; // Default OFF
}

export const showKiroInAbout = flag<boolean>({
  key: "SHOW_KIRO_IN_ABOUT",
  adapter: vercelAdapter(),
  description: "Displays the Supported by KIRO block above Organised by in the About section.",
  defaultValue: getFallbackShowKiroInAbout(),
});

/**
 * Variant 3: Top-left header bar badge beside navigation (Active Variant)
 */
export function getFallbackShowKiroInNav(): boolean {
  if (process.env.SHOW_KIRO_COLLABORATION === "false") return false;
  if (process.env.SHOW_KIRO_IN_NAV === "false") return false;
  if (process.env.SHOW_KIRO_IN_NAV === "true") return true;
  return true; // Default ON
}

export const showKiroInNav = flag<boolean>({
  key: "SHOW_KIRO_IN_NAV",
  adapter: vercelAdapter(),
  description: "Displays the Supported by KIRO pill badge in the top-left navigation bar.",
  defaultValue: getFallbackShowKiroInNav(),
});

// ── Modular Portal Feature Flags (Managed via Vercel Flags & Environment Variables) ──
// Full organizer guide & logic reference: docs/wiki/Feature-Flags-and-Lifecycle-Playbook.md
// State matrix (strictly internal developer/organizer controls — never rendered as UI debug telemetry):
//   - Flag OFF (false)        -> Hidden from sidebar + server route returns 404 Not Found.
//   - Staged / Schedule future-> Hidden from sidebar + 404 route until start timestamp.
//   - Flag ON                 -> Interactive workspace unlocked.
//   - Lock Active / Past End  -> Read-only Locked state (existing My Team / Tracks / Submission Receipts stay viewable).

function parseEnvBool(value: string | undefined, defaultValue: boolean): boolean {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) return defaultValue;
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  return defaultValue;
}

const BOOLEAN_OPEN_OPTIONS = [
  { value: true, label: "Open / Enabled" },
  { value: false, label: "Closed / Disabled" },
];

const BOOLEAN_LOCK_OPTIONS = [
  { value: false, label: "Unlocked (Editable)" },
  { value: true, label: "Locked (Frozen)" },
];

export function getFallbackTeamCreationOpen(): boolean {
  return parseEnvBool(process.env.TEAM_CREATION_OPEN, true);
}

export function getFallbackTeamJoiningOpen(): boolean {
  return parseEnvBool(process.env.TEAM_JOINING_OPEN, true);
}

export function getFallbackTeamLockActive(): boolean {
  return parseEnvBool(process.env.TEAM_LOCK_ACTIVE, false);
}

export function getFallbackTrackSelectionOpen(): boolean {
  return parseEnvBool(process.env.TRACK_SELECTION_OPEN, true);
}

export function getFallbackSubmissionWindowOpen(): boolean {
  return parseEnvBool(process.env.SUBMISSION_WINDOW_OPEN, false);
}

export function getFallbackSubmissionLockActive(): boolean {
  return parseEnvBool(process.env.SUBMISSION_LOCK_ACTIVE, false);
}

export function getFallbackSubmissionScheduleEnabled(): boolean {
  return parseEnvBool(process.env.SUBMISSION_SCHEDULE_ENABLED, false);
}

export const teamCreationOpenFlag = flag<boolean>({
  key: "TEAM_CREATION_OPEN",
  adapter: vercelAdapter(),
  description: "Controls whether participants can create new teams.",
  options: BOOLEAN_OPEN_OPTIONS,
  defaultValue: getFallbackTeamCreationOpen(),
});

export const teamJoiningOpenFlag = flag<boolean>({
  key: "TEAM_JOINING_OPEN",
  adapter: vercelAdapter(),
  description: "Controls whether participants can request to join teams or accept team invites.",
  options: BOOLEAN_OPEN_OPTIONS,
  defaultValue: getFallbackTeamJoiningOpen(),
});

export const teamLockActiveFlag = flag<boolean>({
  key: "TEAM_LOCK_ACTIVE",
  adapter: vercelAdapter(),
  description: "Locks all team rosters, invites, creation, edits, and track changes.",
  options: BOOLEAN_LOCK_OPTIONS,
  defaultValue: getFallbackTeamLockActive(),
});

export const trackSelectionOpenFlag = flag<boolean>({
  key: "TRACK_SELECTION_OPEN",
  adapter: vercelAdapter(),
  description: "Controls whether team leaders can select or switch tracks (ML / SWE).",
  options: BOOLEAN_OPEN_OPTIONS,
  defaultValue: getFallbackTrackSelectionOpen(),
});

export const submissionWindowOpenFlag = flag<boolean>({
  key: "SUBMISSION_WINDOW_OPEN",
  adapter: vercelAdapter(),
  description: "Master manual toggle for the team project submission window (default false).",
  options: BOOLEAN_OPEN_OPTIONS,
  defaultValue: getFallbackSubmissionWindowOpen(),
});

export const submissionLockActiveFlag = flag<boolean>({
  key: "SUBMISSION_LOCK_ACTIVE",
  adapter: vercelAdapter(),
  description: "Freezes project submissions read-only while preserving submitted links.",
  options: BOOLEAN_LOCK_OPTIONS,
  defaultValue: getFallbackSubmissionLockActive(),
});

export const submissionScheduleEnabledFlag = flag<boolean>({
  key: "SUBMISSION_SCHEDULE_ENABLED",
  adapter: vercelAdapter(),
  description: "When true, enforces SUBMISSION_WINDOW_START..SUBMISSION_WINDOW_END (Jan 2-3 IST).",
  options: BOOLEAN_OPEN_OPTIONS,
  defaultValue: getFallbackSubmissionScheduleEnabled(),
});

export async function isTeamCreationOpen(): Promise<boolean> {
  try {
    return await teamCreationOpenFlag();
  } catch {
    return getFallbackTeamCreationOpen();
  }
}

export async function isTeamJoiningOpen(): Promise<boolean> {
  try {
    return await teamJoiningOpenFlag();
  } catch {
    return getFallbackTeamJoiningOpen();
  }
}

export async function isTeamLockActive(): Promise<boolean> {
  try {
    return await teamLockActiveFlag();
  } catch {
    return getFallbackTeamLockActive();
  }
}

export async function isTrackSelectionOpen(): Promise<boolean> {
  try {
    return await trackSelectionOpenFlag();
  } catch {
    return getFallbackTrackSelectionOpen();
  }
}

export async function isSubmissionWindowManualOpen(): Promise<boolean> {
  try {
    return await submissionWindowOpenFlag();
  } catch {
    return getFallbackSubmissionWindowOpen();
  }
}

export async function isSubmissionLockActive(): Promise<boolean> {
  try {
    return await submissionLockActiveFlag();
  } catch {
    return getFallbackSubmissionLockActive();
  }
}

export async function isSubmissionScheduleEnabled(): Promise<boolean> {
  try {
    return await submissionScheduleEnabledFlag();
  } catch {
    return getFallbackSubmissionScheduleEnabled();
  }
}

export async function getResolvedSubmissionWindow(): Promise<SubmissionWindowState> {
  const [manualOpen, manualLock, scheduleEnabled] = await Promise.all([
    isSubmissionWindowManualOpen(),
    isSubmissionLockActive(),
    isSubmissionScheduleEnabled(),
  ]);

  return resolveSubmissionWindowState({
    manualOpen,
    manualLock,
    scheduleEnabled,
  });
}

export async function isSubmissionWindowOpen(): Promise<boolean> {
  const state = await getResolvedSubmissionWindow();
  return state.open;
}

export interface PortalFeatureFlags {
  teamCreationOpen: boolean;
  teamJoiningOpen: boolean;
  teamLocked: boolean;
  trackSelectionOpen: boolean;
  submissionWindowOpen: boolean;
  submissionLocked: boolean;
  submissionScheduleEnabled: boolean;
}

export async function getPortalFeatureFlags(): Promise<PortalFeatureFlags> {
  const [
    teamCreationOpen,
    teamJoiningOpen,
    teamLocked,
    trackSelectionOpen,
    submissionState,
  ] = await Promise.all([
    isTeamCreationOpen(),
    isTeamJoiningOpen(),
    isTeamLockActive(),
    isTrackSelectionOpen(),
    getResolvedSubmissionWindow(),
  ]);

  return {
    teamCreationOpen,
    teamJoiningOpen,
    teamLocked,
    trackSelectionOpen,
    submissionWindowOpen: submissionState.open,
    submissionLocked: submissionState.locked,
    submissionScheduleEnabled: submissionState.scheduleEnabled,
  };
}
