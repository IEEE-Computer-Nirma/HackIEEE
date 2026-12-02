/**
 * HackIEEE 2027 — Problem Statement & Registration Timeline Configuration
 * Single source of truth for problem statement launch, cypher countdown, and registration cutoff.
 */

// Default problem statement launch date: December 20, 2026, 00:00:00 IST
export const DEFAULT_PROBLEM_STATEMENT_DATE = "2026-12-20T00:00:00+05:30";

// Registration stays open until problem statement release, plus exactly 24 hours post-launch
export const REGISTRATION_WINDOW_HOURS = 24;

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
 * Returns the exact Date when registration officially terminates (24 hours after problem statement release).
 */
export function getRegistrationEndDate(): Date {
  const psDate = getProblemStatementDate();
  return new Date(psDate.getTime() + REGISTRATION_WINDOW_HOURS * 60 * 60 * 1000);
}

/**
 * Checks whether the problem statement has been launched / unlocked.
 */
export function isProblemStatementUnlocked(now = Date.now()): boolean {
  return now >= getProblemStatementDate().getTime();
}

/**
 * Checks whether the current time is past the 24-hour post-problem-statement registration deadline.
 * When true, registrations are permanently terminated and the registration route returns 404.
 */
export function isRegistrationExpiredByDeadline(now = Date.now()): boolean {
  // Allow explicit override for testing or emergency extension
  if (process.env.NEXT_PUBLIC_FORCE_REGISTRATION_OPEN === "true") {
    return false;
  }
  return now >= getRegistrationEndDate().getTime();
}

/**
 * Represents the 3 chronological phases of the HackIEEE problem statement & registration timeline.
 */
export type TimelinePhase = 
  | "sealed"       // Before Problem Statement launch: Sealed in Vault, countdown to release
  | "unlocked_24h" // PS launched: Vault unsealed, Unlock Statement active, 24-Hour Registration Grace Period ticking
  | "ended";       // > 24 hours post PS launch: Registration permanently terminated, tracks stay accessible

export function getTimelinePhase(now = Date.now()): TimelinePhase {
  if (!isProblemStatementUnlocked(now)) {
    return "sealed";
  }
  if (!isRegistrationExpiredByDeadline(now)) {
    return "unlocked_24h";
  }
  return "ended";
}

/**
 * Returns the team formation lock Date.
 * Defaults to registration cutoff (Problem Statement + 24h) unless overridden by NEXT_PUBLIC_TEAM_LOCK_DATE.
 */
export function getTeamLockDate(): Date {
  const customLock = process.env.NEXT_PUBLIC_TEAM_LOCK_DATE?.trim();
  if (customLock) {
    const parsed = new Date(customLock);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return getRegistrationEndDate();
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
}

export const OFFICIAL_CHALLENGE_TRACKS: ChallengeTrack[] = [
  {
    id: "track-01",
    code: "TRK-AI-01",
    title: "AI & Autonomous Intelligence",
    domain: "Machine Learning & Neural Architectures",
    summary:
      "Develop specialized autonomous agents, generative retrieval models, and resilient edge machine intelligence addressing high-stakes workflows.",
    tags: ["Agentic AI", "LLMs", "Edge Inference", "Autonomous Systems"],
  },
  {
    id: "track-02",
    code: "TRK-W3-02",
    title: "Decentralized Systems & Zero-Knowledge",
    domain: "Applied Cryptography & Web3",
    summary:
      "Architect zero-knowledge verification primitives, verifiable computing networks, and tamper-resistant state machines with production-grade security.",
    tags: ["Zero-Knowledge", "zk-SNARKs", "Smart Contracts", "Consensus"],
  },
  {
    id: "track-03",
    code: "TRK-FT-03",
    title: "FinTech & High-Frequency Systems",
    domain: "Financial Engineering & Real-time Transactions",
    summary:
      "Engineer ultra-low-latency transaction execution engines, algorithmic risk telemetry, and automated financial infrastructure.",
    tags: ["Ultra Low Latency", "Fraud Mitigation", "DeFi", "Order Matching"],
  },
  {
    id: "track-04",
    code: "TRK-CL-04",
    title: "Cloud Native & Systems Engineering",
    domain: "Distributed Infrastructure & Resilience",
    summary:
      "Construct self-healing distributed topologies, eBPF kernel observability systems, and fault-tolerant serverless orchestration frameworks.",
    tags: ["Distributed Systems", "eBPF", "Kubernetes", "Observability"],
  },
  {
    id: "track-05",
    code: "TRK-OI-05",
    title: "Open Innovation & Public Impact",
    domain: "Societal Systems & Humanitarian Technology",
    summary:
      "Build high-impact technological interventions for accessibility, public safety, civic resilience, and sustainable resource distribution.",
    tags: ["Civic Tech", "Accessibility", "Public Good", "IoT"],
  },
];
