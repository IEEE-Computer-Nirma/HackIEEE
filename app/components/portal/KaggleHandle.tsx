import { BadgeCheck } from "lucide-react";
import type { TeamMemberRow } from "@/app/components/portal/types";
import { cn } from "@/lib/utils";

/** A member's Kaggle ID with its verification status, as shown on rosters. */
export default function KaggleHandle({ member, className }: { member: TeamMemberRow; className?: string }) {
  const handle = member.kaggle_username?.trim();
  if (!handle) {
    return (
      <span className={cn("text-xs", member.role === "leader" ? "font-medium text-[#f0a868]" : "text-[#8f7f66]", className)}>
        {member.role === "leader" ? "Required, not added" : "Not added"}
      </span>
    );
  }
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-xs", className)}>
      <span className="truncate font-mono text-foreground">{handle}</span>
      {member.kaggle_verified && (
        <span className="inline-flex shrink-0 items-center gap-1 text-[#8fcf9a]">
          <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Verified
        </span>
      )}
      {member.kaggle_verified === false && <span className="shrink-0 text-[#f0a868]">Not verified</span>}
    </span>
  );
}
