import { z } from "zod";
import { countryNameSchema, dialCodeSchema, phoneNumberSchema } from "./registration-schema";

export type TeamTrackId = "ML" | "SWE";

export interface DatabaseTrack {
  id: string;
  slug: string;
  name: string;
  description: string;
  requires_kaggle: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface PortalConfigData {
  lock_at: string;
  max_team_size: number;
  max_pending_requests: number;
}

export const TEAM_AVATARS = [
  {
    id: "sand-crest",
    label: "Sand Crest",
    ringClass: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  },
  {
    id: "spice-orb",
    label: "Spice Orb",
    ringClass: "border-orange-500/40 bg-orange-500/10 text-orange-600 dark:text-orange-300",
  },
  {
    id: "crysknife",
    label: "Crysknife",
    ringClass: "border-cyan-500/40 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300",
  },
  {
    id: "ornithopter",
    label: "Ornithopter",
    ringClass: "border-yellow-500/40 bg-yellow-500/10 text-yellow-600 dark:text-yellow-300",
  },
  {
    id: "ibad-eye",
    label: "Ibad Signal",
    ringClass: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  },
  {
    id: "sietch-shield",
    label: "Sietch Shield",
    ringClass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  },
  {
    id: "code-monolith",
    label: "Code Monolith",
    ringClass: "border-violet-500/40 bg-violet-500/10 text-violet-600 dark:text-violet-300",
  },
  {
    id: "neural-dune",
    label: "Neural Dune",
    ringClass: "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300",
  },
] as const;

export type TeamAvatarId = (typeof TEAM_AVATARS)[number]["id"];

export const TEAM_AVATAR_IDS = TEAM_AVATARS.map((a) => a.id) as [
  TeamAvatarId,
  ...TeamAvatarId[],
];

export function getTeamAvatarPreset(avatar?: string | null) {
  return TEAM_AVATARS.find((a) => a.id === avatar) ?? TEAM_AVATARS[0];
}

export const MAX_TEAM_AVATAR_DATA_URL_LENGTH = 16500; // ~12 KB binary ceiling
const CUSTOM_AVATAR_DATA_URL_REGEX = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

export function isCustomAvatarDataUrl(avatar?: string | null): avatar is string {
  return Boolean(
    avatar &&
      avatar.length <= MAX_TEAM_AVATAR_DATA_URL_LENGTH &&
      CUSTOM_AVATAR_DATA_URL_REGEX.test(avatar)
  );
}

export const teamAvatarSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      (TEAM_AVATAR_IDS as readonly string[]).includes(val) || isCustomAvatarDataUrl(val),
    "Team avatar must be a preset sigil or a compressed WebP/JPEG/PNG logo under 12 KB."
  );

export const TEAM_TRACKS: ReadonlyArray<{
  id: TeamTrackId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "ML",
    label: "ML — Machine Learning (Kaggle ID Required per Member)",
    shortLabel: "ML",
    description:
      "Every team member (leader included) must register their Kaggle username.",
  },
  {
    id: "SWE",
    label: "SWE — Software Engineering",
    shortLabel: "SWE",
    description: "Follow scheduled submission windows.",
  },
];

export const KAGGLE_USERNAME_REGEX = /^[A-Za-z0-9_-]{1,60}$/;

export const kaggleUsernameSchema = z.object({
  kaggleUsername: z
    .string()
    .trim()
    .max(60, "Kaggle username cannot exceed 60 characters")
    .refine(
      (val) => val === "" || KAGGLE_USERNAME_REGEX.test(val),
      "Kaggle username may only contain letters, numbers, underscores, and hyphens"
    ),
});

export function parseTeamTrackPreference(raw?: string | null): {
  track: TeamTrackId | null;
  kaggleId: string | null;
  displayLabel: string | null;
} {
  const value = raw?.trim();
  if (!value) {
    return { track: null, kaggleId: null, displayLabel: null };
  }
  if (value.toUpperCase() === "SWE") {
    return { track: "SWE", kaggleId: null, displayLabel: "SWE" };
  }
  if (value.toUpperCase() === "ML") {
    return { track: "ML", kaggleId: null, displayLabel: "ML" };
  }
  if (value.toUpperCase().startsWith("ML:")) {
    const kaggleId = value.slice(3).trim() || null;
    return { track: "ML", kaggleId, displayLabel: "ML" };
  }
  return { track: null, kaggleId: null, displayLabel: value };
}

