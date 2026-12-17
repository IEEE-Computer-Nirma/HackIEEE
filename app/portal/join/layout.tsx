import { notFound } from "next/navigation";
import { isTeamJoiningOpen } from "@/app/flags";

export const dynamic = "force-dynamic";

export default async function JoinTeamLayout({ children }: { children: React.ReactNode }) {
  if (!(await isTeamJoiningOpen())) {
    notFound();
  }
  return <>{children}</>;
}
