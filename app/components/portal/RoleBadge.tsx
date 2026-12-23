import { Crown, User } from "lucide-react";
import { cn } from "@/lib/utils";

/** Team role colour code used across the portal: leader gold, member green. */
export default function RoleBadge({
  role,
  size = "sm",
  className,
}: {
  role: "leader" | "member" | string;
  size?: "xs" | "sm";
  className?: string;
}) {
  const isLeader = role === "leader";
  const Icon = isLeader ? Crown : User;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border font-medium",
        className,
        size === "xs" ? "px-1.5 py-px text-[10px]" : "px-2.5 py-0.5 text-[11px]",
        isLeader
          ? "border-[#f8cf96]/45 bg-[#f8cf96]/12 text-[#f8cf96]"
          : "border-[#8fcf9a]/35 bg-[#8fcf9a]/10 text-[#8fcf9a]"
      )}
    >
      <Icon className={size === "xs" ? "h-2.5 w-2.5" : "h-3 w-3"} aria-hidden="true" />
      {isLeader ? "Leader" : "Member"}
    </span>
  );
}
