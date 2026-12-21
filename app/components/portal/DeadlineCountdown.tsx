"use client";

import React from "react";
import { CalendarClock, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface DeadlineCountdownProps {
  lockAt: string;
  isLocked: boolean;
  compact?: boolean;
}

function formatStaticDeadline(lockAt: string): string {
  const parsed = new Date(lockAt);
  if (Number.isNaN(parsed.getTime())) {
    return "Schedule TBA";
  }
  return `${parsed.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  })} IST`;
}

export default function DeadlineCountdown({
  lockAt,
  isLocked,
  compact = false,
}: DeadlineCountdownProps) {
  const locked = isLocked;
  const formatted = formatStaticDeadline(lockAt);

  if (compact) {
    return (
      <Badge
        variant={locked ? "destructive" : "outline"}
        className="font-mono text-[11px] gap-1.5 border-[#f8cf96]/20 bg-[#140e0a] text-[#f3e6cf]"
      >
        {locked ? <Lock className="h-3 w-3" /> : <CalendarClock className="h-3 w-3 text-[#e2822f]" />}
        {locked ? "Rosters Locked" : `Lock planned ${formatted}`}
      </Badge>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Badge
          variant={locked ? "destructive" : "secondary"}
          className="font-mono text-xs gap-1.5"
        >
          {locked ? <Lock className="h-3 w-3" /> : <CalendarClock className="h-3 w-3 text-[#e2822f]" />}
          {locked ? "Rosters & Tracks Locked" : "Team Formation Open"}
        </Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        Planned lock:{" "}
        <span className="font-mono font-medium text-foreground">{formatted}</span>
      </p>
    </div>
  );
}
