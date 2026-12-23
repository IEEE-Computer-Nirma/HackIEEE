"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { getSupabaseBrowserClient } from "@/app/lib/supabase/client";
import type { DirectoryTeamSummary, PortalMePayload } from "./types";
import { TRACK_REMINDER_SESSION_KEY } from "./TrackReminder";

const TUTORIAL_STORAGE_KEY = "hackieee-portal-tutorial-dismissed:v1";

interface PortalAuthError {
  code?: string;
  message: string;
  userEmail?: string;
}

interface PortalContextValue {
  loading: boolean;
  authError: PortalAuthError | null;
  portalData: PortalMePayload | null;
  availableTeams: DirectoryTeamSummary[];
  teamsLoading: boolean;
  teamsError: string | null;
  teamsCacheSource: string | null;
  realtimeConnected: boolean;
  tutorialOpen: boolean;
  setTutorialOpen: (open: boolean) => void;
  dismissTutorial: () => void;
  openTutorial: () => void;
  refreshProfile: () => Promise<void>;
  refreshTeams: (showSpinner?: boolean) => Promise<void>;
  refreshAll: () => Promise<void>;
  /**
   * Applies a local update instantly (optimistic UI). Any profile request already
   * in flight is ignored so its older response cannot overwrite this state.
   */
  patchPortalData: (updater: (data: PortalMePayload) => PortalMePayload) => void;
  respondToInvite: (
    inviteId: string,
    action: "accept" | "decline" | "revoke" | "withdraw"
  ) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error("usePortal must be used inside PortalProvider.");
  }
  return ctx;
}

