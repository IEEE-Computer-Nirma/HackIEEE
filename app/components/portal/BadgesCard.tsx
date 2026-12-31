"use client";

import { useEffect, useState } from "react";
import { Award, Download, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type BadgeKind = "participant" | "winner" | "runner_up";

interface AvailableBadge {
  kind: BadgeKind;
  label: string;
}

interface BadgeManifest {
  track: "swe" | "ml" | null;
  resultsPublished: boolean;
  badges: AvailableBadge[];
}

const DOWNLOAD_URLS: Record<BadgeKind, string> = {
  participant: "/api/portal/badges?download=participant",
  winner: "/api/portal/badges?download=winner",
  runner_up: "/api/portal/badges?download=runner_up",
};

export default function BadgesCard() {
  const [manifest, setManifest] = useState<BadgeManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [downloading, setDownloading] = useState<BadgeKind | null>(null);

  useEffect(() => {
    let cancelled = false;

    void fetch("/api/portal/badges", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Badge status request failed.");
        return (await response.json()) as { success?: boolean } & BadgeManifest;
      })
      .then((data) => {
        if (cancelled) return;
        if (!data.success || !Array.isArray(data.badges)) throw new Error("Invalid badge status response.");
        setManifest(data);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const download = async (badge: AvailableBadge) => {
    setDownloading(badge.kind);
    try {
      const response = await fetch(DOWNLOAD_URLS[badge.kind], { cache: "no-store" });
      const body = (await response.json().catch(() => null)) as { success?: boolean; url?: string; error?: string } | null;
      if (!response.ok || !body?.success || !body.url) {
        throw new Error(body?.error || "Could not prepare this badge download.");
      }

      const link = document.createElement("a");
      link.href = body.url;
      link.rel = "noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not download this badge.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card" aria-labelledby="badges-card-title">
      <div className="flex items-start gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f8cf96]/30 bg-[#f8cf96]/10 text-[#f8cf96]">
          <Award className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="badges-card-title" className="text-sm font-semibold text-foreground">Badges</h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-[#8f7f66]">
            Download your track participation badge and any published team award.
          </p>
        </div>
      </div>

      <div className="space-y-3 p-5 sm:p-6">
        {loading ? (
          <p className="text-[13px] text-[#8f7f66]">Loading badge availability…</p>
        ) : loadFailed ? (
          <p role="status" className="text-[13px] text-[#bfa988]">
            Badge availability is temporarily unavailable. You can try again by refreshing the portal.
          </p>
        ) : manifest?.badges.length ? (
          <ul className="space-y-2">
            {manifest.badges.map((badge) => (
              <li key={badge.kind} className="rounded-xl bg-[#130d09] p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 text-[13px] font-medium text-foreground">{badge.label}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 shrink-0 rounded-lg"
                    disabled={downloading !== null}
                    onClick={() => void download(badge)}
                  >
                    {downloading === badge.kind ? (
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Download
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-[#bfa988]">
            {manifest?.track
              ? "No award badge is assigned to your team."
              : "Join a team and choose a track to unlock your participation badge."}
          </p>
        )}

        {!loading && !loadFailed && manifest?.track && !manifest.resultsPublished && (
          <p className="text-xs leading-relaxed text-[#8f7f66]">
            Winner and runner-up badges will appear after official results are published.
          </p>
        )}
      </div>
    </section>
  );
}
