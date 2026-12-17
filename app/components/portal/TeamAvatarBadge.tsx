"use client";

import React from "react";
import Image from "next/image";
import {
  Compass,
  Flame,
  Zap,
  Plane,
  Radar,
  Shield,
  Terminal,
  Cpu,
} from "lucide-react";
import {
  getTeamAvatarPreset,
  isCustomAvatarDataUrl,
  type TeamAvatarId,
} from "@/app/lib/team-schema";
import { cn } from "@/lib/utils";

const AVATAR_ICONS: Record<TeamAvatarId, React.ComponentType<{ size?: number }>> = {
  "sand-crest": Compass,
  "spice-orb": Flame,
  crysknife: Zap,
  ornithopter: Plane,
  "ibad-eye": Radar,
  "sietch-shield": Shield,
  "code-monolith": Terminal,
  "neural-dune": Cpu,
};

interface TeamAvatarBadgeProps {
  avatar?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export default function TeamAvatarBadge({
  avatar,
  size = "md",
  className,
}: TeamAvatarBadgeProps) {
  const sizeClass =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
        ? "h-12 w-12 rounded-xl"
        : "h-10 w-10 rounded-xl";

  if (isCustomAvatarDataUrl(avatar)) {
    const px = size === "sm" ? 32 : size === "lg" ? 48 : 40;
    return (
      <span
        title="Custom Team Logo"
        className={cn(
          "inline-flex shrink-0 items-center justify-center overflow-hidden border border-[#f8cf96]/40 bg-[#140e0a]",
          sizeClass,
          className
        )}
      >
        <Image
          src={avatar}
          alt="Team logo"
          width={px}
          height={px}
          unoptimized
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  const preset = getTeamAvatarPreset(avatar);
  const Icon = AVATAR_ICONS[preset.id] ?? Compass;
  const iconSize = size === "sm" ? 15 : size === "lg" ? 22 : 18;

  return (
    <span
      title={preset.label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center border",
        sizeClass,
        preset.ringClass,
        className
      )}
    >
      <Icon size={iconSize} />
    </span>
  );
}
