"use client";

import { useCallback, useEffect, useState } from "react";

export interface KaggleLinkState {
  /** False until the organizers have switched verification on. */
  available: boolean;
  verifiedUsername: string | null;
  verifiedAt: string | null;
  pendingUsername: string | null;
  code: string | null;
  codeExpiresAt: string | null;
}

/** The signed-in participant's Kaggle verification: load it, ask for a code, check the code. */
export function useKaggleLink() {
  const [state, setState] = useState<KaggleLinkState | null>(null);
  const [busy, setBusy] = useState<"start" | "check" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/portal/kaggle", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error);
      setState(json as KaggleLinkState);
      setError(null);
    } catch {
      setError("Could not load your Kaggle verification. Refresh to try again.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request answers
    void load();
  }, [load]);

  const send = useCallback(
    async (kind: "start" | "check", init: RequestInit): Promise<KaggleLinkState | null> => {
      setBusy(kind);
      setError(null);
      try {
        const res = await fetch("/api/portal/kaggle", {
          headers: { "Content-Type": "application/json" },
          ...init,
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Something went wrong. Try again.");
        setState(json as KaggleLinkState);
        return json as KaggleLinkState;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
        return null;
      } finally {
        setBusy(null);
      }
    },
    []
  );

  const start = useCallback(
    (kaggleUsername: string) =>
      send("start", { method: "POST", body: JSON.stringify({ kaggleUsername }) }),
    [send]
  );
  const check = useCallback(() => send("check", { method: "PATCH" }), [send]);

  return { state, busy, error, setError, start, check };
}