export default function PortalProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<PortalAuthError | null>(null);
  const [portalData, setPortalData] = useState<PortalMePayload | null>(null);

  const [availableTeams, setAvailableTeams] = useState<DirectoryTeamSummary[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(true);
  const [teamsError, setTeamsError] = useState<string | null>(null);
  const [teamsCacheSource, setTeamsCacheSource] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const [tutorialOpen, setTutorialOpen] = useState(false);
  const profileRequestId = useRef(0);
  const teamsRequestId = useRef(0);
  const lastRefreshMsRef = useRef(0);

  const fetchProfile = useCallback(async () => {
    const requestId = ++profileRequestId.current;
    try {
      const res = await fetch("/api/portal/me", { cache: "no-store" });
      if (requestId !== profileRequestId.current) return;
      if (res.status === 401) {
        router.replace("/login");
        return;
      }

      const json = await res.json();
      if (requestId !== profileRequestId.current) return;
      if (!res.ok || !json.success) {
        setAuthError({
          code: json.code,
          message: json.error || "Unable to load participant portal.",
          userEmail: json.userEmail,
        });
        setPortalData(null);
        return;
      }

      lastRefreshMsRef.current = Date.now();
      setAuthError(null);
      const nextData = json as PortalMePayload;
      setPortalData(nextData);
      if (!nextData.team) {
        try {
          if (!window.localStorage.getItem(TUTORIAL_STORAGE_KEY)) {
            setTutorialOpen(true);
          }
        } catch {
          // Ignore storage access errors
        }
      }
    } catch (err: unknown) {
      if (requestId !== profileRequestId.current) return;
      setAuthError({
        message: err instanceof Error ? err.message : "Network error loading portal.",
      });
    } finally {
      if (requestId === profileRequestId.current) setLoading(false);
    }
  }, [router]);

  const fetchTeams = useCallback(async (showSpinner = true) => {
    const requestId = ++teamsRequestId.current;
    if (showSpinner) setTeamsLoading(true);
    try {
      const res = await fetch("/api/teams", { cache: "no-store" });
      const json = await res.json();
      if (requestId === teamsRequestId.current) {
        if (!res.ok || !json.success) {
          setTeamsError("Unable to refresh the team directory. Please try again.");
          return;
        }
        setAvailableTeams(json.teams || []);
        setTeamsCacheSource(json.cacheSource || null);
        setTeamsError(null);
      }
    } catch (err) {
      if (requestId === teamsRequestId.current) {
        console.warn("[Portal] Failed fetching teams directory:", err);
        setTeamsError("Unable to refresh the team directory. Please check your connection and try again.");
      }
    } finally {
      if (requestId === teamsRequestId.current) setTeamsLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchProfile(), fetchTeams(true)]);
  }, [fetchProfile, fetchTeams]);

  const patchPortalData = useCallback(
    (updater: (data: PortalMePayload) => PortalMePayload) => {
      profileRequestId.current += 1;
      setPortalData((prev) => (prev ? updater(prev) : prev));
    },
    []
  );

  const dismissTutorial = useCallback(() => {
    setTutorialOpen(false);
    try {
      window.localStorage.setItem(TUTORIAL_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const openTutorial = useCallback(() => {
    setTutorialOpen(true);
  }, []);

  // Hydrate & subscribe to Supabase Realtime invite changes
  useEffect(() => {
    let active = true;

    const hydrate = async () => {
      await Promise.all([fetchProfile(), fetchTeams(true)]);
    };

    void hydrate();

    const REALTIME_DEBOUNCE_MS = 3000;
    const FOCUS_COOLDOWN_MS = 30_000;
    let realtimeDebounce: ReturnType<typeof setTimeout> | null = null;
    const supabase = getSupabaseBrowserClient();
    const refreshChangedData = () => {
      if (realtimeDebounce) clearTimeout(realtimeDebounce);
      realtimeDebounce = setTimeout(() => {
        if (active) {
          void fetchProfile();
          void fetchTeams(false);
        }
      }, REALTIME_DEBOUNCE_MS);
    };
    const channel = supabase.channel("portal-live-data");
    for (const table of ["teams", "team_members", "team_invites", "project_submissions"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, refreshChangedData);
    }
    channel
      .subscribe((status: string) => {
        if (active) {
          setRealtimeConnected(status === "SUBSCRIBED");
        }
      });

    const refreshWhenVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastRefreshMsRef.current < FOCUS_COOLDOWN_MS) return;
      refreshChangedData();
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshChangedData);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshChangedData);
      if (realtimeDebounce) clearTimeout(realtimeDebounce);
      supabase.removeChannel(channel);
    };
  }, [fetchProfile, fetchTeams]);

  const respondToInvite = useCallback(
    async (
      inviteId: string,
      action: "accept" | "decline" | "revoke" | "withdraw"
    ): Promise<boolean> => {
      try {
        const res = await fetch(`/api/invites/${inviteId}/respond`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Failed to process action.");
        }

        const messages: Record<typeof action, string> = {
          accept: "Joined team successfully.",
          decline: "Declined.",
          revoke: "Invitation cancelled.",
          withdraw: "Join request withdrawn.",
        };
        toast.success(messages[action]);
        await refreshAll();
        return true;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Action failed.");
        return false;
      }
    },
    [refreshAll]
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    try {
      window.sessionStorage.removeItem(TRACK_REMINDER_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }, [router]);

  const value = useMemo<PortalContextValue>(
    () => ({
      loading,
      authError,
      portalData,
      availableTeams,
      teamsLoading,
      teamsError,
      teamsCacheSource,
      realtimeConnected,
      tutorialOpen,
      setTutorialOpen,
      dismissTutorial,
      openTutorial,
      refreshProfile: fetchProfile,
      refreshTeams: fetchTeams,
      refreshAll,
      patchPortalData,
      respondToInvite,
      signOut,
    }),
    [
      loading,
      authError,
      portalData,
      availableTeams,
      teamsLoading,
      teamsError,
      teamsCacheSource,
      realtimeConnected,
      tutorialOpen,
      dismissTutorial,
      openTutorial,
      fetchProfile,
      fetchTeams,
      refreshAll,
      patchPortalData,
      respondToInvite,
      signOut,
    ]
  );

  return (
    <PortalContext.Provider value={value}>
      {children}
      <Toaster
        theme="dark"
        toastOptions={{
          className:
            "border border-[#f8cf96]/25 bg-[#16100b] text-[#f3e6cf] font-sans shadow-xl",
        }}
        position="top-right"
      />
    </PortalContext.Provider>
  );
}
