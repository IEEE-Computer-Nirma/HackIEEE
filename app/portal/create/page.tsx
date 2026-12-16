"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { PlusCircle, Upload, ArrowLeft } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  TEAM_AVATARS,
  isCustomAvatarDataUrl,
  teamAvatarSchema,
} from "@/app/lib/team-schema";
import { compressTeamAvatarFile } from "@/app/lib/avatar-compress";
import TeamAvatarBadge from "@/app/components/portal/TeamAvatarBadge";
import { usePortal } from "@/app/components/portal/PortalProvider";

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
  leaderKaggleId: z
    .string()
    .trim()
    .max(60, "Kaggle ID cannot exceed 60 characters.")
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
  const [kaggleDialogOpen, setKaggleDialogOpen] = useState(false);
  const [kaggleDraft, setKaggleDraft] = useState("");
  const [kaggleDraftError, setKaggleDraftError] = useState<string | null>(null);

  const form = useForm<CreateTeamFormValues>({
    resolver: zodResolver(createTeamFormSchema),
    defaultValues: {
      name: "",
      title: "",
      avatar: "sand-crest",
      description: "",
      trackId: "none",
      leaderKaggleId: "",
      isRecruiting: true,
      inviteEmailsRaw: "",
      inviteMessage: "",
    },
  });

  const currentAvatar = useWatch({ control: form.control, name: "avatar" });
  const selectedTrackId = useWatch({ control: form.control, name: "trackId" });
  const savedLeaderKaggle = useWatch({ control: form.control, name: "leaderKaggleId" });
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
    if (nextTrack?.requires_kaggle) {
      setKaggleDraftError(null);
      setKaggleDraft(form.getValues("leaderKaggleId") || "");
      setKaggleDialogOpen(true);
    }
  };

  const handleSaveKagglePopup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = kaggleDraft.trim();
    if (!clean) {
      setKaggleDraftError("Team Leader Kaggle ID is compulsory for this track.");
      return;
    }
    if (!/^[A-Za-z0-9_-]{1,60}$/.test(clean)) {
      setKaggleDraftError(
        "Kaggle ID may only contain letters, numbers, underscores, and hyphens."
      );
      return;
    }
    form.setValue("leaderKaggleId", clean, { shouldValidate: true });
    setKaggleDraftError(null);
    setKaggleDialogOpen(false);
    setSubmitError(null);
  };

  const onSubmit = async (values: CreateTeamFormValues) => {
    setSubmitError(null);
    if (selectedTrackObj?.requires_kaggle && !values.leaderKaggleId?.trim()) {
      setKaggleDraftError("Team Leader Kaggle ID is compulsory for the selected track.");
      setKaggleDraft("");
      setKaggleDialogOpen(true);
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
          leaderKaggleId: values.leaderKaggleId?.trim() || undefined,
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

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Create a Team</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Form a 1–4 member squad. Going solo means creating a team of 1.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/portal">
            <ArrowLeft className="h-4 w-4" />
            Back to Overview
          </Link>
        </Button>
      </div>

      {disabledReason && (
        <Alert variant="destructive">
          <AlertTitle>Cannot Create Team</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
            <span>{disabledReason}</span>
            <div className="flex gap-2">
              {team && (
                <Button asChild size="sm" variant="outline">
                  <Link href="/portal/team">Go to My Team</Link>
                </Button>
              )}
              {!team && teamJoiningOpen && !isLocked && (
                <Button asChild size="sm" variant="outline">
                  <Link href="/portal/join">Join Existing Team</Link>
                </Button>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Team Details</CardTitle>
          <CardDescription>
            Team names are unique (ignoring case). You get an automatic team code upon creation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="avatar"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Team Avatar or Compressed Logo</FormLabel>
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                        {TEAM_AVATARS.map((preset) => {
                          const selected = preset.id === field.value;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              disabled={Boolean(disabledReason) || submitting || compressing}
                              onClick={() => {
                                setCompressedLabel(null);
                                field.onChange(preset.id);
                              }}
                              className={`flex flex-col items-center justify-center gap-1 rounded-lg border p-2 cursor-pointer disabled:opacity-50 ${
                                selected
                                  ? "border-primary bg-accent ring-1 ring-ring"
                                  : "border-border hover:bg-accent/50"
                              }`}
                            >
                              <TeamAvatarBadge avatar={preset.id} size="sm" />
                              <span className="text-[10px] text-muted-foreground truncate w-full text-center">
                                {preset.label.split(" ")[0]}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <TeamAvatarBadge avatar={field.value} size="sm" />
                          <div className="text-xs min-w-0">
                            <p className="font-medium truncate">
                              {isCustomAvatar ? "Custom Compressed Logo" : "Or upload custom logo"}
                            </p>
                            <p className="text-[11px] text-muted-foreground font-mono">
                              {isCustomAvatar
                                ? `Compressed${compressedLabel ? ` to ${compressedLabel}` : " (< 12 KB)"}`
                                : "Auto-resized & WebP-compressed to a few KB"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isCustomAvatar && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setCompressedLabel(null);
                                field.onChange("sand-crest");
                              }}
                            >
                              Reset
                            </Button>
                          )}
                          <label className="inline-flex items-center gap-1.5 rounded-md border bg-background hover:bg-accent px-3 py-1.5 text-xs font-medium cursor-pointer">
                            {!compressing && <Upload className="h-3.5 w-3.5" />}
                            <span>{compressing ? "Compressing..." : "Upload Logo"}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              disabled={Boolean(disabledReason) || compressing}
                              onChange={handleFileUpload}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Team Name *</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. Arrakis Builders"
                          disabled={Boolean(disabledReason) || submitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Team Title / Tagline (Optional)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. Autonomous Routing Squad"
                          disabled={Boolean(disabledReason) || submitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Short Description *</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={3}
                        maxLength={350}
                        placeholder="Describe your idea, stack, or skills you are looking for..."
                        disabled={Boolean(disabledReason) || submitting}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Visible to solo participants browsing open teams ({field.value.length}/350).
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {trackSelectionOpen && (
                <FormField
                  control={form.control}
                  name="trackId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hackathon Track (Changeable until deadline)</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={handleTrackSelect}
                        disabled={Boolean(disabledReason) || submitting}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Decide later" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">Decide later</SelectItem>
                          {tracks.map((t) => (
                            <SelectItem key={t.id} value={t.id}>
                              {t.name} {t.requires_kaggle ? "(Leader Kaggle ID required)" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {selectedTrackObj?.requires_kaggle
                            ? "Kaggle ID is compulsory for the Team Leader and optional for teammates."
                            : "Optional now — choose SWE or ML whenever your team is ready."}
                        </span>
                        {selectedTrackObj?.requires_kaggle && (
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            className="h-auto p-0 text-xs text-[#f8cf96]"
                            onClick={() => {
                              setKaggleDraftError(null);
                              setKaggleDraft(savedLeaderKaggle || "");
                              setKaggleDialogOpen(true);
                            }}
                          >
                            {savedLeaderKaggle
                              ? `Leader Kaggle: @${savedLeaderKaggle} (Edit)`
                              : "Add Leader Kaggle ID"}
                          </Button>
                        )}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="isRecruiting"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-sm">Open to join requests</FormLabel>
                      <FormDescription className="text-xs">
                        List your team publicly so other participants can request to join.
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={Boolean(disabledReason) || submitting}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="inviteEmailsRaw"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Invite Teammates by Email (Optional, max 3)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="a@example.com, b@nirmauni.ac.in"
                          disabled={Boolean(disabledReason) || submitting}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription className="text-xs">
                        Comma-separated registration emails. Invitees must accept before joining.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="inviteMessage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Invite Message (Optional)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Join our team for HackIEEE!"
                          disabled={Boolean(disabledReason) || submitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {submitError && (
                <Alert variant="destructive">
                  <AlertTitle>Team Creation Failed</AlertTitle>
                  <AlertDescription>{submitError}</AlertDescription>
                </Alert>
              )}

              <div className="flex items-center gap-3 pt-2">
                <Button type="submit" disabled={Boolean(disabledReason) || submitting}>
                  {!submitting && <PlusCircle className="h-4 w-4" />}
                  {submitting ? "Creating Team..." : "Create Team"}
                </Button>
                {disabledReason && (
                  <span className="text-xs text-muted-foreground">{disabledReason}</span>
                )}
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Dialog open={kaggleDialogOpen} onOpenChange={setKaggleDialogOpen}>
        <DialogContent className="portal-dune sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Leader Kaggle ID for {selectedTrackObj?.name || "Selected Track"}
            </DialogTitle>
            <DialogDescription>
              A Kaggle username is <strong>compulsory for the Team Leader</strong> and{" "}
              <strong>optional for teammates</strong> joining later.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveKagglePopup} className="space-y-4">
            {kaggleDraftError && (
              <Alert variant="destructive">
                <AlertDescription>{kaggleDraftError}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="create-leader-kaggle">
                Team Leader Kaggle ID ({participant.full_name}) *
              </Label>
              <Input
                id="create-leader-kaggle"
                required
                placeholder="e.g. priyansh_ml"
                maxLength={60}
                value={kaggleDraft}
                onChange={(e) => setKaggleDraft(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setKaggleDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Kaggle ID</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
