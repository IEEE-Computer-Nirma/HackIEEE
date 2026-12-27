"use client";

import * as React from "react";
import {
  Users,
  ShieldCheck,
  LogOut,
  RefreshCw,
  BarChart3,
  Workflow,
  AlertTriangle,
  Lock,
  Menu,
  X,
  UsersRound,
  LayoutDashboard,
  FileCheck2,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/app/lib/supabase/client";
import type { AuthChangeEvent } from "@supabase/supabase-js";
import ParticipantTable, {
  type Registration,
  type TeamStatusFilter,
} from "@/app/components/admin/ParticipantTable";
import ParticipantDetailModal from "@/app/components/admin/ParticipantDetailModal";
import ExportToolbar from "@/app/components/admin/ExportToolbar";
import StatCardsGrid from "@/app/components/admin/StatCardsGrid";
import RegistrationTrendChart from "@/app/components/admin/RegistrationTrendChart";
import DemographicsDonutChart from "@/app/components/admin/DemographicsDonutChart";
import TopCollegesChart from "@/app/components/admin/TopCollegesChart";
import CohortInsights from "@/app/components/admin/CohortInsights";
import TeamsOverview, { type TeamsViewPreset } from "@/app/components/admin/TeamsOverview";
import AdminOverview from "@/app/components/admin/AdminOverview";
import SubmissionsBoard from "@/app/components/admin/SubmissionsBoard";
import KiroLinksTab from "@/app/components/admin/KiroLinksTab";
import KaggleIdsTab from "@/app/components/admin/KaggleIdsTab";
import { buildAdminTeams, getPortalMembership } from "@/app/lib/admin-teams";
import { summarizeSubmissions } from "@/app/lib/admin-submissions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface AdminProfile {
  email: string;
  fullName: string;
  role: string;
}

type DashboardTab = "overview" | "participants" | "teams" | "submissions" | "kaggle" | "kiro" | "analytics" | "deep";

const NAV_ITEMS: Array<{ tab: DashboardTab; label: string; icon: LucideIcon }> = [
  { tab: "overview", label: "Overview", icon: LayoutDashboard },
  { tab: "participants", label: "Participants", icon: Users },
  { tab: "teams", label: "Teams & tracks", icon: UsersRound },
  { tab: "submissions", label: "SWE submissions", icon: FileCheck2 },
  { tab: "kaggle", label: "Kaggle IDs", icon: ShieldCheck },
  { tab: "kiro", label: "Kiro credits", icon: Ticket },
  { tab: "analytics", label: "Registration analytics", icon: BarChart3 },
  { tab: "deep", label: "Cohort insights", icon: Workflow },
];

const TAB_TITLES: Record<DashboardTab, string> = {
  overview: "Event overview",
  participants: "Participant directory",
  teams: "Teams and tracks",
  submissions: "SWE project submissions",
  kaggle: "Kaggle ID monitor",
  kiro: "Kiro credit links",
  analytics: "Registration analytics",
  deep: "Cohort insights",
};

interface SidebarContentProps {
  activeTab: DashboardTab;
  onSelect: (tab: DashboardTab) => void;
  counts: Partial<Record<DashboardTab, number>>;
  adminProfile: AdminProfile | null;
  currentUserEmail: string | null;
  onSignOut: () => void;
  onClose?: () => void;
}

