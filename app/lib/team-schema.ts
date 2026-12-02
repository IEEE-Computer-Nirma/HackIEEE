import { z } from "zod";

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
  trackPreference: z.string().trim().max(80).optional().or(z.literal("")),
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
  trackPreference: z.string().trim().max(80).optional().nullable(),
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
  is_recruiting: boolean;
  is_locked: boolean;
  created_at: string;
}