export function formatTeamTrackPreference(
  track?: TeamTrackId | null,
  kaggleId?: string | null
): string | null {
  if (!track) return null;
  if (track === "SWE") return "SWE";
  const cleanKaggle = kaggleId?.trim();
  return cleanKaggle ? `ML:${cleanKaggle}` : "ML";
}

const trackIdSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val) ||
      val.startsWith("fallback-"),
    "Invalid track identifier"
  )
  .nullable()
  .optional();

export const DEV_TRACK_THEMES = ["healthcare", "sustainability", "fintech"] as const;
export type DevTrackTheme = (typeof DEV_TRACK_THEMES)[number];

/** SWE sub-themes: wording mirrors the Tracks page. A SWE team must pick exactly one. */
export const DEV_TRACK_THEME_DETAILS: Record<DevTrackTheme, { title: string; summary: string }> = {
  healthcare: {
    title: "Healthcare & Accessibility",
    summary:
      "Developing inclusive software and assistive technologies for differently abled citizens.",
  },
  sustainability: {
    title: "Sustainability & CleanTech",
    summary:
      "Building analytics tools to audit environmental impact and suggest data-driven decarbonization strategies for businesses.",
  },
  fintech: {
    title: "FinTech & Market Intelligence",
    summary:
      "Leveraging AI to analyze market dynamics, track volatility drivers, and uncover anomaly insights in financial markets.",
  },
};

export const SWE_THEME_REQUIRED_ERROR = "Choose one SWE theme for your team.";

const optionalKaggleFieldSchema = z
  .string()
  .trim()
  .max(60, "Kaggle username cannot exceed 60 characters")
  .refine(
    (val) => val === "" || /^[A-Za-z0-9_-]{1,60}$/.test(val),
    "Kaggle username may only contain letters, numbers, underscores, and hyphens."
  )
  .optional()
  .nullable()
  .or(z.literal(""));

export const memberKaggleEntrySchema = z.object({
  registrationRowId: z.number().int().positive(),
  kaggleUsername: z
    .string()
    .trim()
    .max(60, "Kaggle username cannot exceed 60 characters")
    .refine(
      (val) => val === "" || /^[A-Za-z0-9_-]{1,60}$/.test(val),
      "Kaggle username may only contain letters, numbers, underscores, and hyphens."
    ),
});

export const createTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters")
    .max(50, "Team name cannot exceed 50 characters")
    .regex(
      /^[A-Za-z0-9\s\-_&.+]+$/,
      "Team name may only contain letters, numbers, spaces, and - _ & . +"
    ),
  title: z
    .string()
    .trim()
    .max(80, "Team title must be 80 characters or fewer")
    .optional()
    .nullable()
    .or(z.literal("")),
  avatar: teamAvatarSchema.optional().default("sand-crest"),
  description: z
    .string()
    .trim()
    .min(10, "Describe your project idea or skills needed (at least 10 characters)")
    .max(350, "Description must be 350 characters or fewer"),
  trackId: trackIdSchema,
  track: z.enum(["ML", "SWE"]).nullable().optional(),
  devTheme: z.enum(DEV_TRACK_THEMES).nullable().optional(),
  kaggleId: optionalKaggleFieldSchema,
  leaderKaggleId: optionalKaggleFieldSchema,
  trackPreference: z.string().trim().max(100).optional().or(z.literal("")),
  isRecruiting: z.boolean().default(true),
  inviteEmails: z
    .array(z.string().trim().email("Each invite must be a valid email address"))
    .max(3, "You can send at most 3 initial invites when creating a 4-member team")
    .optional()
    .default([]),
  inviteMessage: z
    .string()
    .trim()
    .max(300, "Invite message must be 300 characters or fewer")
    .optional()
    .or(z.literal("")),
});

