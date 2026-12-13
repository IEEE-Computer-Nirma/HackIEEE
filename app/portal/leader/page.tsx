"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Crown,
  Check,
  X,
  Send,
  MailPlus,
  Trash2,
  ArrowRightLeft,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { usePortal } from "@/app/components/portal/PortalProvider";
import ParticipantProfileDialog from "@/app/components/portal/ParticipantProfileDialog";
import type { ParticipantProfileSummary } from "@/app/components/portal/types";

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
  sendEmail: z.boolean(),
});

type InviteFormValues = z.infer<typeof inviteFormSchema>;

export default function LeaderConsolePage() {
  const { portalData, respondToInvite, refreshAll } = usePortal();

  const [rejectTarget, setRejectTarget] = useState<{
    id: string;
    label: string;
    action: "decline" | "revoke";
  } | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const [newLeaderId, setNewLeaderId] = useState<string>("");
  const [transferConfirmOpen, setTransferConfirmOpen] = useState(false);
  const [transferring, setTransferring] = useState(false);

  const [inspectedProfile, setInspectedProfile] = useState<ParticipantProfileSummary | null>(null);

  const form = useForm<InviteFormValues>({
    resolver: zodResolver(inviteFormSchema),
    defaultValues: {
      inviteeEmail: "",
      message: "",
      sendEmail: true,
    },
  });

  if (!portalData) return null;

  const { team, timeline } = portalData;
  const isLocked = timeline.teamFormationLocked;

  if (!team || team.myRole !== "leader") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leader Console</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage incoming join requests, teammate invites, and leadership.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Leader Access Only</CardTitle>
            <CardDescription>
              {team
                ? `You are a member of ${team.name}. Only the team leader (${team.leader_name}) can manage invites and requests.`
                : "Create a team to unlock leader controls."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href={team ? "/portal/team" : "/portal/create"}>
                {team ? "Back to My Team" : "Create a Team"}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isFull = team.member_count >= team.max_members;
  const otherMembers = team.members.filter((m) => m.role !== "leader" && m.registrations);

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
      form.reset({ inviteeEmail: "", message: "", sendEmail: values.sendEmail });
      await refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to send invite.");
    }
  };

  const handleAcceptRequest = async (id: string) => {
    setAcceptingId(id);
    try {
      await respondToInvite(id, "accept");
    } finally {
      setAcceptingId(null);
    }
  };

  const handleConfirmRejectOrRevoke = async () => {
    if (!rejectTarget) return;
    const { id, action } = rejectTarget;
    setRejectTarget(null);
    await respondToInvite(id, action);
  };

  const handleConfirmTransfer = async () => {
    if (!newLeaderId) return;
    setTransferring(true);
    try {
      const res = await fetch(`/api/teams/${team.id}/transfer-leader`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newLeaderRegistrationRowId: Number(newLeaderId) }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not transfer leadership.");
      }
      setTransferConfirmOpen(false);
      toast.success("Leadership transferred.");
      await refreshAll();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Leadership transfer failed.");
    } finally {
      setTransferring(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Crown className="h-5 w-5" />
            Leader Console
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review join requests, invite participants by registration email, and manage leadership for {team.name}.
          </p>
        </div>
        <Badge variant="outline" className="font-mono">
          {team.member_count}/{team.max_members} Members
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Incoming Join Requests */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-lg">Incoming Join Requests</CardTitle>
                <CardDescription>
                  Click an applicant&apos;s name to inspect their profile before deciding.
                </CardDescription>
              </div>
              <Badge variant="secondary">{team.incomingJoinRequests.length}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {team.incomingJoinRequests.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">
                No incoming join requests right now.
              </p>
            ) : (
              team.incomingJoinRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-lg border bg-muted/30 p-3.5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        disabled={!req.requester}
                        onClick={() => req.requester && setInspectedProfile(req.requester)}
                        className="font-semibold text-sm hover:underline text-left cursor-pointer disabled:cursor-default"
                      >
                        {req.requester?.full_name || "Participant"}
                      </button>
                      <p className="text-xs text-muted-foreground">
                        {req.requester?.university} &bull; {req.requester?.branch}
                      </p>
                    </div>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {req.requester?.registration_id}
                    </Badge>
                  </div>

                  {req.message && (
                    <p className="text-xs italic text-muted-foreground border-l-2 border-border pl-2.5">
                      &ldquo;{req.message}&rdquo;
                    </p>
                  )}

                  <div className="flex items-center gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isLocked || acceptingId !== null}
                      onClick={() =>
                        setRejectTarget({
                          id: req.id,
                          label: req.requester?.full_name || "this request",
                          action: "decline",
                        })
                      }
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      disabled={isLocked || isFull || acceptingId !== null}
                      title={
                        isLocked
                          ? "Locked after deadline"
                          : isFull
                            ? "Team is already full (4/4)"
                            : undefined
                      }
                      onClick={() => handleAcceptRequest(req.id)}
                    >
                      {acceptingId !== req.id && <Check className="h-3.5 w-3.5" />}
                      {acceptingId === req.id ? "Accepting..." : isFull ? "Team Full" : "Accept"}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Invite by Registration Email */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <MailPlus className="h-4 w-4" />
              Invite by Registration Email
            </CardTitle>
            <CardDescription>
              Invitees receive a popup on their dashboard and must accept before joining.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSendInvite)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="inviteeEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Participant Email *</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="teammate@gmail.com"
                          disabled={isLocked || isFull || form.formState.isSubmitting}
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
                    <FormItem>
                      <FormLabel>Note (Optional, max 300 chars)</FormLabel>
                      <FormControl>
                        <Input
                          maxLength={300}
                          placeholder="Looking for a frontend/ML teammate..."
                          disabled={isLocked || isFull || form.formState.isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="sendEmail"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <FormDescription className="text-xs">
                        Also send email notification (in-portal popup always sent)
                      </FormDescription>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          disabled={isLocked || isFull}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  disabled={isLocked || isFull || form.formState.isSubmitting}
                  title={
                    isLocked
                      ? "Invites are locked after the deadline"
                      : isFull
                        ? "Team has reached 4/4 members"
                        : undefined
                  }
                >
                  {!form.formState.isSubmitting && <Send className="h-4 w-4" />}
                  {form.formState.isSubmitting
                    ? "Sending..."
                    : isFull
                      ? "Team Full (4/4)"
                      : "Send Invitation"}
                </Button>
              </form>
            </Form>

            <div className="space-y-2 pt-2 border-t">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono uppercase text-muted-foreground">
                  Pending Sent Invites ({team.outgoingInvites.length})
                </h3>
              </div>
              {team.outgoingInvites.length === 0 ? (
                <p className="text-xs text-muted-foreground">No pending invites sent.</p>
              ) : (
                <div className="space-y-2">
                  {team.outgoingInvites.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium">{inv.invitee_email}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isLocked}
                        onClick={() =>
                          setRejectTarget({
                            id: inv.id,
                            label: inv.invitee_email,
                            action: "revoke",
                          })
                        }
                        className="h-7 px-2 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Cancel
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Leadership Transfer */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4" />
            Transfer Leadership
          </CardTitle>
          <CardDescription>
            Transferring leadership is required before you can leave a multi-member team.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {otherMembers.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Add at least one teammate before you can transfer leadership.
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3 max-w-lg">
              <Select value={newLeaderId} onValueChange={setNewLeaderId} disabled={isLocked}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose new team leader" />
                </SelectTrigger>
                <SelectContent>
                  {otherMembers.map((m) => (
                    <SelectItem
                      key={m.registration_row_id}
                      value={String(m.registration_row_id)}
                    >
                      {m.registrations?.full_name} ({m.registrations?.registration_id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                disabled={isLocked || !newLeaderId}
                onClick={() => setTransferConfirmOpen(true)}
              >
                Transfer
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reject / Cancel Invite Confirmation */}
      <AlertDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => !open && setRejectTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {rejectTarget?.action === "revoke"
                ? `Cancel invite to ${rejectTarget.label}?`
                : `Reject join request from ${rejectTarget?.label}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {rejectTarget?.action === "revoke"
                ? "The invitee will no longer be able to accept this invitation."
                : "This join request will be declined."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmRejectOrRevoke}>
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Transfer Leadership Confirmation */}
      <AlertDialog open={transferConfirmOpen} onOpenChange={setTransferConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Transfer Team Leadership?</AlertDialogTitle>
            <AlertDialogDescription>
              You will become a regular team member and the selected teammate will gain full leader controls.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={transferring}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmTransfer} disabled={transferring}>
              {transferring ? "Transferring..." : "Confirm Transfer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ParticipantProfileDialog
        participant={inspectedProfile}
        roleLabel="Join Applicant"
        open={Boolean(inspectedProfile)}
        onOpenChange={(open) => {
          if (!open) setInspectedProfile(null);
        }}
      />
    </div>
  );
}
