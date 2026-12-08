import { z } from "zod";

export type TeamTrackId = "ML" | "SWE";

export const TEAM_AVATARS = [
  {
    id: "sand-crest",
    label: "Sand Crest",
    ringClass: "border-[#f8cf96]/40 bg-[#2a1c10] text-[#f8cf96]",
  },
  {
    id: "spice-orb",
    label: "Spice Orb",
    ringClass: "border-[#e2822f]/50 bg-[#2e1608] text-[#ffa64d]",
  },
  {
    id: "crysknife",
    label: "Crysknife",
    ringClass: "border-[#63cbe6]/45 bg-[#0c2026] text-[#a9d8de]",
  },
  {
    id: "ornithopter",
    label: "Ornithopter",
    ringClass: "border-[#e9cb8e]/45 bg-[#231d12] text-[#e9cb8e]",
  },
  {
    id: "ibad-eye",
    label: "Ibad Signal",
    ringClass: "border-[#3576ae]/55 bg-[#0d1c2b] text-[#68aec9]",
  },
  {
    id: "sietch-shield",
    label: "Sietch Shield",
    ringClass: "border-emerald-400/40 bg-[#0d2218] text-emerald-300",
  },
  {
    id: "code-monolith",
    label: "Code Monolith",
    ringClass: "border-amber-400/45 bg-[#1e150b] text-amber-300",
  },
  {
    id: "neural-dune",
    label: "Neural Dune",
    ringClass: "border-rose-400/45 bg-[#261116] text-rose-300",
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
    label: "ML — Machine Learning (Kaggle ID Required)",
    shortLabel: "ML",
    description:
      "Compulsory Kaggle ID registration for ML track teams (live verification will be enabled later).",
  },
  {
    id: "SWE",
    label: "SWE — Software Engineering",
    shortLabel: "SWE",
    description: "Follow scheduled submission windows.",
  },
];

const KAGGLE_ID_REGEX = /^[A-Za-z0-9_-]{1,60}$/;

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

export const createTeamSchema = z
  .object({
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
    track: z.enum(["ML", "SWE"]).nullable().optional(),
    kaggleId: z
      .string()
      .trim()
      .max(60, "Kaggle ID cannot exceed 60 characters")
      .optional()
      .nullable()
      .or(z.literal("")),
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
      .max(200, "Invite message must be 200 characters or fewer")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    const cleanKaggle = data.kaggleId?.trim() || "";
    if (data.track === "ML") {
      if (!cleanKaggle) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["kaggleId"],
          message: "Kaggle ID is compulsory when selecting the ML track.",
        });
      } else if (!KAGGLE_ID_REGEX.test(cleanKaggle)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["kaggleId"],
          message: "Kaggle ID may only contain letters, numbers, underscores, and hyphens.",
        });
      }
    } else if (cleanKaggle && !KAGGLE_ID_REGEX.test(cleanKaggle)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["kaggleId"],
        message: "Kaggle ID may only contain letters, numbers, underscores, and hyphens.",
      });
    }
  });

export const updateTeamSchema = z
  .object({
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
    track: z.enum(["ML", "SWE"]).nullable().optional(),
    kaggleId: z
      .string()
      .trim()
      .max(60, "Kaggle ID cannot exceed 60 characters")
      .optional()
      .nullable()
      .or(z.literal("")),
    trackPreference: z.string().trim().max(100).optional().nullable(),
    isRecruiting: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    const cleanKaggle = data.kaggleId?.trim() || "";
    if (data.track === "ML" && !cleanKaggle) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["kaggleId"],
        message: "Kaggle ID is compulsory when selecting the ML track.",
      });
    } else if (cleanKaggle && !KAGGLE_ID_REGEX.test(cleanKaggle)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["kaggleId"],
        message: "Kaggle ID may only contain letters, numbers, underscores, and hyphens.",
      });
    }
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
    .min(5, "Please include a short note (at least 5 characters) explaining why you want to join.")
    .max(200, "Intro note must be 200 characters or fewer"),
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
  title?: string | null;
  avatar?: string | null;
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
