import { notFound } from "next/navigation";
import { isTeamLockActive, isTrackSelectionOpen } from "@/app/flags";
import { checkPortalDeadlineGuard } from "@/src/middleware/portal-guards";

export const dynamic = "force-dynamic";

export default async function TracksLayout({ children }: { children: React.ReactNode }) {
  const [trackOpen, teamLocked, deadlineResp] = await Promise.all([
    isTrackSelectionOpen(),
    isTeamLockActive(),
    checkPortalDeadlineGuard(),
  ]);

  const locked = teamLocked || Boolean(deadlineResp);
  if (!trackOpen && !locked) {
    notFound();
  }

  return <>{children}</>;
}
