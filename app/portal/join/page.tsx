"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Search, UserPlus, RefreshCw, Undo2, Lock, ChevronLeft, ChevronRight } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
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
import { joinRequestSchema } from "@/app/lib/team-schema";
import { usePortal } from "@/app/components/portal/PortalProvider";
import TeamAvatarBadge from "@/app/components/portal/TeamAvatarBadge";
import InviteNotifications from "@/app/components/portal/InviteNotifications";
import type { DirectoryTeamSummary, PaginatedTeamsResponse } from "@/app/components/portal/types";

type JoinRequestValues = z.infer<typeof joinRequestSchema>;

const DIRECTORY_PAGE_SIZE = 12;

export default function JoinTeamPage() {
  const {
    portalData,
    refreshTeams,
    refreshAll,
    respondToInvite,
  } = usePortal();

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [trackFilter, setTrackFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [directoryTeams, setDirectoryTeams] = useState<DirectoryTeamSummary[]>([]);
  const [totalOpenTeams, setTotalOpenTeams] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedTeam, setSelectedTeam] = useState<DirectoryTeamSummary | null>(null);
  const [withdrawTargetId, setWithdrawTargetId] = useState<string | null>(null);

  const form = useForm<JoinRequestValues>({
    resolver: zodResolver(joinRequestSchema),
    defaultValues: { message: "" },
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const activeRequestKey = `${page}:${debouncedQuery}:${trackFilter}`;
  const directoryLoading = loadedKey !== activeRequestKey;

  const loadDirectoryPage = useCallback(
    async (targetPage: number, searchStr: string, trackStr: string) => {
      const reqKey = `${targetPage}:${searchStr}:${trackStr}`;
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: String(DIRECTORY_PAGE_SIZE),
        });
        if (searchStr) params.set("q", searchStr);
        if (trackStr && trackStr !== "all") params.set("track", trackStr);

        const res = await fetch(`/api/teams?${params.toString()}`, { cache: "no-store" });
        const json = (await res.json().catch(() => null)) as PaginatedTeamsResponse | null;
        if (res.ok && json?.success) {
          setDirectoryTeams(json.teams || []);
          setTotalOpenTeams(json.totalOpenTeams ?? 0);
          setTotalPages(Math.max(1, json.totalPages ?? 1));
          const resolvedPage = json.page || targetPage;
          setLoadedKey(`${resolvedPage}:${searchStr}:${trackStr}`);
          if (json.page && json.page !== targetPage) {
            setPage(json.page);
          }
          return;
        }
        setLoadedKey(reqKey);
      } catch (err) {
        console.warn("[JoinTeamPage] Failed fetching paginated directory:", err);
        setLoadedKey(reqKey);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    const reqKey = `${page}:${debouncedQuery}:${trackFilter}`;
    const params = new URLSearchParams({
      page: String(page),
      limit: String(DIRECTORY_PAGE_SIZE),
    });
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (trackFilter && trackFilter !== "all") params.set("track", trackFilter);

    fetch(`/api/teams?${params.toString()}`, { cache: "no-store" })
      .then((res) =>
        res
          .json()
          .then((json: PaginatedTeamsResponse | null) => ({ ok: res.ok, json }))
          .catch(() => ({ ok: false, json: null }))
      )
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok && json?.success) {
          setDirectoryTeams(json.teams || []);
          setTotalOpenTeams(json.totalOpenTeams ?? 0);
          setTotalPages(Math.max(1, json.totalPages ?? 1));
          const resolvedPage = json.page || page;
          setLoadedKey(`${resolvedPage}:${debouncedQuery}:${trackFilter}`);
          if (json.page && json.page !== page) {
            setPage(json.page);
          }
          return;
        }
        setLoadedKey(reqKey);
      })
      .catch((err) => {
        if (!active) return;
        console.warn("[JoinTeamPage] Failed fetching paginated directory:", err);
        setLoadedKey(reqKey);
      });

    return () => {
      active = false;
    };
  }, [page, debouncedQuery, trackFilter]);

  if (!portalData) return null;

  const { team, tracks, incomingInvites, myJoinRequests, portalConfig, timeline, flags } =
    portalData;
  const hasTeam = Boolean(team);
  const isLocked = timeline.teamFormationLocked;
  const teamJoiningOpen = flags?.teamJoiningOpen ?? true;
  const joiningBlocked = isLocked || !teamJoiningOpen;
  const maxRequests = portalConfig.maxPendingRequests;
  const atRequestLimit = myJoinRequests.length >= maxRequests;

  const sentRequestTeamIds = new Set(myJoinRequests.map((r) => r.team_id));

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refreshTeams(false),
        loadDirectoryPage(page, debouncedQuery, trackFilter),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleOpenRequest = (target: DirectoryTeamSummary) => {
    form.reset({ message: "" });
    setSelectedTeam(target);
  };

  const handleSubmitJoinRequest = async (values: JoinRequestValues) => {
    if (!selectedTeam) return;
    try {
      const res = await fetch(`/api/teams/${selectedTeam.id}/join-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: values.message }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not submit join request.");
      }

      toast.success(`Join request sent to ${selectedTeam.name}.`);
      setSelectedTeam(null);
      await Promise.all([
        refreshAll(),
        loadDirectoryPage(page, debouncedQuery, trackFilter),
      ]);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to send join request.");
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!withdrawTargetId) return;
    const id = withdrawTargetId;
    setWithdrawTargetId(null);
    await respondToInvite(id, "withdraw");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Join a Team</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Search open teams, send a request (max {maxRequests} pending), or answer an invite.
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          disabled={refreshing}
          onClick={handleManualRefresh}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {refreshing ? "Refreshing..." : "Refresh Directory"}
        </Button>
      </div>

      {joiningBlocked && (
        <Alert variant="destructive">
          <Lock className="h-4 w-4" />
          <AlertTitle>
            {isLocked ? "Team Joining Locked" : "Team Joining Closed Right Now"}
          </AlertTitle>
          <AlertDescription>
            {isLocked
              ? "Team joining is locked for now."
              : "Team joining is currently closed."}
          </AlertDescription>
        </Alert>
      )}

      {/* Incoming Team Invites */}
      <InviteNotifications
        invites={incomingInvites}
        hasTeam={hasTeam}
        isLocked={joiningBlocked}
        onRespond={respondToInvite}
        showInlineCard
        disablePopup
      />

      {/* My Pending Join Requests */}
      {!hasTeam && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <CardTitle className="text-base">My Pending Join Requests</CardTitle>
                <CardDescription className="text-xs">
                  {myJoinRequests.length} of {maxRequests} pending requests used
                </CardDescription>
              </div>
              <Badge variant={atRequestLimit ? "warning" : "secondary"}>
                {myJoinRequests.length}/{maxRequests} Pending
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {myJoinRequests.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                You have no pending join requests right now.
              </p>
            ) : (
              <div className="space-y-2.5">
                {myJoinRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-lg border bg-muted/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <TeamAvatarBadge avatar={req.team?.avatar} size="sm" />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">
                            {req.team?.name || "Team"}
                          </span>
                          {req.team?.team_code && (
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {req.team.team_code}
                            </Badge>
                          )}
                          <Badge variant="warning" className="text-[10px]">
                            Pending Leader Review
                          </Badge>
                        </div>
                        {req.message && (
                          <p className="text-xs text-muted-foreground italic truncate">
                            &ldquo;{req.message}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setWithdrawTargetId(req.id)}
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Withdraw
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Searchable Open Teams Directory */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">Open Teams Directory</CardTitle>
          <CardDescription>
            Member emails remain private until you join a team.
          </CardDescription>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
            <div className="sm:col-span-2 relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Search by team name, description, leader, college, or code..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>

            <Select
              value={trackFilter}
              onValueChange={(val) => {
                setTrackFilter(val);
                setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Tracks" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tracks</SelectItem>
                {tracks.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {directoryLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((idx) => (
                <Skeleton key={idx} className="h-44 rounded-lg" />
              ))}
            </div>
          ) : directoryTeams.length === 0 ? (
            <div className="rounded-lg border bg-muted/20 p-10 text-center space-y-1.5">
              <p className="text-sm font-medium">No matching open teams right now</p>
              <p className="text-xs text-muted-foreground">
                Try clearing your filters or create your own team.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {directoryTeams.map((t) => {
                const alreadyRequested = sentRequestTeamIds.has(t.id);
                const seatsLeft = t.remaining_slots ?? Math.max(0, t.max_members - t.member_count);
                const disabledReason = hasTeam
                  ? "Leave your current team before requesting to join another."
                  : isLocked
                    ? "Team formation is locked."
                    : !teamJoiningOpen
                      ? "Team joining is currently closed."
                      : alreadyRequested
                        ? "You already have a pending request for this team."
                        : atRequestLimit
                          ? `You already have ${maxRequests} pending requests. Withdraw one first.`
                          : null;

                return (
                  <div
                    key={t.id}
                    className="flex flex-col justify-between rounded-xl border border-border bg-background/60 p-4 space-y-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                          <TeamAvatarBadge avatar={t.avatar} size="md" />
                          <div className="min-w-0">
                            <h3 className="text-base font-semibold truncate">{t.name}</h3>
                            {t.title && (
                              <p className="text-xs text-muted-foreground truncate">{t.title}</p>
                            )}
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Leader:{" "}
                              <span className="font-medium text-foreground">{t.leader_name}</span>{" "}
                              &bull; {t.leader_university}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                          {seatsLeft} {seatsLeft === 1 ? "seat" : "seats"} left
                        </span>
                      </div>

                      {t.track_name && (
                        <p className="font-mono text-[11px] text-[#e2822f]">{t.track_name}</p>
                      )}
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                        {t.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-border space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {t.member_count}/{t.max_members} members &bull; {t.team_code}
                        </span>

                        <Button
                          size="sm"
                          disabled={Boolean(disabledReason)}
                          title={disabledReason || undefined}
                          onClick={() => handleOpenRequest(t)}
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          {alreadyRequested
                            ? "Request Sent"
                            : hasTeam
                              ? "In a Team"
                              : "Request to Join"}
                        </Button>
                      </div>
                      {disabledReason && !hasTeam && !alreadyRequested && (
                        <p className="text-[11px] text-muted-foreground">{disabledReason}</p>
                      )}
                    </div>
                  </div>
                );
              })}
              </div>

              {totalOpenTeams > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border pt-4">
                  <p className="text-xs font-mono text-muted-foreground">
                    Showing {(page - 1) * DIRECTORY_PAGE_SIZE + 1}&ndash;
                    {Math.min(page * DIRECTORY_PAGE_SIZE, totalOpenTeams)} of {totalOpenTeams} open{" "}
                    {totalOpenTeams === 1 ? "team" : "teams"}
                  </p>
                  {totalPages > 1 && (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={page <= 1 || directoryLoading}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        Previous
                      </Button>
                      <span className="text-xs font-mono px-2 text-muted-foreground">
                        Page {page} / {totalPages}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={page >= totalPages || directoryLoading}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Request to Join Dialog (Required up to 300 chars) */}
      <Dialog open={Boolean(selectedTeam)} onOpenChange={(o) => !o && setSelectedTeam(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request to Join {selectedTeam?.name}</DialogTitle>
            <DialogDescription>
              Explain to {selectedTeam?.leader_name} why you&apos;d like to join their team (required, up to 300 characters).
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmitJoinRequest)} className="space-y-4">
              <FormField
                control={form.control}
                name="message"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Message to Team Leader *</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={4}
                        maxLength={300}
                        placeholder="Hi! I work with PyTorch/Next.js and would love to help build..."
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="flex justify-between text-xs">
                      <span>Minimum 5 characters</span>
                      <span className="font-mono">{field.value.length}/300</span>
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedTeam(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Sending..." : "Send Request"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Withdraw Confirmation AlertDialog */}
      <AlertDialog
        open={Boolean(withdrawTargetId)}
        onOpenChange={(open) => !open && setWithdrawTargetId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw Join Request?</AlertDialogTitle>
            <AlertDialogDescription>
              This cancels your pending request and frees up one of your {maxRequests} request slots.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Request</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmWithdraw}>
              Withdraw Request
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
