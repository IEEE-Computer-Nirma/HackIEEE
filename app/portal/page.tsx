"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogOut,
  ShieldCheck,
  Users,
  Search,
  IdCard,
  Lock,
  Radio,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/app/lib/supabase/client";
import { useAuthNav } from "@/app/components/AuthProvider";
import InviteNotifications from "@/app/components/portal/InviteNotifications";
import MyTeamPanel from "@/app/components/portal/MyTeamPanel";
import AvailableTeamsDirectory from "@/app/components/portal/AvailableTeamsDirectory";
import type { PortalMePayload, PublicTeamSummary } from "@/app/components/portal/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

export default function ParticipantPortalPage() {
  const router = useRouter();
  const { registrationOpen } = useAuthNav();

  const [loading, setLoading] = useState(true);
  const [portalData, setPortalData] = useState<PortalMePayload | null>(null);
  const [authError, setAuthError] = useState<{
    code?: string;
    message: string;
    userEmail?: string;
  } | null>(null);

  const [availableTeams, setAvailableTeams] = useState<PublicTeamSummary[]>([]);
  const [teamsCacheSource, setTeamsCacheSource] = useState<string | null>(null);
  const [teamsLoading, setTeamsLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("team");
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchPortalProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/portal/me", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        setAuthError({
          code: json.code,
          message: json.error || "Unable to load participant portal.",
          userEmail: json.userEmail,
        });
        setPortalData(null);
        return;
      }

      setAuthError(null);
      setPortalData(json as PortalMePayload);
    } catch (err: unknown) {
      setAuthError({
        message: err instanceof Error ? err.message : "Network error loading portal.",
      });
    } finally {
      setLoading(false);
    }
  }, [router]);

  const fetchAvailableTeams = useCallback(async (showSpinner = true) => {
    if (showSpinner) setTeamsLoading(true);
    try {
      const res = await fetch("/api/teams");
      const json = await res.json();
      if (res.ok && json.success) {
        setAvailableTeams(json.teams || []);
        setTeamsCacheSource(json.cacheSource || null);
      }
    } catch (err) {
      console.warn("[Portal] Failed fetching teams directory:", err);
    } finally {
      setTeamsLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchPortalProfile(), fetchAvailableTeams(true)]);
  }, [fetchPortalProfile, fetchAvailableTeams]);

  // Initial load + Supabase Realtime subscription for zero-polling invite updates
  useEffect(() => {
    let active = true;

    const hydratePortal = async () => {
      try {
        const [meRes, teamsRes] = await Promise.all([
          fetch("/api/portal/me", { cache: "no-store" }),
          fetch("/api/teams"),
        ]);

        if (!active) return;

        if (meRes.status === 401) {
          router.replace("/login");
          return;
        }

        const meJson = await meRes.json();
        if (!active) return;

        if (!meRes.ok || !meJson.success) {
          setAuthError({
            code: meJson.code,
            message: meJson.error || "Unable to load participant portal.",
            userEmail: meJson.userEmail,
          });
          setPortalData(null);
        } else {
          setAuthError(null);
          setPortalData(meJson as PortalMePayload);
        }

        const teamsJson = await teamsRes.json();
        if (active && teamsRes.ok && teamsJson.success) {
          setAvailableTeams(teamsJson.teams || []);
          setTeamsCacheSource(teamsJson.cacheSource || null);
        }
      } catch (err: unknown) {
        if (active) {
          setAuthError({
            message: err instanceof Error ? err.message : "Network error loading portal.",
          });
        }
      } finally {
        if (active) {
          setLoading(false);
          setTeamsLoading(false);
        }
      }
    };

    void hydratePortal();

    let realtimeDebounce: ReturnType<typeof setTimeout> | null = null;
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel("portal-team-invites")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "team_invites",
        },
        () => {
          if (realtimeDebounce) clearTimeout(realtimeDebounce);
          realtimeDebounce = setTimeout(() => {
            if (active) {
              void fetchPortalProfile();
            }
          }, 250);
        }
      )
      .subscribe((status: string) => {
        if (active) {
          setRealtimeConnected(status === "SUBSCRIBED");
        }
      });

    return () => {
      active = false;
      if (realtimeDebounce) clearTimeout(realtimeDebounce);
      supabase.removeChannel(channel);
    };
  }, [router, fetchPortalProfile]);

  const handleRespondToInvite = async (
    inviteId: string,
    action: "accept" | "decline"
  ) => {
    try {
      const res = await fetch(`/api/invites/${inviteId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to respond to invitation.");
      }

      setStatusBanner({
        type: "success",
        text:
          action === "accept"
            ? "Welcome aboard! You have officially joined the team."
            : "Invitation declined.",
      });
      await refreshAll();
    } catch (err: unknown) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to process invite.",
      });
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  const sentRequestTeamIds = useMemo(() => {
    return new Set((portalData?.myJoinRequests || []).map((r) => r.team_id));
  }, [portalData?.myJoinRequests]);

  if (loading) {
    return (
      <main className="min-h-screen w-full bg-[#0b0906] text-[#f3e6cf] py-12 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <Skeleton className="h-12 w-72 bg-white/5 rounded-xl" />
          <Skeleton className="h-36 w-full bg-white/5 rounded-2xl" />
          <Skeleton className="h-80 w-full bg-white/5 rounded-2xl" />
        </div>
      </main>
    );
  }

  // Authenticated via OAuth/Password, but email has no matching HackIEEE registration
  if (authError?.code === "NOT_REGISTERED") {
    return (
      <main className="min-h-screen w-full bg-[#0b0906] text-[#f3e6cf] py-16 px-4 flex items-center justify-center">
        <Card className="max-w-lg w-full border-red-500/35 bg-[#140e0a] text-[#f3e6cf]">
          <CardHeader>
            <div className="flex items-center gap-2 text-red-400 mb-1">
              <AlertTriangle size={20} />
              <span className="text-xs font-mono uppercase tracking-wider">Registration Required</span>
            </div>
            <CardTitle className="text-xl text-[#f8cf96]">Email Not Registered for HackIEEE 2027</CardTitle>
            <CardDescription className="text-[#f3e6cf]/75">
              You signed in as <strong className="text-white">{authError.userEmail}</strong>, which does not match any verified participant record (personal or college email).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {registrationOpen && (
              <Link href="/register">
                <Button className="bg-[#f8cf96] hover:bg-[#ffa64d] text-[#1d130a] font-bold cursor-pointer">
                  Register for HackIEEE 2027
                </Button>
              </Link>
            )}
            <Button
              variant="outline"
              onClick={handleSignOut}
              className="border-white/15 bg-transparent text-[#f3e6cf] hover:bg-white/10 cursor-pointer"
            >
              <LogOut size={14} className="mr-2" />
              Sign Out &amp; Try Another Email
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (authError || !portalData) {
    return (
      <main className="min-h-screen w-full bg-[#0b0906] text-[#f3e6cf] py-16 px-4 flex items-center justify-center">
        <Card className="max-w-md w-full border-red-500/35 bg-[#140e0a] text-[#f3e6cf]">
          <CardHeader>
            <CardTitle className="text-lg text-red-300">Portal Error</CardTitle>
            <CardDescription className="text-[#f3e6cf]/75">
              {authError?.message || "Something went wrong loading your portal."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-3">
            <Button onClick={refreshAll} className="bg-[#f8cf96] text-[#1d130a] font-bold">
              Retry
            </Button>
            <Button variant="outline" onClick={handleSignOut} className="border-white/15 bg-transparent">
              Sign Out
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const { participant, team, incomingInvites, timeline } = portalData;
  const isLocked = timeline.teamFormationLocked;

  return (
    <main className="min-h-screen w-full bg-[#0b0906] text-[#f3e6cf] py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Portal Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3 text-xs font-mono text-[#f3e6cf]/60">
              <Link href="/" className="inline-flex items-center gap-1 hover:text-[#f8cf96] transition-colors">
                <ArrowLeft size={13} />
                HackIEEE Home
              </Link>
              <span>&bull;</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <Radio size={12} className={realtimeConnected ? "animate-pulse" : ""} />
                {realtimeConnected ? "Live Invites Connected" : "Portal Active"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#f8cf96] tracking-tight">
              Welcome, {participant.full_name}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Badge className="bg-[#18110b] border border-[rgba(248,207,150,0.25)] text-[#f8cf96] font-mono text-xs px-3 py-1.5">
              <ShieldCheck size={13} className="mr-1.5 text-emerald-400" />
              {participant.registration_id}
            </Badge>
            <Link href="/reset-password">
              <Button
                size="sm"
                variant="outline"
                className="border-white/15 bg-transparent text-[#f3e6cf]/80 hover:bg-white/10 cursor-pointer"
              >
                <KeyRound size={13} className="mr-1.5" />
                Change Password
              </Button>
            </Link>
            <Button
              size="sm"
              variant="outline"
              onClick={handleSignOut}
              className="border-white/15 bg-transparent text-[#f3e6cf] hover:bg-white/10 cursor-pointer"
            >
              <LogOut size={13} className="mr-1.5" />
              Sign Out
            </Button>
          </div>
        </header>

        {/* Lock Notice if Team Formation Window Ended */}
        {isLocked && (
          <Alert className="border-amber-500/40 bg-amber-950/25 text-amber-200">
            <Lock className="h-4 w-4 text-amber-400" />
            <AlertTitle>Team Rosters Locked</AlertTitle>
            <AlertDescription>
              The team formation deadline has passed. Your confirmed pass and team roster are locked for judging.
            </AlertDescription>
          </Alert>
        )}

        {/* Inline Status Banner */}
        {statusBanner && (
          <Alert
            variant={statusBanner.type === "error" ? "destructive" : "default"}
            className={
              statusBanner.type === "error"
                ? "bg-red-950/30 border-red-500/40 text-red-200"
                : "bg-emerald-950/30 border-emerald-500/40 text-emerald-200"
            }
          >
            {statusBanner.type === "error" ? (
              <AlertTriangle className="h-4 w-4 text-red-300" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            )}
            <AlertTitle>{statusBanner.type === "error" ? "Action Error" : "Success"}</AlertTitle>
            <AlertDescription>{statusBanner.text}</AlertDescription>
          </Alert>
        )}

        {/* Live "You Have Been Invited" Banner */}
        <InviteNotifications
          invites={incomingInvites}
          hasTeam={Boolean(team)}
          isLocked={isLocked}
          onRespond={handleRespondToInvite}
        />

        {/* Main Portal Workspace Tabs (shadcn Tabs) */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
          <TabsList className="bg-[#140e0a] border border-white/10 p-1 h-auto flex-wrap justify-start">
            <TabsTrigger
              value="team"
              className="data-[state=active]:bg-[#f8cf96] data-[state=active]:text-[#1d130a] text-[#f3e6cf]/75 font-semibold cursor-pointer"
            >
              <Users size={14} className="mr-2" />
              {team ? "My Team" : "Create / Manage Team"}
            </TabsTrigger>

            <TabsTrigger
              value="directory"
              className="data-[state=active]:bg-[#f8cf96] data-[state=active]:text-[#1d130a] text-[#f3e6cf]/75 font-semibold cursor-pointer"
            >
              <Search size={14} className="mr-2" />
              Available Teams ({availableTeams.length})
            </TabsTrigger>

            <TabsTrigger
              value="pass"
              className="data-[state=active]:bg-[#f8cf96] data-[state=active]:text-[#1d130a] text-[#f3e6cf]/75 font-semibold cursor-pointer"
            >
              <IdCard size={14} className="mr-2" />
              My Hackathon Pass
            </TabsTrigger>
          </TabsList>

          <TabsContent value="team">
            <MyTeamPanel
              team={team}
              isLocked={isLocked}
              flags={portalData.flags}
              onRefresh={refreshAll}
              onSwitchToDirectory={() => setActiveTab("directory")}
              onStatusMessage={setStatusBanner}
            />
          </TabsContent>

          <TabsContent value="directory">
            <AvailableTeamsDirectory
              teams={availableTeams}
              cacheSource={teamsCacheSource}
              loading={teamsLoading}
              hasTeam={Boolean(team)}
              isLocked={isLocked}
              sentRequestTeamIds={sentRequestTeamIds}
              onRefreshTeams={fetchAvailableTeams}
              onRequestSent={fetchPortalProfile}
              onStatusMessage={setStatusBanner}
            />
          </TabsContent>

          <TabsContent value="pass">
            <Card className="border-[rgba(248,207,150,0.18)] bg-[#140e0a] text-[#f3e6cf]">
              <CardHeader>
                <CardTitle className="text-xl text-[#f8cf96]">Verified Attendee Credentials</CardTitle>
                <CardDescription className="text-[#f3e6cf]/65">
                  Authenticated via JWT session linked to your HackIEEE 2027 registration record.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4">
                  <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50">Confirmation ID</p>
                  <p className="font-mono font-bold text-[#f8cf96] text-lg mt-1">{participant.registration_id}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4">
                  <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50">Personal Email</p>
                  <p className="font-medium text-white mt-1 truncate">{participant.email}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4">
                  <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50">College Email</p>
                  <p className="font-medium text-white mt-1 truncate">{participant.college_email || "—"}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4 sm:col-span-2">
                  <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50">Institution</p>
                  <p className="font-medium text-white mt-1">{participant.university}</p>
                  <p className="text-xs text-[#f3e6cf]/65 mt-0.5">
                    {participant.degree}, {participant.branch} &bull; {participant.year_of_study}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0e0906] p-4">
                  <p className="text-[11px] font-mono uppercase text-[#f3e6cf]/50">IEEE Membership</p>
                  <p className="font-medium text-white mt-1">
                    {participant.is_ieee_cs_member
                      ? "Active IEEE CS Member"
                      : participant.is_ieee_member
                        ? "Active IEEE Member"
                        : "General Participant"}
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