function SidebarContent({
  activeTab,
  onSelect,
  counts,
  adminProfile,
  currentUserEmail,
  onSignOut,
  onClose,
}: SidebarContentProps) {
  return (
    <>
      <div className="p-4 space-y-6 overflow-y-auto flex-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-tight text-zinc-100">HackIEEE 2027</span>
              <span className="text-[11px] text-zinc-400">Organizer portal</span>
            </div>
          </div>
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = item.tab === activeTab;
            const count = counts[item.tab];
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onSelect(item.tab)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left",
                  active
                    ? "bg-zinc-800 text-zinc-50 font-medium"
                    : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <item.icon className="h-4 w-4 flex-shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {count !== undefined && (
                  <span className={cn("text-xs tabular-nums", active ? "text-zinc-300" : "text-zinc-500")}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-zinc-800/80 space-y-2 flex-shrink-0">
        <div className="flex items-center gap-2 px-1 min-w-0">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-100">
            {adminProfile?.fullName?.charAt(0).toUpperCase() || currentUserEmail?.charAt(0).toUpperCase()}
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-xs font-medium text-zinc-200 truncate">
              {adminProfile?.fullName || "Organizer"}
              <span className="ml-1.5 text-[10px] font-normal capitalize text-zinc-500">{adminProfile?.role || "admin"}</span>
            </span>
            <span className="text-[11px] text-zinc-500 truncate" title={currentUserEmail || ""}>
              {currentUserEmail}
            </span>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onSignOut}
          className="w-full justify-start text-xs h-8 text-zinc-400 hover:text-red-300 hover:bg-red-950/30"
        >
          <LogOut className="mr-2 h-3.5 w-3.5" />
          Log out
        </Button>
      </div>
    </>
  );
}

