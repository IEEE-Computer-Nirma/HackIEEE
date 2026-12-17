"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { getSupabaseBrowserClient } from "@/app/lib/supabase/client";
import type { DirectoryTeamSummary, PortalMePayload } from "./types";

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
  totalOpenTeams: number;
  teamsLoading: boolean;
  teamsCacheSource: string | null;
  realtimeConnected: boolean;
  tutorialOpen: boolean;
  dismissedInviteIds: Set<string>;
  setTutorialOpen: (open: boolean) => void;
  dismissTutorial: () => void;
  openTutorial: () => void;
  dismissInvite: (inviteId: string) => void;
  refreshProfile: () => Promise<void>;
  refreshTeams: (showSpinner?: boolean) => Promise<void>;
  refreshAll: () => Promise<void>;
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
  const [totalOpenTeams, setTotalOpenTeams] = useState(0);
  const [teamsLoading, setTeamsLoading] = useState(true);
  const [teamsCacheSource, setTeamsCacheSource] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [dismissedInviteIds, setDismissedInviteIds] = useState<Set<string>>(
    () => new Set()
  );

  const dismissInvite = useCallback((inviteId: string) => {
    setDismissedInviteIds((prev) => {
      if (prev.has(inviteId)) return prev;
      const next = new Set(prev);
      next.add(inviteId);
      return next;
    });
  }, []);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/portal/me", { cache: "no-store" });
      if (res.status === 401) {
        setDismissedInviteIds(new Set());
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
        setDismissedInviteIds(new Set());
        return;
      }

      setAuthError(null);
      const nextData = json as PortalMePayload;
      setPortalData(nextData);
      const activeInviteIds = new Set((nextData.incomingInvites ?? []).map((inv) => inv.id));
      setDismissedInviteIds((prev) => {
        if (prev.size === 0) return prev;
        let changed = false;
        const next = new Set<string>();
        for (const id of prev) {
          if (activeInviteIds.has(id)) {
            next.add(id);
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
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
      setAuthError({
        message: err instanceof Error ? err.message : "Network error loading portal.",
      });
    } finally {
      setLoading(false);
    }
  }, [router]);

  const fetchTeams = useCallback(async (showSpinner = true) => {
    if (showSpinner) setTeamsLoading(true);
    try {
      const res = await fetch("/api/teams?page=1&limit=12");
      const json = await res.json();
      if (res.ok && json.success) {
        const list = json.teams || [];
        setAvailableTeams(list);
        setTotalOpenTeams(json.totalOpenTeams ?? list.length ?? 0);
        setTeamsCacheSource(json.cacheSource || null);
      }
    } catch (err) {
      console.warn("[Portal] Failed fetching teams directory:", err);
    } finally {
      setTeamsLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchProfile(), fetchTeams(true)]);
  }, [fetchProfile, fetchTeams]);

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
              void fetchProfile();
              void fetchTeams(false);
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
        const json = await res.json().catch(() => ({}));
        if (res.status === 409) {
          toast.error(json?.error || "This invitation is no longer active.");
          await refreshAll();
          return false;
        }
        if (!res.ok || !json.success) {
          throw new Error(json?.error || "Failed to process action.");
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
    setDismissedInviteIds(new Set());
    const supabase = getSupabaseBrowserClient();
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
      totalOpenTeams,
      teamsLoading,
      teamsCacheSource,
      realtimeConnected,
      tutorialOpen,
      dismissedInviteIds,
      setTutorialOpen,
      dismissTutorial,
      openTutorial,
      dismissInvite,
      refreshProfile: fetchProfile,
      refreshTeams: fetchTeams,
      refreshAll,
      respondToInvite,
      signOut,
    }),
    [
      loading,
      authError,
      portalData,
      availableTeams,
      totalOpenTeams,
      teamsLoading,
      teamsCacheSource,
      realtimeConnected,
      tutorialOpen,
      dismissedInviteIds,
      dismissTutorial,
      openTutorial,
      dismissInvite,
      fetchProfile,
      fetchTeams,
      refreshAll,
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