export const updateTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters")
    .max(50, "Team name cannot exceed 50 characters")
    .optional(),
  title: z
    .string()
    .trim()
    .max(80, "Team title must be 80 characters or fewer")
    .optional()
    .nullable()
    .or(z.literal("")),
  avatar: teamAvatarSchema.optional(),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(350, "Description must be 350 characters or fewer")
    .optional(),
  trackId: trackIdSchema,
  clearTrack: z.boolean().optional(),
  track: z.enum(["ML", "SWE"]).nullable().optional(),
  devTheme: z.enum(DEV_TRACK_THEMES).nullable().optional(),
  kaggleId: optionalKaggleFieldSchema,
  leaderKaggleId: optionalKaggleFieldSchema,
  memberKaggleIds: z.array(memberKaggleEntrySchema).max(4).optional(),
  trackPreference: z.string().trim().max(100).optional().nullable(),
  isRecruiting: z.boolean().optional(),
});

export const transferLeadershipSchema = z.object({
  newLeaderRegistrationRowId: z
    .number()
    .int()
    .positive("Select a valid teammate to transfer leadership to."),
});

export const sendInviteSchema = z.object({
  inviteeEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid teammate email address"),
  message: z
    .string()
    .trim()
    .max(300, "Message must be 300 characters or fewer")
    .optional()
    .or(z.literal("")),
});

export const respondInviteSchema = z.object({
  action: z.enum(["accept", "decline", "revoke", "withdraw"]),
});

export const joinRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(5, "Please include a short note (at least 5 characters) explaining why you want to join.")
    .max(300, "Intro note must be 300 characters or fewer"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .max(72, "Current password must be at most 72 characters")
      .optional()
      .or(z.literal("")),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(72, "New password must be at most 72 characters"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "New passwords do not match",
    path: ["confirmPassword"],
  });

const optionalProfileUrlSchema = z
  .string()
  .trim()
  .max(250, "URL must be 250 characters or fewer")
  .refine(
    (val) => !val || /^https?:\/\//i.test(val),
    "Profile URL must start with http:// or https://"
  )
  .optional()
  .nullable()
  .or(z.literal(""));

export const updateParticipantProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name must be 100 characters or fewer"),
  city: z
    .string()
    .trim()
    .max(80, "City must be 80 characters or fewer")
    .optional()
    .nullable()
    .or(z.literal("")),
  state: z
    .string()
    .trim()
    .max(80, "State must be 80 characters or fewer")
    .optional()
    .nullable()
    .or(z.literal("")),
  country: countryNameSchema,
  countryCode: dialCodeSchema,
  phoneNumber: phoneNumberSchema,
  university: z
    .string()
    .trim()
    .min(2, "University / College must be at least 2 characters")
    .max(150, "University / College must be 150 characters or fewer"),
  degree: z
    .string()
    .trim()
    .min(1, "Degree is required")
    .max(80, "Degree must be 80 characters or fewer"),
  branch: z
    .string()
    .trim()
    .min(1, "Branch / Department is required")
    .max(100, "Branch must be 100 characters or fewer"),
  yearOfStudy: z
    .string()
    .trim()
    .min(1, "Year of study is required")
    .max(40, "Year of study must be 40 characters or fewer"),
  linkedinUrl: optionalProfileUrlSchema,
  githubUrl: optionalProfileUrlSchema,
});

export interface PublicTeamSummary {
  id: string;
  team_code: string;
  name: string;
  title?: string | null;
  avatar?: string | null;
  description: string;
  track_id?: string | null;
  track_preference: string | null;
  leader_name: string;
  leader_university: string;
  member_count: number;
  max_members: number;
  remaining_slots?: number;
  is_recruiting: boolean;
  is_locked: boolean;
  created_at: string;
}

export interface SubmissionLinkPingStatus {
  ok: boolean;
  status: number | null;
  message: string;
  latencyMs: number;
  checkedAt: string;
}

export interface SubmissionPingResults {
  github?: SubmissionLinkPingStatus;
  youtube?: SubmissionLinkPingStatus;
  liveDemo?: SubmissionLinkPingStatus;
}

export interface ProjectSubmissionRecord {
  id: string;
  team_id: string;
  track_id: string | null;
  track_slug: string | null;
  project_title: string;
  tagline: string | null;
  description: string;
  tech_stack: string;
  github_url: string;
  youtube_url: string;
  live_demo_url: string | null;
  kaggle_submission_url: string | null;
  ping_results: SubmissionPingResults;
  last_verified_at: string | null;
  submitted_by_reg_id: number | null;
  submitted_by_name: string | null;
  submitted_at: string;
  updated_at: string;
}

export function isValidGitHubRepoOrFolderUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host !== "github.com" && host !== "www.github.com") return false;
    const parts = parsed.pathname.split("/").filter(Boolean);
    return parts.length >= 2 && Boolean(parts[0]) && Boolean(parts[1]);
  } catch {
    return false;
  }
}

export function isValidYouTubeVideoUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "youtu.be") {
      return parsed.pathname.split("/").filter(Boolean).length >= 1;
    }
    if (
      host === "youtube.com" ||
      host === "www.youtube.com" ||
      host === "m.youtube.com"
    ) {
      if (parsed.pathname === "/watch" && parsed.searchParams.get("v")) return true;
      return /^\/(shorts|live|embed)\/[A-Za-z0-9_-]{5,}/.test(parsed.pathname);
    }
    return false;
  } catch {
    return false;
  }
}

export function isValidPublicWebUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host.endsWith(".local") ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host === "0.0.0.0" ||
      host.startsWith("169.254.")
    ) {
      return false;
    }
    return host.includes(".");
  } catch {
    return false;
  }
}

export const projectSubmissionSchema = z.object({
  projectTitle: z
    .string()
    .trim()
    .min(3, "Project title must be at least 3 characters.")
    .max(100, "Project title cannot exceed 100 characters."),
  tagline: z
    .string()
    .trim()
    .max(140, "Tagline cannot exceed 140 characters.")
    .optional()
    .nullable()
    .or(z.literal("")),
  description: z
    .string()
    .trim()
    .min(30, "Description must be at least 30 characters explaining your project.")
    .max(3000, "Description cannot exceed 3000 characters."),
  techStack: z
    .string()
    .trim()
    .min(2, "List the primary technologies used (e.g. Next.js, PyTorch, Supabase).")
    .max(250, "Tech stack summary cannot exceed 250 characters."),
  githubUrl: z
    .string()
    .trim()
    .max(350, "GitHub URL cannot exceed 350 characters.")
    .refine(
      isValidGitHubRepoOrFolderUrl,
      "Enter a valid public GitHub repository or folder URL (https://github.com/owner/repo)."
    ),
  youtubeUrl: z
    .string()
    .trim()
    .max(350, "YouTube URL cannot exceed 350 characters.")
    .refine(
      isValidYouTubeVideoUrl,
      "Enter a valid YouTube video URL (youtube.com/watch?v=... or youtu.be/...)."
    ),
  liveDemoUrl: z
    .string()
    .trim()
    .max(350, "Live demo URL cannot exceed 350 characters.")
    .refine(
      (val) => !val || isValidPublicWebUrl(val),
      "Enter a valid public https:// or http:// deployment URL."
    )
    .optional()
    .nullable()
    .or(z.literal("")),
  kaggleSubmissionUrl: z
    .string()
    .trim()
    .max(350, "Kaggle link cannot exceed 350 characters.")
    .refine((val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        const hostname = parsed.hostname.toLowerCase();
        return (
          (parsed.protocol === "https:" || parsed.protocol === "http:") &&
          (hostname === "kaggle.com" || hostname.endsWith(".kaggle.com"))
        );
      } catch {
        return false;
      }
    }, "Enter a valid kaggle.com URL.")
    .optional()
    .nullable()
    .or(z.literal("")),
});

export const submissionPingSchema = z.object({
  githubUrl: z
    .string()
    .trim()
    .max(350)
    .refine(isValidGitHubRepoOrFolderUrl, "Enter a valid https://github.com/owner/repo URL."),
  youtubeUrl: z
    .string()
    .trim()
    .max(350)
    .refine(isValidYouTubeVideoUrl, "Enter a valid YouTube demo video URL."),
  liveDemoUrl: z
    .string()
    .trim()
    .max(350)
    .refine((val) => !val || isValidPublicWebUrl(val), "Enter a valid public deployment URL.")
    .optional()
    .nullable()
    .or(z.literal("")),
});
