import { z } from "zod";

export type TeamTrackId = "ML" | "SWE";

export const TEAM_TRACKS: ReadonlyArray<{
  id: TeamTrackId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "ML",
    label: "ML — Machine Learning (Kaggle ID)",
    shortLabel: "ML",
    description: "Submit your team's Kaggle ID (verification will be implemented later).",
  },
  {
    id: "SWE",
    label: "SWE — Software Engineering",
    shortLabel: "SWE",
    description: "Follow scheduled submission windows.",
  },
];

const KAGGLE_ID_REGEX = /^[A-Za-z0-9_-]{0,60}$/;

export function parseTeamTrackPreference(raw?: string | null): {
  track: TeamTrackId | null;
  kaggleId: string | null;
  displayLabel: string | null;
} {
  const value = raw?.trim();
  if (!value) {
    return { track: null, kaggleId: null, displayLabel: null };
  }
  if (value === "SWE" || value.toUpperCase() === "SWE") {
    return { track: "SWE", kaggleId: null, displayLabel: "SWE" };
  }
  if (value === "ML" || value.toUpperCase() === "ML") {
    return { track: "ML", kaggleId: null, displayLabel: "ML" };
  }
  if (value.startsWith("ML:")) {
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
  description: z
    .string()
    .trim()
    .min(10, "Describe your project idea or skills needed (at least 10 characters)")
    .max(350, "Description must be 350 characters or fewer"),
  track: z.enum(["ML", "SWE"]).nullable().optional(),
  kaggleId: z
    .string()
    .trim()
    .max(60, "Kaggle ID cannot exceed 60 characters")
    .regex(KAGGLE_ID_REGEX, "Kaggle ID may only contain letters, numbers, underscores, and hyphens")
    .optional()
    .nullable(),
  trackPreference: z.string().trim().max(100).optional().or(z.literal("")),
  isRecruiting: z.boolean().default(true),
  inviteEmails: z
    .array(z.string().trim().email("Each invite must be a valid email address"))
    .max(3, "You can send at most 3 initial invites when creating a 4-member team")
    .optional()
    .default([]),
});

export const updateTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters")
    .max(50, "Team name cannot exceed 50 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(350, "Description must be 350 characters or fewer")
    .optional(),
  track: z.enum(["ML", "SWE"]).nullable().optional(),
  kaggleId: z
    .string()
    .trim()
    .max(60, "Kaggle ID cannot exceed 60 characters")
    .regex(KAGGLE_ID_REGEX, "Kaggle ID may only contain letters, numbers, underscores, and hyphens")
    .optional()
    .nullable(),
  trackPreference: z.string().trim().max(100).optional().nullable(),
  isRecruiting: z.boolean().optional(),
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
    .max(200, "Message must be 200 characters or fewer")
    .optional()
    .or(z.literal("")),
  sendEmail: z.boolean().optional().default(true),
});

export const respondInviteSchema = z.object({
  action: z.enum(["accept", "decline", "revoke"]),
});

export const joinRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .max(200, "Intro note must be 200 characters or fewer")
    .optional()
    .or(z.literal("")),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password must be at most 72 characters"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export interface PublicTeamSummary {
  id: string;
  team_code: string;
  name: string;
  description: string;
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
