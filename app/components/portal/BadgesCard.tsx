"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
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

/** Small previews live in public/badges; the full-size files stay private. */
function badgeDetails(kind: BadgeKind, track: "swe" | "ml") {
  const trackName = track === "swe" ? "Software Engineering" : "Machine Learning";
  return {
    image: `/badges/${kind.replace("_", "")}_${track === "swe" ? "dev" : "ml"}.webp`,
    text: {
      participant: `You are taking part in the ${trackName} track of HackIEEE 2027. Download it and share it on LinkedIn.`,
      winner: `Your team won the ${trackName} track of HackIEEE 2027. Download it and show it off.`,
      runner_up: `Your team finished runner-up in the ${trackName} track of HackIEEE 2027. Download it and show it off.`,
    }[kind],
  };
}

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
            Yours to keep. Post it so people know you were here.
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
        ) : manifest?.track && manifest.badges.length ? (
          <ul className="space-y-3">
            {manifest.badges.map((badge) => {
              const { image, text } = badgeDetails(badge.kind, manifest.track!);
              return (
                <li
                  key={badge.kind}
                  className="flex flex-col items-center gap-4 rounded-xl bg-[#130d09] p-4 text-center sm:flex-row sm:gap-5 sm:text-left"
                >
                  <Image
                    src={image}
                    alt={`${badge.label}, HackIEEE 2027`}
                    width={176}
                    height={176}
                    unoptimized
                    className="h-44 w-44 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-foreground">{badge.label}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#bfa988]">{text}</p>
                    <Button
                      type="button"
                      size="sm"
                      className="mt-3 h-9 rounded-lg"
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
              );
            })}
          </ul>
        ) : (
          <p className="text-[13px] text-[#bfa988]">
            {manifest?.track
              ? "No award badge is assigned to your team."
              : "Join a team and choose a track to unlock your participation badge."}
          </p>
        )}

      </div>
    </section>
  );
}
