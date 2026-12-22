"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crown,
  Inbox,
  Lock,
  Mail,
  Send,
  UserPlus,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { usePortal } from "@/app/components/portal/PortalProvider";
import ParticipantProfileDialog from "@/app/components/portal/ParticipantProfileDialog";
import { DANGER_BUTTON_CLASS, FIELD_CLASS, TEXTAREA_CLASS } from "@/app/components/portal/form-styles";
import type { ParticipantProfileSummary } from "@/app/components/portal/types";
import { cn } from "@/lib/utils";

const inviteFormSchema = z.object({
  inviteeEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid teammate email address"),
  message: z
    .string()
    .trim()
    .max(300, "Message must be 300 characters or fewer")
    .optional(),
});

type InviteFormValues = z.infer<typeof inviteFormSchema>;

const LABEL_CLASS = "text-[13px] font-medium text-[#d9c7a8]";

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "?"
  );
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-2xl border border-border bg-card", className)}>{children}</section>;
}

function CardHeader({
  title,
  description,
  aside,
}: {
  title: string;
  description?: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && (
          <p className="mt-0.5 text-[13px] leading-relaxed text-[#8f7f66]">{description}</p>
        )}
      </div>
      {aside}
    </div>
  );
}

function CountPill({ value, tone = "neutral" }: { value: number; tone?: "neutral" | "accent" }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border px-2 font-mono text-[11px]",
        tone === "accent" && value > 0
          ? "border-[#e2822f]/40 bg-[#e2822f]/10 text-[#f0a868]"
          : "border-[#3d301f] text-[#8f7f66]"
      )}
    >
      {value}
    </span>
  );
}