export default function AdminDashboardPage() {
  // Auth state
  const [sessionChecked, setSessionChecked] = React.useState(false);
  const [currentUserEmail, setCurrentUserEmail] = React.useState<string | null>(null);
  const [adminProfile, setAdminProfile] = React.useState<AdminProfile | null>(null);
  const [authError, setAuthError] = React.useState<string | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = React.useState<DashboardTab>("overview");
  // Filters handed to a view when an Overview shortcut opens it; `key` remounts the view.
  const [teamsPreset, setTeamsPreset] = React.useState<{ key: number; preset: TeamsViewPreset }>({
    key: 0,
    preset: {},
  });
  const [directoryPreset, setDirectoryPreset] = React.useState<{ key: number; teamStatus: TeamStatusFilter }>({
    key: 0,
    teamStatus: "all",
  });
  const [isMobileNavOpen, setIsMobileNavOpen] = React.useState(false);
  const [registrations, setRegistrations] = React.useState<Registration[]>([]);
  const [filteredRegistrations, setFilteredRegistrations] = React.useState<Registration[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [lastSync, setLastSync] = React.useState<Date | null>(null);
  const [realtimeConnected, setRealtimeConnected] = React.useState(false);
  const [hasPendingUpdates, setHasPendingUpdates] = React.useState(false);
  const registrationRequestId = React.useRef(0);
  const initialLoadStartedRef = React.useRef(false);

  // Selected participant for modal inspection
  const [selectedParticipant, setSelectedParticipant] = React.useState<Registration | null>(null);
  const [modalOpen, setModalOpen] = React.useState(false);

  // ── Fetch registrations with token ──
  const fetchRegistrations = React.useCallback(async (isManual = false, forceRefresh = false) => {
    const requestId = ++registrationRequestId.current;
    if (isManual) setRefreshing(true);
    else if (!forceRefresh) setLoading(true);
    setAuthError(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const { data: sessionData } = await supabase.auth.getSession();
      if (requestId !== registrationRequestId.current) return;
      const session = sessionData?.session;

      if (!session?.access_token) {
        setSessionChecked(true);
        setCurrentUserEmail(null);
        setAdminProfile(null);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      setCurrentUserEmail(session.user?.email || null);

      const endpoint = isManual || forceRefresh
        ? "/api/admin/registrations?refresh=1"
        : "/api/admin/registrations";

      const res = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      });

      const json = await res.json();
      if (requestId !== registrationRequestId.current) return;

      if (!res.ok || !json.success) {
        if (res.status === 403) {
          setAuthError(json.error || "Access Denied: Your account is not on the organizer whitelist.");
          setAdminProfile(null);
        } else {
          setAuthError(json.error || `Server error (${res.status})`);
        }
        setRegistrations([]);
        setFilteredRegistrations([]);
        return;
      }

      setRegistrations(json.registrations || []);
      setFilteredRegistrations(json.registrations || []);
      if (json.admin) {
        setAdminProfile(json.admin);
      }
      const now = new Date();
      setLastSync(now);
      setHasPendingUpdates(false);
    } catch (err: unknown) {
      if (requestId !== registrationRequestId.current) return;
      const msg = err instanceof Error ? err.message : "Network error";
      console.error("[Admin Dashboard] Fetch error:", err);
      setAuthError(msg);
    } finally {
      if (requestId === registrationRequestId.current) {
        setSessionChecked(true);
        if (!forceRefresh) setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  // Check initial session & listen for auth state changes
  React.useEffect(() => {
    const initAuth = async () => {
      initialLoadStartedRef.current = true;
      const supabase = getSupabaseBrowserClient();
      if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        const code = urlParams.get("code");
        if (code) {
          try {
            await supabase.auth.exchangeCodeForSession(code);
            window.history.replaceState({}, document.title, window.location.pathname);
          } catch (err) {
            console.error("[Admin Auth] Code exchange error:", err);
          }
        }
      }
      await fetchRegistrations();
    };

    initAuth();

    const supabase = getSupabaseBrowserClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: AuthChangeEvent) => {
      if (event === "SIGNED_IN") {
        if (!initialLoadStartedRef.current) {
          fetchRegistrations();
        }
        initialLoadStartedRef.current = false;
      } else if (event === "SIGNED_OUT") {
        initialLoadStartedRef.current = false;
        setCurrentUserEmail(null);
        setAdminProfile(null);
        setRegistrations([]);
        setFilteredRegistrations([]);
        setHasPendingUpdates(false);
        setSessionChecked(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchRegistrations]);

  // Listen for relevant DB changes and flag "Updates available" instead of auto-polling Supabase.
  React.useEffect(() => {
    if (!adminProfile) return;

    const supabase = getSupabaseBrowserClient();
    const markUpdatesAvailable = () => {
      setHasPendingUpdates(true);
    };
    const channel = supabase.channel("admin-realtime-portal");
    for (const table of ["registrations", "teams", "team_members", "team_invites", "project_submissions"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, markUpdatesAvailable);
    }
    channel.subscribe((status: string) => {
      setRealtimeConnected(status === "SUBSCRIBED");
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [adminProfile]);

  // ── Google OAuth Sign-in Handler ──
  const handleGoogleSignIn = async () => {
    setLoading(true);
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/admin`,
        queryParams: {
          prompt: "select_account",
        },
      },
    });
  };

  // ── Sign-out Handler ──
  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    setCurrentUserEmail(null);
    setAdminProfile(null);
    setRegistrations([]);
    setFilteredRegistrations([]);
  };

  const teamCount = React.useMemo(() => {
    const ids = new Set<string>();
    for (const r of registrations) {
      const membership = getPortalMembership(r);
      if (membership) ids.add(String(membership.team.id));
    }
    return ids.size;
  }, [registrations]);

  const submittedCount = React.useMemo(
    () => summarizeSubmissions(buildAdminTeams(registrations)).submitted,
    [registrations]
  );

  const handleInspectParticipant = (participant: Registration) => {
    setSelectedParticipant(participant);
    setModalOpen(true);
  };

  const selectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    setIsMobileNavOpen(false);
  };

  const openTeams = (preset: TeamsViewPreset) => {
    setTeamsPreset((prev) => ({ key: prev.key + 1, preset }));
    selectTab("teams");
  };

  const openDirectory = (teamStatus: TeamStatusFilter) => {
    setDirectoryPreset((prev) => ({ key: prev.key + 1, teamStatus }));
    selectTab("participants");
  };

  const sidebarProps: SidebarContentProps = {
    activeTab,
    onSelect: selectTab,
    counts: { participants: registrations.length, teams: teamCount, submissions: submittedCount },
    adminProfile,
    currentUserEmail,
    onSignOut: handleSignOut,
  };

  // ── 1. Checking Session State ──
  if (!sessionChecked) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center text-zinc-400 space-y-3">
        <RefreshCw className="h-7 w-7 animate-spin text-zinc-500" />
        <p className="text-sm font-medium">Verifying organizer credentials...</p>
      </div>
    );
  }

  // ── 2. Unauthenticated State: Google OAuth Login Gate ──
  if (!currentUserEmail) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 shadow-2xl backdrop-blur-xl text-center space-y-6 animate-in fade-in-0 duration-200">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-800/80 border border-zinc-700 text-zinc-100 shadow-inner">
            <ShieldCheck className="h-7 w-7 text-emerald-400" />
          </div>

          <div className="space-y-2">
            <Badge variant="outline" className="border-zinc-700 text-zinc-300 text-xs px-2.5 py-0.5">
              <Lock className="mr-1 h-3 w-3 text-zinc-400" /> Restricted Access
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
              HackIEEE Organizer Portal
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-sm mx-auto">
              Access is restricted to authorized organizing committee members. Sign in with your Google account to access attendee records and management tools.
            </p>
          </div>

          <Button
            onClick={handleGoogleSignIn}
            className="w-full h-11 bg-white hover:bg-zinc-100 text-zinc-900 font-semibold shadow-md flex items-center justify-center gap-3 transition-transform active:scale-[0.98]"
          >
            {/* Google G Logo */}
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            Sign in with Google
          </Button>

          <p className="text-[11px] text-zinc-500 pt-2 border-t border-zinc-800">
            Only whitelisted organizing accounts have permission to access.
          </p>
        </div>
      </div>
    );
  }

  // ── 3. Authenticated but Unauthorized (Not on Whitelist) ──
  if (authError && !adminProfile) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-red-900/60 bg-zinc-900/80 p-8 shadow-2xl backdrop-blur-xl text-center space-y-5 animate-in fade-in-0 duration-200">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-950/80 border border-red-800/80 text-red-400">
            <AlertTriangle className="h-7 w-7" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-zinc-100">Access Restricted</h2>
            <p className="text-xs text-red-300/90 leading-relaxed">
              You are signed in as <strong className="text-white underline">{currentUserEmail}</strong>, but this email address is not in the HackIEEE organizer whitelist.
            </p>
          </div>

          <div className="p-3 rounded-lg bg-zinc-950/80 border border-zinc-800 text-left text-xs text-zinc-400 space-y-1">
            <p className="text-zinc-300 font-medium">To gain access:</p>
            <p>1. Ensure your email was added to the Supabase <code className="text-emerald-400">admin_users</code> table.</p>
            <p>2. Or sign in using your official IEEE committee Google account.</p>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <Button
              variant="outline"
              onClick={handleSignOut}
              className="w-full text-xs border-zinc-700 hover:bg-zinc-800"
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              Sign in with a different account
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── 4. Authenticated & Authorized: Shadcn Sidebar Dashboard ──
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100 font-sans">
      {/* ── Mobile Drawer Backdrop (< lg) ── */}
      {isMobileNavOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden transition-opacity"
          onClick={() => setIsMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Mobile Sidebar Drawer (< lg) ── */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-zinc-950 border-r border-zinc-800/80 z-50 flex flex-col select-none transition-transform duration-300 ease-in-out lg:hidden shadow-2xl",
          isMobileNavOpen ? "translate-x-0" : "-translate-x-full"
        )}
        aria-label="Dashboard navigation"
      >
        <SidebarContent {...sidebarProps} onClose={() => setIsMobileNavOpen(false)} />
      </aside>

      {/* ── Desktop Sidebar (lg+) ── */}
      <aside
        className="hidden lg:flex w-64 h-full flex-shrink-0 border-r border-zinc-800/80 bg-zinc-950 flex-col select-none z-20"
        aria-label="Dashboard navigation"
      >
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* ── Main Content Area (Inner-scrollable) ── */}
      <div className="flex-1 h-full flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 flex-shrink-0 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md px-3 sm:px-4 md:px-6 flex items-center justify-between gap-3 z-10">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMobileNavOpen(true)}
              className="lg:hidden h-8 w-8 text-zinc-300 hover:text-white hover:bg-zinc-800 flex-shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <h1 className="text-sm sm:text-base font-semibold text-zinc-100 truncate">{TAB_TITLES[activeTab]}</h1>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="flex items-center gap-2 text-xs text-zinc-400" aria-live="polite">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  hasPendingUpdates
                    ? "bg-amber-400 animate-pulse"
                    : realtimeConnected
                      ? "bg-emerald-500"
                      : "bg-amber-500"
                )}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {hasPendingUpdates
                  ? "Updates available"
                  : realtimeConnected
                    ? "Live"
                    : "Reconnecting"}
                {lastSync &&
                  `, synced ${lastSync.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`}
              </span>
            </span>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (!hasPendingUpdates && realtimeConnected && !authError) return;
                fetchRegistrations(true);
              }}
              disabled={loading || refreshing || (!hasPendingUpdates && realtimeConnected && !authError)}
              className={cn(
                "text-xs h-8 px-2.5 sm:px-3 border-zinc-800",
                hasPendingUpdates && "border-amber-500/50 text-amber-200 hover:bg-amber-950/40"
              )}
            >
              <RefreshCw className={cn("sm:mr-1.5 h-3.5 w-3.5", refreshing && "animate-spin")} />
              <span className="hidden sm:inline">
                {refreshing
                  ? "Refreshing"
                  : hasPendingUpdates
                    ? "Refresh updates"
                    : !realtimeConnected || authError
                      ? "Refresh"
                      : "Up to date"}
              </span>
            </Button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] p-3 sm:p-4 md:p-6 space-y-4 sm:space-y-6">
            {activeTab === "overview" && (
              <AdminOverview
                registrations={registrations}
                loading={loading}
                syncedAt={lastSync}
                onOpenTeams={openTeams}
                onOpenDirectory={openDirectory}
              />
            )}

            {activeTab === "participants" && (
              <>
                <ExportToolbar
                  registrations={registrations}
                  filteredRegistrations={filteredRegistrations}
                />
                <ParticipantTable
                  key={directoryPreset.key}
                  registrations={registrations}
                  onViewDetails={handleInspectParticipant}
                  onFilteredRegistrationsChange={setFilteredRegistrations}
                  initialTeamStatus={directoryPreset.teamStatus}
                />
              </>
            )}

            {activeTab === "teams" && (
              <TeamsOverview
                key={teamsPreset.key}
                registrations={registrations}
                onViewParticipant={handleInspectParticipant}
                preset={teamsPreset.preset}
              />
            )}

            {activeTab === "submissions" && (
              <SubmissionsBoard registrations={registrations} onViewParticipant={handleInspectParticipant} />
            )}

            {activeTab === "kaggle" && <KaggleIdsTab />}
            {activeTab === "kiro" && <KiroLinksTab registrations={registrations} />}

            {activeTab === "analytics" && (
              <div className="space-y-4 sm:space-y-6 animate-in fade-in-0 duration-200">
                <StatCardsGrid registrations={registrations} />
                <RegistrationTrendChart registrations={registrations} />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                  <DemographicsDonutChart registrations={registrations} />
                  <TopCollegesChart registrations={registrations} />
                </div>
              </div>
            )}

            {activeTab === "deep" && (
              <div className="space-y-4 sm:space-y-6 animate-in fade-in-0 duration-200">
                <CohortInsights registrations={registrations} />
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Participant Detail Card Modal */}
      <ParticipantDetailModal
        participant={selectedParticipant}
        open={modalOpen}
        onOpenChange={setModalOpen}
      />
    </div>
  );
}
