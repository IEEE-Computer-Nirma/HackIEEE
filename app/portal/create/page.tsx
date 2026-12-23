"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Check,
  Clock,
  Code2,
  Compass,
  HeartPulse,
  ImageUp,
  Leaf,
  Lock,
  TrendingUp,
} from "lucide-react";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  DEV_TRACK_THEMES,
  DEV_TRACK_THEME_DETAILS,
  SWE_THEME_REQUIRED_ERROR,
  TEAM_AVATARS,
  isCustomAvatarDataUrl,
  teamAvatarSchema,
  type DevTrackTheme,
} from "@/app/lib/team-schema";
import { compressTeamAvatarFile } from "@/app/lib/avatar-compress";
import TeamAvatarBadge from "@/app/components/portal/TeamAvatarBadge";
import { usePortal } from "@/app/components/portal/PortalProvider";
import { FIELD_CLASS, TEXTAREA_CLASS } from "@/app/components/portal/form-styles";
import { cn } from "@/lib/utils";

const LABEL_CLASS = "text-[13px] font-medium text-[#d9c7a8]";

const THEME_ICONS: Record<DevTrackTheme, { icon: typeof HeartPulse; tone: string }> = {
  healthcare: { icon: HeartPulse, tone: "text-rose-300" },
  sustainability: { icon: Leaf, tone: "text-emerald-300" },
  fintech: { icon: TrendingUp, tone: "text-sky-300" },
};

/** Card copy per track. Wording follows the Portal Guide's "Build your project" step. */
function describeTrack(track: { slug: string; name: string; description: string; requires_kaggle: boolean }) {
  const slug = track.slug.toLowerCase();
  if (track.requires_kaggle || slug === "ml") {
    return {
      kicker: "ML",
      name: "Machine Learning",
      description: "Compete in the HackIEEE ML challenge. Everything is built and scored on Kaggle.",
      tag: "Kaggle ID needed",
      icon: BrainCircuit,
    };
  }
  if (slug === "swe") {
    return {
      kicker: "SWE",
      name: "Software Engineering",
      description: "Build a working product in a public GitHub repo and submit it on the portal from 3 January.",
      tag: "Pick 1 of 3 themes",
      icon: Code2,
    };
  }
  return {
    kicker: track.slug.toUpperCase(),
    name: track.name.split("—").pop()?.trim() || track.name,
    description: track.description,
    tag: "",
    icon: Compass,
  };
}

function StepCard({
  step,
  title,
  description,
  aside,
  children,
}: {
  step: number;
  title: string;
  description: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card">
      <div className="flex items-start gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#f8cf96]/35 bg-[#f8cf96]/10 font-mono text-xs text-[#f8cf96]"
          aria-hidden="true"
        >
          {step}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-[#8f7f66]">{description}</p>
        </div>
        {aside}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

function OptionalTag() {
  return (
    <span className="shrink-0 text-[11px] leading-4 text-[#8f7f66]">Optional</span>
  );
}

function ReadinessRow({ done, label, optional }: { done: boolean; label: string; optional?: boolean }) {
  return (
    <li className="flex items-center gap-2.5 text-[13px]">
      <span
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
          done ? "border-[#f8cf96] bg-[#f8cf96] text-[#1e140a]" : "border-[#4d3d28]"
        )}
        aria-hidden="true"
      >
        {done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
      </span>
      <span className={done ? "text-[#d9c7a8]" : "text-[#8f7f66]"}>{label}</span>
      {optional && <span className="text-xs text-[#6f604b]">optional</span>}
      <span className="sr-only">{done ? "(done)" : "(not yet)"}</span>
    </li>
  );
}

const createTeamFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters.")
    .max(50, "Team name cannot exceed 50 characters.")
    .regex(
      /^[A-Za-z0-9\s\-_&.+]+$/,
      "Team name may only contain letters, numbers, spaces, and - _ & . +"
    ),
  title: z.string().trim().max(80, "Title cannot exceed 80 characters.").optional(),
  avatar: teamAvatarSchema,
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters.")
    .max(350, "Description cannot exceed 350 characters."),
  trackId: z.string(),
  devTheme: z.enum(DEV_TRACK_THEMES).optional(),
  leaderKaggleId: z
    .string()
    .trim()
    .max(60, "Kaggle ID cannot exceed 60 characters.")
    .regex(/^[A-Za-z0-9_-]*$/, "Kaggle ID may only contain letters, numbers, underscores, and hyphens.")
    .optional(),
  isRecruiting: z.boolean(),
  inviteEmailsRaw: z.string().optional(),
  inviteMessage: z.string().trim().max(300, "Message cannot exceed 300 characters.").optional(),
});