function InitialsTile({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl border border-[#3d301f] bg-[#1d150e] font-semibold text-[#f8cf96]",
        size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-xs"
      )}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

function StatTile({
  label,
  value,
  hint,
  children,
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-card p-3 sm:p-5">
      <p className="truncate text-[11px] text-[#8f7f66] sm:text-xs">{label}</p>
      <p className="mt-1 font-mono text-lg text-foreground sm:mt-1.5 sm:text-xl">{value}</p>
      {children}
      <p className="mt-2 hidden text-xs text-[#8f7f66] sm:block">{hint}</p>
    </div>
  );
}

function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  danger = false,
  busyLabel,
  busy,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  busyLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="portal-dune sm:max-w-md">
        <div className="pr-6">
          <DialogTitle className="text-base font-semibold">{title}</DialogTitle>
          <DialogDescription className="mt-1.5 text-[13px] leading-relaxed text-[#bfa988]">
            {description}
          </DialogDescription>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            className="h-9 rounded-lg"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Keep
          </Button>
          <Button
            type="button"
            className={cn("h-9 rounded-lg", danger && "border border-red-500/50 bg-red-500/90 text-white hover:bg-red-500")}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? busyLabel || "Working..." : confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function LeaderConsolePage() {
  const router = useRouter();
  const { portalData, respondToInvite, refreshAll, patchPortalData } = usePortal();

  const [rejectTarget, setRejectTarget] = useState<{
    id: string;
    label: string;
    action: "decline" | "revoke";
  } | null>(null);
  const [newLeaderId, setNewLeaderId] = useState<string>("");
  const [transferConfirmOpen, setTransferConfirmOpen] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [inspectedProfile, setInspectedProfile] = useState<ParticipantProfileSummary | null>(null);

  const form = useForm<InviteFormValues>({
    resolver: zodResolver(inviteFormSchema),
    defaultValues: { inviteeEmail: "", message: "" },
  });
  const inviteNote = useWatch({ control: form.control, name: "message" });

  if (!portalData) return null;

  const { team, timeline, flags } = portalData;
  const isLocked = timeline.teamFormationLocked;
  const teamJoiningOpen = flags?.teamJoiningOpen ?? true;
  const joiningBlocked = isLocked || !teamJoiningOpen;

  if (!team || team.myRole !== "leader") {
    return (
      <div className="space-y-8">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Leader console</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Join requests, teammate invites and leadership handover live here.
          </p>
        </header>
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]">
            <Crown className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">Only the team leader can use this page</p>
            <p className="mt-0.5 text-[13px] text-[#bfa988]">
              {team
                ? `You are a member of ${team.name}. ${team.leader_name} leads the team and manages requests and invites.`
                : "Create a team to become its leader and unlock these controls."}
            </p>
          </div>
          <Button asChild variant="outline" className="h-9 rounded-lg">
            <Link href={team ? "/portal/team" : "/portal/create"}>
              {team ? "Go to my team" : "Create a team"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </Card>
      </div>
    );
  }

  const seatsLeft = Math.max(0, team.max_members - team.member_count);
  const isFull = seatsLeft === 0;
  const otherMembers = team.members.filter((m) => m.role !== "leader" && m.registrations);
  const requests = team.incomingJoinRequests;
  const invites = team.outgoingInvites;
  const inviteDisabled = joiningBlocked || isFull || form.formState.isSubmitting;

  const removeInviteLocally = (id: string) =>
    patchPortalData((data) =>
      data.team
        ? {
            ...data,
            team: {
              ...data.team,
              incomingJoinRequests: data.team.incomingJoinRequests.filter((r) => r.id !== id),
              outgoingInvites: data.team.outgoingInvites.filter((i) => i.id !== id),
            },
          }
        : data
    );

  const handleSendInvite = async (values: InviteFormValues) => {
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not process invitation.");
      }
      // Same message regardless of registration status (no email enumeration)
      toast.success(
        json.message ||
          "If that email belongs to an eligible HackIEEE participant, an invitation has been queued."
      );
      form.reset({ inviteeEmail: "", message: "" });
      void refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to send invite.");
    }
  };

  const handleAcceptRequest = (id: string) => {
    patchPortalData((data) =>
      data.team
        ? {
            ...data,
            team: {
              ...data.team,
              member_count: Math.min(data.team.max_members, data.team.member_count + 1),
              incomingJoinRequests: data.team.incomingJoinRequests.filter((r) => r.id !== id),
            },
          }
        : data
    );
    void respondToInvite(id, "accept").then((ok) => {
      if (!ok) void refreshAll();
    });
  };

  const handleConfirmRejectOrRevoke = () => {
    if (!rejectTarget) return;
    const { id, action } = rejectTarget;
    setRejectTarget(null);
    removeInviteLocally(id);
    void respondToInvite(id, action).then((ok) => {
      if (!ok) void refreshAll();
    });
  };

  const handleConfirmTransfer = async () => {
    if (!newLeaderId) return;
    const nextLeaderRowId = Number(newLeaderId);
    const nextLeader = otherMembers.find((m) => m.registration_row_id === nextLeaderRowId);
    const nextLeaderName = nextLeader?.registrations?.full_name || "your teammate";
    setTransferring(true);
    try {
      const res = await fetch(`/api/teams/${team.id}/transfer-leader`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newLeaderRegistrationRowId: nextLeaderRowId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not transfer leadership.");
      }
      // Reflect the new roles instantly, then confirm with the server in the background.
      patchPortalData((data) =>
        data.team
          ? {
              ...data,
              team: {
                ...data.team,
                myRole: "member",
                leader_registration_row_id: nextLeaderRowId,
                leader_name: nextLeader?.registrations?.full_name || data.team.leader_name,
                leader_university: nextLeader?.registrations?.university || data.team.leader_university,
                members: data.team.members.map((m) => ({
                  ...m,
                  role: m.registration_row_id === nextLeaderRowId ? "leader" : "member",
                })),
                incomingJoinRequests: [],
                outgoingInvites: [],
              },
            }
          : data
      );
      setTransferConfirmOpen(false);
      toast.success(`${nextLeaderName} is now the team leader.`);
      router.replace("/portal/team");
      void refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Leadership transfer failed.");
    } finally {
      setTransferring(false);
    }
  };

  const selectedLeaderName =
    otherMembers.find((m) => String(m.registration_row_id) === newLeaderId)?.registrations?.full_name ||
    "this teammate";

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link
            href="/portal/team"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8f7f66] hover:text-[#f8cf96]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            My team
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">Leader console</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <span className="text-foreground">{team.name}</span>
            <span className="font-mono text-[#8f7f66]"> · {team.team_code}</span>
            <span> · Review requests, invite teammates and hand over leadership.</span>
          </p>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <StatTile
          label="Members"
          value={`${team.member_count}/${team.max_members}`}
          hint={isFull ? "Team is full" : `${seatsLeft} seat${seatsLeft === 1 ? "" : "s"} left`}
        >
          <div className="mt-2.5 flex gap-1" aria-hidden="true">
            {Array.from({ length: team.max_members }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  i < team.member_count ? "bg-[#f8cf96]" : "bg-[#2c2217]"
                )}
              />
            ))}
          </div>
        </StatTile>
        <StatTile
          label="Join requests"
          value={requests.length}
          hint={requests.length ? "Waiting for your decision" : "Nothing to review"}
        />
        <StatTile
          label="Invites sent"
          value={invites.length}
          hint={invites.length ? "Waiting for teammates to accept" : "No pending invites"}
        />
      </div>

      {joiningBlocked && (
        <div
          role="status"
          className="flex items-start gap-4 rounded-2xl border border-border bg-card p-4 sm:items-center sm:p-5"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#e2822f]/35 bg-[#e2822f]/10 text-[#e2822f]">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {isLocked ? "Roster changes are locked" : "Invites and join requests are closed"}
            </p>
            <p className="mt-0.5 text-[13px] text-[#bfa988]">
              {isLocked
                ? "Requests, invites and leadership transfers are frozen by the organizers."
                : "Organizers have paused team joining. You can still review what is pending."}
            </p>
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {/* Join requests */}
          <Card>
            <CardHeader
              title="Join requests"
              description="Open an applicant's name to see their verified profile before you decide."
              aside={<CountPill value={requests.length} tone="accent" />}
            />
            <div className="p-5 sm:p-6">
              {requests.length === 0 ? (
                <div className="flex items-start gap-4 rounded-xl border border-dashed border-[#3d301f] bg-[#130d09] p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#3d301f] text-[#8f7f66]">
                    <Inbox className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-foreground">No requests right now</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#8f7f66]">
                      {team.is_recruiting
                        ? "Your team is listed in the directory. New requests appear here as soon as they are sent."
                        : "Your team is not listed in the directory. Turn on join requests from My Team to receive them."}
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="space-y-3">
                  {requests.map((req) => {
                    const name = req.requester?.full_name || "Participant";
                    return (
                      <li key={req.id} className="rounded-xl border border-[#2c2217] bg-[#130d09] p-4">
                        <div className="flex items-start gap-3">
                          <InitialsTile name={name} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                              <button
                                type="button"
                                disabled={!req.requester}
                                onClick={() => req.requester && setInspectedProfile(req.requester)}
                                className="text-left text-sm font-semibold text-[#f8cf96] hover:underline disabled:cursor-default disabled:no-underline"
                              >
                                {name}
                              </button>
                              <span className="font-mono text-[11px] text-[#8f7f66]">
                                {req.requester?.registration_id}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#bfa988]">
                              {[req.requester?.university, req.requester?.branch].filter(Boolean).join(" · ")}
                            </p>
                            {req.message && (
                              <p className="mt-3 rounded-lg bg-[#0d0b07] px-3 py-2 text-xs leading-relaxed text-[#bfa988]">
                                {req.message}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-[#6f604b]">
                            Requested {formatShortDate(req.created_at)}
                          </span>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className={`h-8 rounded-lg ${DANGER_BUTTON_CLASS}`}
                              disabled={isLocked}
                              onClick={() =>
                                setRejectTarget({ id: req.id, label: name, action: "decline" })
                              }
                            >
                              <X className="h-3.5 w-3.5" />
                              Decline
                            </Button>
                            <Button
                              size="sm"
                              className="h-8 rounded-lg"
                              disabled={joiningBlocked || isFull}
                              title={isFull ? "Team is already full" : undefined}
                              onClick={() => handleAcceptRequest(req.id)}
                            >
                              <Check className="h-3.5 w-3.5" />
                              {isFull ? "Team full" : "Accept"}
                            </Button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>

          {/* Transfer leadership */}
          <Card>
            <CardHeader
              title="Transfer leadership"
              description="Hand the team to a teammate. You stay on the team as a member. A leader must transfer before leaving a team with members."
            />
            <div className="p-5 sm:p-6">
              {otherMembers.length === 0 ? (
                <p className="rounded-xl bg-[#130d09] px-4 py-3 text-xs text-[#8f7f66]">
                  Add at least one teammate before you can transfer leadership.
                </p>
              ) : (
                <>
                  <div role="radiogroup" aria-label="New team leader" className="grid gap-2 sm:grid-cols-2">
                    {otherMembers.map((m) => {
                      const value = String(m.registration_row_id);
                      const selected = newLeaderId === value;
                      const name = m.registrations?.full_name || "Teammate";
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={isLocked}
                          onClick={() => setNewLeaderId(value)}
                          className={cn(
                            "flex items-center gap-3 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                            selected
                              ? "border-[#f8cf96] bg-[#f8cf96]/[0.07]"
                              : "border-[#2c2217] bg-[#130d09] hover:border-[#4d3d28]"
                          )}
                        >
                          <InitialsTile name={name} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-foreground">{name}</span>
                            <span className="block font-mono text-[11px] text-[#8f7f66]">
                              {m.registrations?.registration_id}
                            </span>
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
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex justify-end">
                    <Button
                      variant="outline"
                      className="h-9 rounded-lg"
                      disabled={isLocked || !newLeaderId}
                      onClick={() => setTransferConfirmOpen(true)}
                    >
                      <Crown className="h-3.5 w-3.5" />
                      Transfer leadership
                    </Button>
                  </div>
                </>
              )}
            </div>
          </Card>
        </div>

        {/* Invites */}
        <aside className="space-y-6 lg:sticky lg:top-6">
          <Card>
            <CardHeader
              title="Invite a teammate"
              description="Use their HackIEEE registration email. They get the invite inside their portal."
            />
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSendInvite)} className="space-y-4 p-5 sm:p-6">
                <FormField
                  control={form.control}
                  name="inviteeEmail"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel className={LABEL_CLASS}>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="teammate@example.com"
                          autoComplete="off"
                          disabled={inviteDisabled}
                          className={FIELD_CLASS}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="message"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <div className="flex h-5 items-center justify-between gap-2">
                        <FormLabel className={LABEL_CLASS}>Note</FormLabel>
                        <span className="font-mono text-[11px] text-[#8f7f66]">
                          {(inviteNote || "").length}/300
                        </span>
                      </div>
                      <FormControl>
                        <Textarea
                          rows={3}
                          maxLength={300}
                          placeholder="Looking for a frontend or ML teammate..."
                          disabled={inviteDisabled}
                          className={TEXTAREA_CLASS}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="h-10 w-full rounded-lg" disabled={inviteDisabled}>
                  {form.formState.isSubmitting ? (
                    "Sending..."
                  ) : isFull ? (
                    "Team is full"
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Send invite
                    </>
                  )}
                </Button>
                <p className="flex items-center gap-1.5 text-xs text-[#8f7f66]">
                  <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {isFull
                    ? "Every seat is taken."
                    : `${seatsLeft} seat${seatsLeft === 1 ? "" : "s"} left on your team.`}
                </p>
              </form>
            </Form>
          </Card>

          <Card>
            <CardHeader title="Sent invites" aside={<CountPill value={invites.length} />} />
            <div className="p-5 sm:p-6">
              {invites.length === 0 ? (
                <p className="text-xs text-[#8f7f66]">No pending invites.</p>
              ) : (
                <ul className="space-y-2">
                  {invites.map((inv) => (
                    <li
                      key={inv.id}
                      className="flex items-center gap-3 rounded-xl border border-[#2c2217] bg-[#130d09] p-3"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#3d301f] text-[#8f7f66]">
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-all text-[13px] text-foreground">{inv.invitee_email}</span>
                        <span className="block text-[11px] text-[#8f7f66]">
                          Sent {formatShortDate(inv.created_at)}
                        </span>
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isLocked}
                        aria-label={`Cancel invite to ${inv.invitee_email}`}
                        onClick={() =>
                          setRejectTarget({ id: inv.id, label: inv.invitee_email, action: "revoke" })
                        }
                        className={`h-8 shrink-0 rounded-lg px-2.5 ${DANGER_BUTTON_CLASS}`}
                      >
                        Cancel
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        title={
          rejectTarget?.action === "revoke"
            ? `Cancel the invite to ${rejectTarget.label}?`
            : `Decline ${rejectTarget?.label ?? "this request"}?`
        }
        description={
          rejectTarget?.action === "revoke"
            ? "They will no longer be able to accept this invitation."
            : "Their join request will be declined. They can send a new one later."
        }
        confirmLabel={rejectTarget?.action === "revoke" ? "Cancel invite" : "Decline request"}
        danger
        onConfirm={handleConfirmRejectOrRevoke}
      />

      <ConfirmDialog
        open={transferConfirmOpen}
        onOpenChange={setTransferConfirmOpen}
        title={`Make ${selectedLeaderName} the team leader?`}
        description="They get full leader controls right away and you become a regular member. Only the new leader can give it back."
        confirmLabel="Transfer leadership"
        busyLabel="Transferring..."
        busy={transferring}
        onConfirm={handleConfirmTransfer}
      />

      <ParticipantProfileDialog
        participant={inspectedProfile}
        roleLabel="Join applicant"
        open={Boolean(inspectedProfile)}
        onOpenChange={(open) => {
          if (!open) setInspectedProfile(null);
        }}
      />
    </div>
  );
}
