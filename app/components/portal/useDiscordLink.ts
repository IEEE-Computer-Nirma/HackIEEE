"use client";

import { useCallback, useEffect, useState } from "react";

export interface DiscordLinkState {
  linked: boolean;
  discordUsername: string | null;
  verifiedAt: string | null;
  code: string | null;
  codeExpiresAt: string | null;
}

export interface DiscordLinkController {
  state: DiscordLinkState | null;
  loading: boolean;
  actionLoading: boolean;
  error: string | null;
  isLinked: boolean;
  generateCode: () => Promise<void>;
  unlink: () => Promise<void>;
}

/** Discord verification status for the signed-in participant, shared by the card and the next-steps checklist. */
export function useDiscordLink(): DiscordLinkController {
  const [state, setState] = useState<DiscordLinkState | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/portal/discord", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load Discord status");
        const data = (await res.json()) as DiscordLinkState;
        if (!cancelled) {
          setState(data);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load Discord verification status.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const generateCode = useCallback(async () => {
    try {
      setActionLoading(true);
      setError(null);
      const res = await fetch("/api/portal/discord", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate code");
      setState(data as DiscordLinkState);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate code");
    } finally {
      setActionLoading(false);
    }
  }, []);

  const unlink = useCallback(async () => {
    try {
      setActionLoading(true);
      setError(null);
      const res = await fetch("/api/portal/discord", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to unlink Discord");
      setState({
        linked: false,
        discordUsername: null,
        verifiedAt: null,
        code: null,
        codeExpiresAt: null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to unlink Discord");
    } finally {
      setActionLoading(false);
    }
  }, []);

  return {
    state,
    loading,
    actionLoading,
    error,
    isLinked: Boolean(state?.linked),
    generateCode,
    unlink,
  };
}