type CreateTeamFormValues = z.infer<typeof createTeamFormSchema>;

export default function CreateTeamPage() {
  const router = useRouter();
  const { portalData, refreshAll } = usePortal();
  const [compressing, setCompressing] = useState(false);
  const [compressedLabel, setCompressedLabel] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<CreateTeamFormValues>({
    resolver: zodResolver(createTeamFormSchema),
    defaultValues: {
      name: "",
      title: "",
      avatar: "sand-crest",
      description: "",
      trackId: "none",
      devTheme: undefined,
      leaderKaggleId: "",
      isRecruiting: true,
      inviteEmailsRaw: "",
      inviteMessage: "",
    },
  });

  const currentAvatar = useWatch({ control: form.control, name: "avatar" });
  const selectedTrackId = useWatch({ control: form.control, name: "trackId" });
  const savedLeaderKaggle = useWatch({ control: form.control, name: "leaderKaggleId" });
  const watchedName = useWatch({ control: form.control, name: "name" });
  const watchedTitle = useWatch({ control: form.control, name: "title" });
  const watchedDescription = useWatch({ control: form.control, name: "description" });
  const watchedRecruiting = useWatch({ control: form.control, name: "isRecruiting" });
  const watchedInvites = useWatch({ control: form.control, name: "inviteEmailsRaw" });
  const selectedTheme = useWatch({ control: form.control, name: "devTheme" });
  const isCustomAvatar = isCustomAvatarDataUrl(currentAvatar);
  const submitting = form.formState.isSubmitting;

  if (!portalData) return null;

  const { participant, team, tracks, timeline, flags } = portalData;
  const selectedTrackObj =
    selectedTrackId !== "none" ? tracks.find((t) => t.id === selectedTrackId) ?? null : null;
  const isLocked = timeline.teamFormationLocked;
  const teamCreationOpen = flags?.teamCreationOpen ?? true;
  const teamJoiningOpen = flags?.teamJoiningOpen ?? true;
  const trackSelectionOpen = flags?.trackSelectionOpen ?? true;
  const disabledReason = team
    ? "You already belong to a team. Leave or disband your current team first."
    : isLocked
      ? "Team creation is disabled because team lock is active."
      : !teamCreationOpen
        ? "Team creation is currently closed."
        : null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCompressing(true);
    try {
      const { dataUrl, byteSize } = await compressTeamAvatarFile(file);
      form.setValue("avatar", dataUrl, { shouldValidate: true });
      setCompressedLabel(`${(byteSize / 1024).toFixed(1)} KB`);
      toast.success(`Logo compressed to ${(byteSize / 1024).toFixed(1)} KB.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to compress image.");
    } finally {
      setCompressing(false);
    }
  };

  const handleTrackSelect = (nextTrackId: string) => {
    form.setValue("trackId", nextTrackId, { shouldValidate: true });
    const nextTrack = tracks.find((t) => t.id === nextTrackId);
    if (!nextTrack || nextTrack.requires_kaggle) {
      form.setValue("devTheme", undefined);
    }
    form.clearErrors(["devTheme", "leaderKaggleId"]);
    setSubmitError(null);
  };

  const onSubmit = async (values: CreateTeamFormValues) => {
    setSubmitError(null);
    if (selectedTrackObj?.requires_kaggle && !values.leaderKaggleId?.trim()) {
      form.setError("leaderKaggleId", {
        message: "The team leader's Kaggle ID is required for the ML challenge.",
      });
      document.getElementById("track-details")?.scrollIntoView({ block: "center" });
      return;
    }
    if (selectedTrackObj && !selectedTrackObj.requires_kaggle && !values.devTheme) {
      form.setError("devTheme", { message: SWE_THEME_REQUIRED_ERROR });
      document.getElementById("track-details")?.scrollIntoView({ block: "center" });
      return;
    }

    const inviteEmails = (values.inviteEmailsRaw || "")
      .split(/[\s,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name,
          title: values.title || null,
          avatar: values.avatar,
          description: values.description,
          trackId: values.trackId !== "none" ? values.trackId : null,
          devTheme:
            selectedTrackObj && !selectedTrackObj.requires_kaggle ? values.devTheme ?? null : null,
          leaderKaggleId: selectedTrackObj?.requires_kaggle
            ? values.leaderKaggleId?.trim() || undefined
            : undefined,
          isRecruiting: values.isRecruiting,
          inviteEmails,
          inviteMessage: values.inviteMessage || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not create team.");
      }

      toast.success(`Team "${values.name}" (${json.teamCode}) created.`);
      await refreshAll();
      router.push("/portal/team");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create team.";
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  const formDisabled = Boolean(disabledReason) || submitting;
  const maxTeamSize = portalData.portalConfig?.maxTeamSize ?? 4;
  const maxInvites = Math.max(0, maxTeamSize - 1);
  const inviteCount = (watchedInvites || "")
    .split(/[\s,;]+/)
    .map((v) => v.trim())
    .filter(Boolean).length;
  const nameReady = (watchedName || "").trim().length >= 2;
  const pitchReady = (watchedDescription || "").trim().length >= 10;
  const kaggleReady = !selectedTrackObj?.requires_kaggle || Boolean(savedLeaderKaggle?.trim());
  const isSweSelected = Boolean(selectedTrackObj && !selectedTrackObj.requires_kaggle);
  const themeReady = !isSweSelected || Boolean(selectedTheme);
  const trackReady = Boolean(selectedTrackObj) && kaggleReady && themeReady;
  const trackRowLabel = !selectedTrackObj
    ? "Track"
    : selectedTrackObj.requires_kaggle
      ? kaggleReady ? "Track: ML" : "Track: Kaggle ID needed"
      : selectedTheme
        ? "Track: SWE theme chosen"
        : "Track: choose a SWE theme";
  const trackOptions = [
    ...tracks.map((t) => ({ ...describeTrack(t), id: t.id, requires_kaggle: t.requires_kaggle })),
    {
      id: "none",
      kicker: "Later",
      name: "Decide later",
      description: "Form your team now and choose a track from the Tracks page when you are ready.",
      tag: "Reminded at sign-in",
      icon: Compass,
      requires_kaggle: false,
    },
  ];
  let stepNumber = 0;
  const nextStep = () => ++stepNumber;

  return (
    <div className="space-y-8">
      <header>
        <Link
          href="/portal"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8f7f66] hover:text-[#f8cf96]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Overview
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Create a team</h1>
        <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">
          Teams have 1–{maxTeamSize} members. Going solo means creating a team of 1. You become the
          team leader and get a team code as soon as it is created.
        </p>
      </header>

      {disabledReason && (
        <div
          role="status"
          className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:p-5"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#e2822f]/35 bg-[#e2822f]/10 text-[#e2822f]">
            {team ? <Check className="h-4 w-4" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">
              {team ? "You are already on a team" : "Team creation is unavailable"}
            </p>
            <p className="mt-0.5 text-[13px] text-[#bfa988]">{disabledReason}</p>
          </div>
          {team ? (
            <Button asChild size="sm" variant="outline" className="h-9 rounded-lg">
              <Link href="/portal/team">
                Go to my team
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          ) : (
            teamJoiningOpen &&
            !isLocked && (
              <Button asChild size="sm" variant="outline" className="h-9 rounded-lg">
                <Link href="/portal/join">
                  Join an existing team
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            )
          )}
        </div>
      )}

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]"
        >
          <div className="min-w-0 space-y-4">
            <StepCard step={nextStep()} title="Identity" description="Your emblem, name and tagline in the team directory.">
              <div className="space-y-6">
                <FormField
                  control={form.control}
                  name="avatar"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel className={LABEL_CLASS}>Emblem</FormLabel>
                      <div role="radiogroup" aria-label="Team emblem" className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                        {TEAM_AVATARS.map((preset) => {
                          const selected = preset.id === field.value;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              aria-label={preset.label}
                              title={preset.label}
                              disabled={formDisabled || compressing}
                              onClick={() => {
                                setCompressedLabel(null);
                                field.onChange(preset.id);
                              }}
                              className={cn(
                                "relative flex aspect-square items-center justify-center rounded-xl border transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                                selected
                                  ? "border-[#f8cf96] bg-[#f8cf96]/10"
                                  : "border-[#2c2217] bg-[#130d09] hover:border-[#4d3d28]"
                              )}
                            >
                              <TeamAvatarBadge avatar={preset.id} size="md" />
                              {selected && (
                                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#f8cf96] text-[#1e140a]">
                                  <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-col gap-3 rounded-xl border border-dashed border-[#3d301f] bg-[#130d09] p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                          {isCustomAvatar ? (
                            <TeamAvatarBadge avatar={field.value} size="md" />
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#3d301f] text-[#8f7f66]">
                              <ImageUp className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-foreground">
                              {isCustomAvatar ? "Custom logo" : "Or upload your own logo"}
                            </p>
                            <p className="text-xs text-[#8f7f66]">
                              {isCustomAvatar
                                ? `Compressed${compressedLabel ? ` to ${compressedLabel}` : " (under 12 KB)"}`
                                : "PNG, JPG or WebP. Resized and compressed to a few KB."}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isCustomAvatar && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-8 rounded-lg text-[#bfa988]"
                              onClick={() => {
                                setCompressedLabel(null);
                                field.onChange("sand-crest");
                              }}
                            >
                              Remove
                            </Button>
                          )}
                          <label
                            className={cn(
                              "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#3d301f] bg-[#18110c] px-3 text-xs font-medium text-foreground hover:border-[#4d3d28] focus-within:ring-2 focus-within:ring-ring",
                              (formDisabled || compressing) && "pointer-events-none opacity-50"
                            )}
                          >
                            <ImageUp className="h-3.5 w-3.5" aria-hidden="true" />
                            {compressing ? "Compressing..." : isCustomAvatar ? "Replace" : "Upload"}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              disabled={formDisabled || compressing}
                              onChange={handleFileUpload}
                              className="sr-only"
                            />
                          </label>
                        </div>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <div className="flex h-5 items-center justify-between gap-2">
                          <FormLabel className={LABEL_CLASS}>Team name</FormLabel>
                          <span className="font-mono text-[11px] text-[#8f7f66]">{field.value.length}/50</span>
                        </div>
                        <FormControl>
                          <Input placeholder="e.g. Arrakis Builders" maxLength={50} disabled={formDisabled} className={FIELD_CLASS} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <div className="flex h-5 items-center justify-between gap-2">
                          <FormLabel className={LABEL_CLASS}>Tagline</FormLabel>
                          <OptionalTag />
                        </div>
                        <FormControl>
                          <Input placeholder="e.g. Autonomous Routing Squad" maxLength={80} disabled={formDisabled} className={FIELD_CLASS} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <p className="text-xs text-[#8f7f66]">
                  Names must be unique (ignoring case) and may use letters, numbers, spaces and - _ &amp; . +
                </p>
              </div>
            </StepCard>

            <StepCard step={nextStep()} title="Pitch" description="Participants browsing open teams read this before asking to join.">
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <div className="flex h-5 items-center justify-between gap-2">
                      <FormLabel className={LABEL_CLASS}>Short description</FormLabel>
                      <span className="font-mono text-[11px] text-[#8f7f66]">{field.value.length}/350</span>
                    </div>
                    <FormControl>
                      <Textarea
                        rows={4}
                        maxLength={350}
                        placeholder="Your idea, the stack you like, and the skills you are looking for..."
                        disabled={formDisabled}
                        className={TEXTAREA_CLASS}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </StepCard>

            {trackSelectionOpen && (
              <StepCard
                step={nextStep()}
                title="Track"
                description="Pick what your team will build. You can switch until organizers lock teams."
              >
                <FormField
                  control={form.control}
                  name="trackId"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <div role="radiogroup" aria-label="Hackathon track" className="grid gap-3 md:grid-cols-3">
                        {trackOptions.map((option) => {
                          const selected = field.value === option.id;
                          const OptionIcon = option.icon;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              disabled={formDisabled}
                              onClick={() => handleTrackSelect(option.id)}
                              className={cn(
                                "flex h-full flex-col rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                                selected
                                  ? "border-[#f8cf96] bg-[#f8cf96]/[0.07]"
                                  : "border-[#2c2217] bg-[#130d09] hover:border-[#4d3d28]"
                              )}
                            >
                              <span className="flex items-start justify-between gap-2">
                                <span
                                  className={cn(
                                    "flex h-9 w-9 items-center justify-center rounded-lg border",
                                    option.id === "none"
                                      ? "border-[#3d301f] bg-[#18110c] text-[#bfa988]"
                                      : "border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]"
                                  )}
                                  aria-hidden="true"
                                >
                                  <OptionIcon className="h-4 w-4" />
                                </span>
                                <span
                                  className={cn(
                                    "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                                    selected ? "border-[#f8cf96] bg-[#f8cf96] text-[#1e140a]" : "border-[#4d3d28]"
                                  )}
                                  aria-hidden="true"
                                >
                                  {selected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                                </span>
                              </span>
                              <span className="mt-4 font-mono text-[11px] uppercase tracking-wider text-[#8f7f66]">
                                {option.kicker}
                              </span>
                              <span className="mt-0.5 text-sm font-semibold text-foreground">{option.name}</span>
                              <span className="mt-1.5 text-xs leading-relaxed text-[#8f7f66]">{option.description}</span>
                              {option.tag && (
                                <span className="mt-auto pt-4">
                                  <span className="inline-flex rounded-md border border-[#e2822f]/30 bg-[#e2822f]/10 px-2 py-0.5 text-[11px] font-medium text-[#f0a868]">
                                    {option.tag}
                                  </span>
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </FormItem>
                  )}
                />

                {selectedTrackObj?.requires_kaggle && (
                  <div id="track-details" className="mt-4 rounded-xl border border-[#3d301f] bg-[#130d09] p-4">
                    <FormField
                      control={form.control}
                      name="leaderKaggleId"
                      render={({ field }) => (
                        <FormItem className="space-y-2">
                          <div className="flex h-5 items-center justify-between gap-2">
                            <FormLabel className={LABEL_CLASS}>Your Kaggle ID (team leader)</FormLabel>
                            <span className="text-[11px] text-[#f0a868]">Required</span>
                          </div>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-[#6f604b]">
                              @
                            </span>
                            <FormControl>
                              <Input
                                placeholder="your_kaggle_username"
                                maxLength={60}
                                autoComplete="off"
                                spellCheck={false}
                                disabled={formDisabled}
                                className={cn(FIELD_CLASS, "pl-7 font-mono")}
                                {...field}
                                value={field.value ?? ""}
                              />
                            </FormControl>
                          </div>
                          <p className="text-xs text-[#8f7f66]">
                            The name after kaggle.com/ in your profile link. Once the team is created, you prove it is
                            yours on the Tracks page. Teammates verify their own.
                          </p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {isSweSelected && (
                  <FormField
                    control={form.control}
                    name="devTheme"
                    render={({ field: themeField, fieldState }) => (
                      <div
                        id="track-details"
                        className={cn(
                          "mt-4 rounded-xl border bg-[#130d09] p-4",
                          fieldState.error ? "border-[#f4a58c]/60" : "border-[#3d301f]"
                        )}
                      >
                        <div className="flex h-5 items-center justify-between gap-2">
                          <p className="text-[13px] font-medium text-[#d9c7a8]">Choose your SWE theme</p>
                          <span className="text-[11px] text-[#f0a868]">Required</span>
                        </div>
                        <p className="mt-1 text-xs text-[#8f7f66]">
                          Your team builds and submits for one theme. You can switch it until teams lock.
                        </p>
                        <div role="radiogroup" aria-label="SWE theme" className="mt-3 grid gap-2">
                          {DEV_TRACK_THEMES.map((themeId) => {
                            const details = DEV_TRACK_THEME_DETAILS[themeId];
                            const { icon: ThemeIcon, tone } = THEME_ICONS[themeId];
                            const themeSelected = themeField.value === themeId;
                            return (
                              <button
                                key={themeId}
                                type="button"
                                role="radio"
                                aria-checked={themeSelected}
                                disabled={formDisabled}
                                onClick={() => {
                                  themeField.onChange(themeId);
                                  form.clearErrors("devTheme");
                                }}
                                className={cn(
                                  "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                                  themeSelected
                                    ? "border-[#f8cf96] bg-[#f8cf96]/[0.07]"
                                    : "border-[#2c2217] bg-[#0d0b07] hover:border-[#4d3d28]"
                                )}
                              >
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#3d301f] bg-[#18110c]">
                                  <ThemeIcon className={cn("h-4 w-4", tone)} aria-hidden="true" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[13px] font-medium text-foreground">{details.title}</span>
                                  <span className="mt-0.5 block text-xs leading-relaxed text-[#8f7f66]">{details.summary}</span>
                                </span>
                                <span
                                  className={cn(
                                    "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                                    themeSelected ? "border-[#f8cf96] bg-[#f8cf96] text-[#1e140a]" : "border-[#4d3d28]"
                                  )}
                                  aria-hidden="true"
                                >
                                  {themeSelected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        {fieldState.error && (
                          <p role="alert" className="mt-2 text-xs text-[#f4a58c]">
                            {fieldState.error.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                )}

                {selectedTrackId === "none" && (
                  <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-[#8f7f66]">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    No track yet. We will remind your team each time you sign in until a track is picked.
                  </p>
                )}
              </StepCard>
            )}

            <StepCard step={nextStep()} title="Teammates" description="Fill seats now, or let people find you in the directory.">
              <div className="space-y-5">
                <FormField
                  control={form.control}
                  name="isRecruiting"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4 space-y-0 rounded-xl border border-[#2c2217] bg-[#130d09] p-4">
                      <div className="min-w-0">
                        <FormLabel className="text-sm font-medium text-foreground">Open to join requests</FormLabel>
                        <p className="mt-0.5 text-xs text-[#8f7f66]">
                          List your team in the directory so other participants can ask to join.
                        </p>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} disabled={formDisabled} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="inviteEmailsRaw"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <div className="flex h-5 items-center justify-between gap-2">
                          <FormLabel className={LABEL_CLASS}>Invite by email</FormLabel>
                          <span
                            className={cn(
                              "font-mono text-[11px]",
                              inviteCount > maxInvites ? "text-[#f4a58c]" : "text-[#8f7f66]"
                            )}
                          >
                            {inviteCount}/{maxInvites}
                          </span>
                        </div>
                        <FormControl>
                          <Input placeholder="a@example.com, b@nirmauni.ac.in" disabled={formDisabled} className={FIELD_CLASS} {...field} />
                        </FormControl>
                        <p className="text-xs text-[#8f7f66]">
                          Registration emails, comma-separated. Invitees accept before joining.
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="inviteMessage"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <div className="flex h-5 items-center justify-between gap-2">
                          <FormLabel className={LABEL_CLASS}>Invite message</FormLabel>
                          <OptionalTag />
                        </div>
                        <FormControl>
                          <Input placeholder="Join our team for HackIEEE!" maxLength={300} disabled={formDisabled} className={FIELD_CLASS} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </StepCard>
          </div>

          {/* Live preview + create action */}
          <aside className="space-y-4 lg:sticky lg:top-6">
            <div>
              <p className="mb-2 text-xs font-medium text-[#8f7f66]">Directory preview</p>
              <div className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-start gap-3">
                  <TeamAvatarBadge avatar={currentAvatar} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-base font-semibold", nameReady ? "text-foreground" : "text-[#6f604b]")}>
                      {nameReady ? watchedName : "Your team name"}
                    </p>
                    {watchedTitle?.trim() && (
                      <p className="truncate text-xs text-[#bfa988]">{watchedTitle}</p>
                    )}
                    <p className="mt-0.5 truncate text-xs text-[#8f7f66]">
                      Leader: <span className="text-foreground">{participant.full_name}</span>
                    </p>
                  </div>
                </div>

                {selectedTrackObj && (
                  <p className="mt-3 font-mono text-[11px] text-[#e2822f]">
                    {describeTrack(selectedTrackObj).name}
                    {isSweSelected && selectedTheme && ` · ${DEV_TRACK_THEME_DETAILS[selectedTheme].title}`}
                  </p>
                )}
                <p className={cn("mt-3 line-clamp-4 text-xs leading-relaxed", pitchReady ? "text-[#bfa988]" : "text-[#6f604b]")}>
                  {pitchReady ? watchedDescription : "Your pitch appears here."}
                </p>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#2c2217] pt-3">
                  <span className="font-mono text-[11px] text-[#8f7f66]">1/{maxTeamSize} members</span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-[11px] font-medium",
                      watchedRecruiting ? "text-[#8fcf9a]" : "text-[#8f7f66]"
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", watchedRecruiting ? "bg-[#8fcf9a]" : "bg-[#6f604b]")} aria-hidden="true" />
                    {watchedRecruiting ? "Listed, open to requests" : "Not listed"}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <ul className="space-y-2.5">
                <ReadinessRow done={nameReady} label="Team name" />
                <ReadinessRow done={pitchReady} label="Pitch, 10+ characters" />
                <ReadinessRow done={trackReady} label={trackRowLabel} optional={!selectedTrackObj} />
              </ul>

              {submitError && (
                <p role="alert" className="mt-4 flex items-start gap-2 text-[13px] text-[#f4a58c]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {submitError}
                </p>
              )}

              <Button
                type="submit"
                disabled={formDisabled}
                className="mt-5 h-10 w-full rounded-lg"
              >
                {submitting ? "Creating team..." : "Create team"}
              </Button>
              <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-[#8f7f66]">
                <Clock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                Roster, details and track stay editable until organizers lock teams.
              </p>
            </div>
          </aside>
        </form>
      </Form>

    </div>
  );
}
