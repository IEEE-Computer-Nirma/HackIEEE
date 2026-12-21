/**
 * HackIEEE 2027 — Problem Statement & Portal Timeline Configuration
 * Single source of truth for problem statement launch and submission windows.
 */

// Default problem statement launch date: December 20, 2026, 00:00:00 IST
export const DEFAULT_PROBLEM_STATEMENT_DATE = "2026-12-20T00:00:00+05:30";

/**
 * Returns the resolved Date for Problem Statement declaration.
 * Configurable via NEXT_PUBLIC_PROBLEM_STATEMENT_DATE env var for live control or testing.
 */
export function getProblemStatementDate(): Date {
  const customDate = process.env.NEXT_PUBLIC_PROBLEM_STATEMENT_DATE?.trim();
  if (customDate) {
    const parsed = new Date(customDate);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date(DEFAULT_PROBLEM_STATEMENT_DATE);
}

/**
 * Checks whether the problem statement has been launched / unlocked.
 */
export function isProblemStatementUnlocked(now = Date.now()): boolean {
  return now >= getProblemStatementDate().getTime();
}

/**
 * Represents the chronological phases of the HackIEEE problem statement timeline.
 */
export type TimelinePhase =
  | "sealed"   // Before Problem Statement launch: Sealed in Vault
  | "unlocked"; // PS launched: Vault unsealed, challenge tracks visible

export function getTimelinePhase(now = Date.now()): TimelinePhase {
  if (!isProblemStatementUnlocked(now)) {
    return "sealed";
  }
  return "unlocked";
}

/**
 * Returns the team formation lock Date.
 * Defaults to submission window start unless overridden by NEXT_PUBLIC_TEAM_LOCK_DATE.
 */
export function getTeamLockDate(): Date {
  const customLock = process.env.NEXT_PUBLIC_TEAM_LOCK_DATE?.trim();
  if (customLock) {
    const parsed = new Date(customLock);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return getSubmissionWindowStartDate();
}

export function isTeamFormationLocked(now = Date.now()): boolean {
  if (process.env.NEXT_PUBLIC_FORCE_TEAM_UNLOCKED === "true") {
    return false;
  }
  return now >= getTeamLockDate().getTime();
}

export function getTeamSizeBounds(): { min: number; max: number } {
  const min = Number(process.env.TEAM_MIN_SIZE || 1);
  const max = Number(process.env.TEAM_MAX_SIZE || 4);
  return {
    min: Number.isFinite(min) && min >= 1 && min <= 4 ? min : 1,
    max: Number.isFinite(max) && max >= 1 && max <= 4 ? max : 4,
  };
}

// Default Project Submission Window: January 2, 2027 00:00 IST -> January 3, 2027 23:59:59 IST
export const DEFAULT_SUBMISSION_WINDOW_START = "2027-01-02T00:00:00+05:30";
export const DEFAULT_SUBMISSION_WINDOW_END = "2027-01-03T23:59:59+05:30";

export function getSubmissionWindowStartDate(): Date {
  const customStart = process.env.SUBMISSION_WINDOW_START?.trim();
  if (customStart) {
    const parsed = new Date(customStart);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date(DEFAULT_SUBMISSION_WINDOW_START);
}

export function getSubmissionWindowEndDate(): Date {
  const customEnd = process.env.SUBMISSION_WINDOW_END?.trim();
  if (customEnd) {
    const parsed = new Date(customEnd);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date(DEFAULT_SUBMISSION_WINDOW_END);
}

export type SubmissionWindowMode = "open" | "closed" | "scheduled_upcoming" | "locked";

export interface SubmissionWindowState {
  open: boolean;
  locked: boolean;
  scheduleEnabled: boolean;
  manualOpen: boolean;
  mode: SubmissionWindowMode;
  startAt: string;
  endAt: string;
  reason: string;
}

/**
 * Resolves the effective project submission window state from:
 * 1. SUBMISSION_LOCK_ACTIVE (immediate freeze)
 * 2. Optional Jan 2-3 calendar schedule (when SUBMISSION_SCHEDULE_ENABLED=true)
 * 3. Manual SUBMISSION_WINDOW_OPEN organizer toggle (default false)
 */
export function resolveSubmissionWindowState(params: {
  manualOpen: boolean;
  manualLock: boolean;
  scheduleEnabled: boolean;
  startAt?: string;
  endAt?: string;
  nowMs?: number;
}): SubmissionWindowState {
  const nowMs = params.nowMs ?? Date.now();
  const startDate = params.startAt ? new Date(params.startAt) : getSubmissionWindowStartDate();
  const endDate = params.endAt ? new Date(params.endAt) : getSubmissionWindowEndDate();
  const startIso = Number.isNaN(startDate.getTime())
    ? DEFAULT_SUBMISSION_WINDOW_START
    : startDate.toISOString();
  const endIso = Number.isNaN(endDate.getTime())
    ? DEFAULT_SUBMISSION_WINDOW_END
    : endDate.toISOString();
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();

  if (params.manualLock) {
    return {
      open: false,
      locked: true,
      scheduleEnabled: params.scheduleEnabled,
      manualOpen: params.manualOpen,
      mode: "locked",
      startAt: startIso,
      endAt: endIso,
      reason: "Project submissions have been locked by organizers.",
    };
  }

  if (params.scheduleEnabled) {
    const formatIst = (iso: string) =>
      `${new Date(iso).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      })} IST`;

    if (nowMs > endMs) {
      return {
        open: false,
        locked: true,
        scheduleEnabled: true,
        manualOpen: params.manualOpen,
        mode: "locked",
        startAt: startIso,
        endAt: endIso,
        reason: `The submission window ended on ${formatIst(endIso)} and submissions are now locked.`,
      };
    }

    if (nowMs >= startMs && nowMs <= endMs) {
      return {
        open: true,
        locked: false,
        scheduleEnabled: true,
        manualOpen: params.manualOpen,
        mode: "open",
        startAt: startIso,
        endAt: endIso,
        reason: `Project submission window is live until ${formatIst(endIso)}.`,
      };
    }

    if (params.manualOpen) {
      return {
        open: true,
        locked: false,
        scheduleEnabled: true,
        manualOpen: true,
        mode: "open",
        startAt: startIso,
        endAt: endIso,
        reason: "Project submission window opened manually by organizers.",
      };
    }

    return {
      open: false,
      locked: false,
      scheduleEnabled: true,
      manualOpen: false,
      mode: "scheduled_upcoming",
      startAt: startIso,
      endAt: endIso,
      reason: `Project submissions open on ${formatIst(startIso)} and lock after ${formatIst(endIso)}.`,
    };
  }

  if (params.manualOpen) {
    return {
      open: true,
      locked: false,
      scheduleEnabled: false,
      manualOpen: true,
      mode: "open",
      startAt: startIso,
      endAt: endIso,
      reason: "Project submission window is currently open.",
    };
  }

  return {
    open: false,
    locked: false,
    scheduleEnabled: false,
    manualOpen: false,
    mode: "closed",
    startAt: startIso,
    endAt: endIso,
    reason: "Project submission window has not been opened by organizers yet.",
  };
}

/**
 * Official Challenge Tracks declared upon Vault unlock
 */
export interface ChallengeTrack {
  id: string;
  code: string;
  title: string;
  domain: string;
  summary: string;
  tags: string[];
  href?: string;
  ctaLabel?: string;
}

export const OFFICIAL_CHALLENGE_TRACKS: ChallengeTrack[] = [
  {
    id: "dev-healthcare",
    code: "DEV-01",
    title: "Healthcare & Accessibility",
    domain: "Dev Track • Theme 01",
    summary:
      "Developing inclusive software and assistive technologies for individuals with differently abled citizens.",
    tags: ["Dev Track", "Public GitHub", "YouTube Demo"],
  },
  {
    id: "dev-sustainability",
    code: "DEV-02",
    title: "Sustainability & CleanTech",
    domain: "Dev Track • Theme 02",
    summary:
      "Building analytics tools to audit environmental impact and suggest data-driven decarbonization strategies for businesses.",
    tags: ["Dev Track", "Public GitHub", "YouTube Demo"],
  },
  {
    id: "dev-fintech",
    code: "DEV-03",
    title: "FinTech & Market Intelligence",
    domain: "Dev Track • Theme 03",
    summary:
      "Leveraging AI to analyze market dynamics, track volatility drivers, and uncover anomaly insights in financial markets.",
    tags: ["Dev Track", "Public GitHub", "YouTube Demo"],
  },
  {
    id: "ml-challenge",
    code: "ML-01",
    title: "HackIEEE ML Challenge",
    domain: "ML Track • Hosted on Kaggle",
    summary:
      "Single unified Machine Learning competition hosted on Kaggle. Train models, submit predictions, and compete on the official leaderboard.",
    tags: ["ML Track", "Kaggle", "Leader Kaggle ID Required"],
    href: "https://www.kaggle.com/competitions/hack-ieee-ml-challenge/overview",
    ctaLabel: "View on Kaggle",
  },
];
