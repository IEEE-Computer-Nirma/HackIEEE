"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { usePortal } from "./PortalProvider";

/** The leader's "Open to join requests" switch: public (open) or private (locked). */
export function useTeamVisibility() {
  const { portalData, patchPortalData, refreshAll } = usePortal();
  const [saving, setSaving] = useState(false);
  const teamId = portalData?.team?.id;

  const setTeamOpen = useCallback(
    async (open: boolean) => {
      if (!teamId) return;
      const setLocally = (value: boolean) =>
        patchPortalData((data) =>
          data.team ? { ...data, team: { ...data.team, is_recruiting: value } } : data
        );
      setSaving(true);
      setLocally(open);
      try {
        const res = await fetch(`/api/teams/${teamId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isRecruiting: open }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Could not change your team.");
        }
        toast.success(open ? "Team is open to join requests." : "Team is locked. Nobody can ask to join.");
        void refreshAll();
      } catch (err: unknown) {
        setLocally(!open);
        toast.error(err instanceof Error ? err.message : "Could not change your team.");
      } finally {
        setSaving(false);
      }
    },
    [teamId, patchPortalData, refreshAll]
  );

  return { saving, setTeamOpen };
}
